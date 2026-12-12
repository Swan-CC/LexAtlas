#!/usr/bin/env python3
"""Manual and scheduled collection, review and static export. No model or DB service required."""
import argparse
import fcntl
import hashlib
import json
import os
import re
import sqlite3
import tempfile
from contextlib import contextmanager, closing
from urllib.error import HTTPError
from datetime import datetime, timedelta, timezone, date
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from httpclient import Client
from sources import SOURCES, TOPICS, KINDS, federal_register, cellar, policy_leads
from discovery import CHANNELS, discover, store_hits

SOURCES = {**SOURCES, **CHANNELS}

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DB = Path(os.environ.get("LEXATLAS_DB", str(ROOT / ".local" / "news.sqlite3")))
SHANGHAI = timezone(timedelta(hours=8))
ADAPTERS = {"fr": federal_register, "cellar": cellar, "policy_leads": policy_leads}
DAILY_EDITION = "verified_daily"
EDITION_HOSTS = (
    "gov.cn", "gov.uk", "govinfo.gov", "treasury.gov", "nist.gov", "ftc.gov",
    "sec.gov", "europa.eu", "service.gov.uk", "courts.go.jp", "go.jp", "go.kr",
    "legislation.gov.au", "accc.gov.au", "gc.ca", "sfc.hk", "mas.gov.sg", "wipo.int",
)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def canonical(url):
    p = urlsplit(url)
    if p.scheme != "https" or not p.hostname or p.username or p.password or p.port:
        raise ValueError("原文链接不是有效的 HTTPS 来源")
    params = sorted((k,v) for k,v in parse_qsl(p.query, keep_blank_values=True)
                    if not k.lower().startswith("utm_"))
    return urlunsplit(("https", p.hostname, p.path, urlencode(params), ""))


def classify(text):
    return [topic for topic, pattern in TOPICS.items() if re.search(pattern, text, re.I)]


def suggest_kind(row):
    text = row["title"].lower()
    if row["status"] in ("Rule", "Proposed Rule"):
        return "立法动态"
    for pattern, kind in [(r"enforcement|charges|penalty|settlement", "监管执法"),
                          (r"court judgment|court ruling", "司法案例"),
                          (r"proposed acquisition|merger agreement", "商业交易"),
                          (r"guidance|interpretation", "实务解读"), (r"report|study", "研究报告")]:
        if re.search(pattern, text):
            return kind
    return None


def enrichment_input(db, item_id):
    """Read-only interchange for optional translation or editorial enrichment."""
    record = db.execute("SELECT * FROM item WHERE id=?", (item_id,)).fetchone()
    if not record:
        raise ValueError("记录不存在")
    result = dict(record)
    result["topics"] = [r[0] for r in db.execute("SELECT topic FROM item_topic WHERE item_id=?", (item_id,))]
    return result


def upsert(db, source, row, editorial_topics=None):
    spec = SOURCES[source]
    url = canonical(row["url"])
    if urlsplit(url).hostname != (spec.link_host or urlsplit(spec.endpoint).hostname):
        raise ValueError("原文链接域名待核验")
    text = " ".join([row["title"], row["source_summary"], row["publisher"]])
    topics = editorial_topics if editorial_topics is not None else classify(text)
    digest = hashlib.sha256(json.dumps({k:v for k,v in row.items() if k != "url"},
                                       sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    existing = db.execute("SELECT id,digest FROM item WHERE url=?", (url,)).fetchone()
    if not existing and not topics:
        return (0, 0)
    if existing:
        db.execute("INSERT OR IGNORE INTO item_source VALUES(?,?)", (existing["id"],source))
    if existing and existing["digest"] == digest:
        return (0, 0)
    if db.execute("SELECT 1 FROM item WHERE digest=?", (digest,)).fetchone():
        return (0, 0)
    db.execute("""INSERT INTO item(source_id,url,digest,title,published,publisher,jurisdiction,
        identifier,source_summary,official_pdf,kind,legal_status,effective,collected_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(url) DO UPDATE SET
        digest=excluded.digest,title=excluded.title,published=excluded.published,publisher=excluded.publisher,
        identifier=excluded.identifier,source_summary=excluded.source_summary,official_pdf=excluded.official_pdf,
        kind=excluded.kind,legal_status=excluded.legal_status,effective=excluded.effective,
        collected_at=excluded.collected_at,
        title_zh=NULL,summary_zh=NULL,key_points=NULL,review='pending',reviewed_at=NULL""",
        (source,url,digest,row["title"],row["published"],row["publisher"],spec.jurisdiction,
         row["identifier"],row["source_summary"],row["official_pdf"],suggest_kind(row),
         row["status"],row["effective"],now()))
    item_id = db.execute("SELECT id FROM item WHERE url=?", (url,)).fetchone()[0]
    db.execute("INSERT OR IGNORE INTO item_source VALUES(?,?)", (item_id,source))
    set_topics(db,item_id,topics)
    return (int(not existing), int(bool(existing)))


def set_topics(db,item_id,topics):
    db.execute("DELETE FROM item_topic WHERE item_id=?", (item_id,))
    db.executemany("INSERT INTO item_topic VALUES(?,?)", [(item_id,t) for t in sorted(set(topics))])


def harvest(db, key, today, clients=None):
    source = SOURCES[key]
    state = db.execute("SELECT * FROM source WHERE id=?", (key,)).fetchone()
    start = (date.fromisoformat(state["last_success"]) - timedelta(days=2)
             if state["last_success"] else today - timedelta(days=29))
    started, scanned, added, updated = now(), 0, 0, 0
    status, reason = "success", ""
    if clients is None:
        clients = {}
    host = urlsplit(source.endpoint).netloc
    try:
        if not state["enabled"] or source.hold:
            status, reason = "skipped", source.hold or "管理员停用"
        elif host in clients and isinstance(clients[host], Exception):
            status, reason = "skipped", "同域访问已暂停：" + str(clients[host])[:300]
        else:
            if host not in clients:
                clients[host] = Client(source.endpoint)
            client = clients[host]
            with db:
                if key in CHANNELS:
                    rows, total = discover(client, source, start, today)
                    scanned = len(rows)
                    added, updated = store_hits(db, key, rows, start, today, now(), canonical)
                    if total > scanned:
                        reason = f"仅筛查前 {scanned} 条，共匹配 {total} 条"
                    records = ()
                else:
                    records = ADAPTERS[source.mode](client,source,start,today)
                for record in records:
                    scanned += 1
                    if source.mode == "policy_leads":
                        if start <= date.fromisoformat(record["listed_on"]) <= today:
                            cursor = db.execute("""INSERT OR IGNORE INTO policy_lead
                                (url,source_id,title,listed_on,found_at) VALUES(?,?,?,?,?)""",
                                (canonical(record["url"]), key, record["title"], record["listed_on"], now()))
                            added += cursor.rowcount
                        continue
                    if start <= date.fromisoformat(record["published"][:10]) <= today:
                        a,u = upsert(db,key,record)
                        added += a
                        updated += u
                db.execute("UPDATE source SET last_success=? WHERE id=?", (today,key))
    except Exception as err:
        if host not in clients or (isinstance(err, HTTPError) and err.code in (401,403,429)):
            clients[host] = err
        status, reason = "error", str(err)[:600]
        added = updated = 0  # the source transaction rolled back
    with db:
        db.execute("""INSERT INTO run(source_id,started,finished,window_start,window_end,status,
                      scanned,added,updated,reason) VALUES(?,?,?,?,?,?,?,?,?,?)""",
                   (key,started,now(),start,today,status,scanned,added,updated,reason))
    print(key,status,"read",scanned,"new",added,"changed",updated,reason,flush=True)


def review(db, data):
    item = enrichment_input(db,data["id"])
    if data["digest"] != item["digest"]:
        raise ValueError("原文版本改变，请重新审核")
    evidence = data.get("evidence", "").strip()
    if not evidence:
        raise ValueError("请记录核验所依据的原文链接或退回原因")
    db.execute("INSERT INTO review_log(item_id,digest,decision,evidence,reviewed_at) VALUES(?,?,?,?,?)",
               (item["id"],item["digest"],data["review"],evidence,now()))
    if data["review"] == "rejected":
        db.execute("UPDATE item SET review='rejected',reviewed_at=? WHERE id=?", (now(),item["id"]))
        return
    if data["review"] != "approved" or data["kind"] not in KINDS or not data["topics"]:
        raise ValueError("审核状态、资讯类型或领域无效")
    if not set(data["topics"]) <= TOPICS.keys() or not all(isinstance(data[k],str) and data[k].strip()
                                                        for k in ("title_zh","summary_zh","key_points")):
        raise ValueError("需要有效的专题和经核验的中文标题、摘要、要点")
    set_topics(db,item["id"],data["topics"])
    db.execute("""UPDATE item SET title_zh=?,summary_zh=?,key_points=?,kind=?,review='approved',
                  reviewed_at=? WHERE id=?""",
               (data["title_zh"],data["summary_zh"],data["key_points"],data["kind"],now(),item["id"]))


def review_policy_lead(db, data):
    lead = db.execute("SELECT * FROM policy_lead WHERE url=?", (canonical(data["lead_url"]),)).fetchone()
    if not lead:
        raise ValueError("数据库中没有这条转载线索")
    original = canonical(data["original_url"])
    published = date.fromisoformat(data["published"])
    if published > datetime.now(SHANGHAI).date() or data["publisher"] not in ("国务院","国务院办公厅"):
        raise ValueError("请核对首发日期和发文机关")
    if db.execute("SELECT 1 FROM item WHERE url=?", (original,)).fetchone():
        raise ValueError("原件已入库，请使用常规审核命令")
    if data.get("review") != "approved" or not data["original_title"].strip():
        raise ValueError("需要已核对的原件和中文审稿")
    row = dict(title=data["original_title"],url=original,published=published.isoformat(),
               publisher=data["publisher"],identifier=data.get("identifier"),source_summary="",
               official_pdf=None,status=None,effective=None)
    upsert(db,lead["source_id"],row,editorial_topics=data["topics"])
    item = db.execute("SELECT id,digest FROM item WHERE url=?", (original,)).fetchone()
    if not item:
        raise ValueError("已有同内容记录，请复核原件")
    review(db,dict(data,id=item["id"],digest=item["digest"],
                   evidence=original+" | "+lead["url"]+" | "+data["evidence"]))


def import_verified_edition(db, entries, selected=None):
    """Import original-source records that were individually verified for publication."""
    if not isinstance(entries, list):
        raise ValueError("每周审稿必须是 JSON 条目数组")
    db.execute("INSERT INTO source(id,name,endpoint,policy,enabled) VALUES(?,?,?,?,0) ON CONFLICT(id) DO UPDATE SET name=excluded.name",
               (DAILY_EDITION, "每周公开资讯审稿", "", "逐条核对官方原文后录入"))
    changed = 0
    for entry in entries:
        link = canonical(entry["url"])
        host = urlsplit(link).hostname
        if host != "www.federalregister.gov" and not any(host == domain or host.endswith("." + domain) for domain in EDITION_HOSTS):
            raise ValueError("原文来源尚未加入允许发布的官方域名：" + host)
        published = date.fromisoformat(entry["published"])
        effective = entry.get("effective")
        today = datetime.now(SHANGHAI).date()
        if published > today or (effective and date.fromisoformat(effective).isoformat() != effective):
            raise ValueError("原文发布日期或适用日期无效")
        for field in ("identifier", "publisher", "legal_status", "evidence"):
            if not isinstance(entry[field], str) or not entry[field].strip():
                raise ValueError("缺少已核验的字段：" + field)
        if entry["review"] != "approved" or not re.fullmatch(r"[a-z]{2}", entry["jurisdiction"]):
            raise ValueError("仅可导入审核通过且法域已核实的记录")
        identifier = entry["identifier"].strip()
        item = db.execute("SELECT * FROM item WHERE url=?", (link,)).fetchone()
        if host == "www.federalregister.gov" and not item:
            raise ValueError("联邦公报链接须先由 API 采集")
        if host in ("govinfo.gov", "www.govinfo.gov"):
            number = re.fullmatch(r"/content/pkg/FR-(\d{4}-\d\d-\d\d)/(?:html|pdf)/(\d{4}-\d+)\.(?:htm|pdf)", urlsplit(link).path)
            if number and (number[2] != identifier or number[1] != entry["published"]):
                raise ValueError("GovInfo 刊本与审稿文号或日期不符：" + identifier)
            if number and not item:
                item = db.execute("SELECT * FROM item WHERE jurisdiction='us' AND identifier=? AND source_id IN ('fr','sec','ftc')",
                                  (identifier,)).fetchone()
        if (item and item["source_id"] in ("fr", "sec", "ftc") and db.execute(
                "SELECT 1 FROM item WHERE jurisdiction='us' AND identifier=? AND review='approved' AND id<>?",
                (identifier, item["id"])).fetchone()):
            raise ValueError("该文号已有其他已发布版本：" + identifier)
        if not item:
            item = db.execute("SELECT * FROM item WHERE source_id=? AND jurisdiction=? AND publisher=? AND identifier=?",
                              (DAILY_EDITION, entry["jurisdiction"], entry["publisher"], identifier)).fetchone()
        if item and (item["published"][:10] != published.isoformat() or item["jurisdiction"] != entry["jurisdiction"]
                     or (item["identifier"] and item["identifier"] != identifier)):
            raise ValueError("已有记录与审核的日期、法域或编号冲突：" + identifier)
        if item and item["url"] != link and item["source_id"] == DAILY_EDITION:
            raise ValueError("同编号已有其他原文，请核对：" + identifier)
        if entry.get("digest") and (not item or entry["digest"] != item["digest"]):
            raise ValueError("采集版本已改变，请重新审核：" + identifier)

        if not item:
            digest = hashlib.sha256(json.dumps([link, identifier, published.isoformat()], ensure_ascii=False).encode()).hexdigest()
            item_id = db.execute("""INSERT INTO item(source_id,url,digest,title,published,publisher,jurisdiction,
                                identifier,legal_status,effective,collected_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                                 (DAILY_EDITION, link, digest, entry.get("original_title") or entry["title_zh"], published.isoformat(), entry["publisher"],
                                  entry["jurisdiction"], identifier, entry["legal_status"], effective, now())).lastrowid
        else:
            item_id, digest = item["id"], item["digest"]
        if selected is not None:
            if item_id in selected:
                raise ValueError("同批审稿重复，请合并专题：" + identifier)
            selected.add(item_id)
        if item and item["review"] == "approved":
            old_topics = {r[0] for r in db.execute("SELECT topic FROM item_topic WHERE item_id=?", (item_id,))}
            if old_topics == set(entry["topics"]) and all(item[key] == entry[key] for key in ("title_zh", "summary_zh", "key_points", "kind", "legal_status")) and item["effective"] == effective:
                continue
        if selected is not None and item and item["source_id"] != DAILY_EDITION and not entry.get("digest"):
            raise ValueError(f"请先核对采集记录 {item_id} 并附上 digest：" + identifier)
        db.execute("UPDATE item SET legal_status=?,effective=? WHERE id=?", (entry["legal_status"], effective, item_id))
        db.execute("INSERT OR IGNORE INTO item_source VALUES(?,?)", (item_id, DAILY_EDITION))
        review(db, dict(entry, id=item_id, digest=digest, evidence=link + " | " + entry["evidence"]))
        changed += 1
    return changed


def public_records(db, selected=None):
    records = []
    for row in db.execute("SELECT * FROM item WHERE review='approved' ORDER BY published DESC,url"):
        if selected is not None and row["id"] not in selected:
            continue
        topics = [r[0] for r in db.execute("SELECT topic FROM item_topic WHERE item_id=? ORDER BY topic",(row["id"],))]
        records.append(dict(id="collected-"+hashlib.sha256(row["url"].encode()).hexdigest()[:20],
                            fields=topics,title=row["title_zh"],summary=row["summary_zh"],jur=row["jurisdiction"],
                            publisher=row["publisher"],date=row["published"][:10],kind=row["kind"],url=row["url"],
                            collectedOn=datetime.fromisoformat(row["reviewed_at"] or row["collected_at"])
                                .astimezone(SHANGHAI).date().isoformat()))
    return records


def render(records, revision=None):
    data = "window.lexCollected = " + json.dumps(records, ensure_ascii=False, indent=2).replace("<","\\u003c") + ";\n"
    prefix = data + "window.lexCollectedRevision = "
    return prefix if revision is None else prefix + json.dumps(revision) + ";\n"


def export(db, out=ROOT / "dist/collected.js"):
    records = public_records(db)
    previous = out.read_text(encoding="utf-8") if out.exists() else ""
    if not previous.startswith(render(records)):
        revision = datetime.now(timezone.utc).isoformat(timespec="microseconds")
        with tempfile.NamedTemporaryFile(dir=out.parent, mode="w", encoding="utf-8", delete=False) as tmp:
            tmp.write(render(records, revision))
        os.chmod(tmp.name, 0o644)
        os.replace(tmp.name, out)
    return len(records)


@contextmanager
def database():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with open(str(DB)+".lock","a") as lock, closing(sqlite3.connect(DB)) as db:
        fcntl.flock(lock,fcntl.LOCK_EX)
        db.row_factory = sqlite3.Row
        db.executescript((HERE/"schema.sql").read_text())
        with db:
            for key,s in SOURCES.items():
                db.execute("""INSERT INTO source(id,name,endpoint,policy) VALUES(?,?,?,?)
                    ON CONFLICT(id) DO UPDATE SET name=excluded.name,endpoint=excluded.endpoint,policy=excluded.policy""",
                    (key,s.name,s.endpoint,s.evidence))
        yield db


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path, default=ROOT / "dist/collected.js")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("collect").add_argument("--source", choices=SOURCES)
    sub.add_parser("report")
    sub.add_parser("pending")
    sub.add_parser("leads")
    sub.add_parser("review-lead").add_argument("file",type=Path)
    sub.add_parser("show").add_argument("id",type=int)
    sub.add_parser("review").add_argument("file",type=Path)
    sub.add_parser("import-verified-edition").add_argument("file", type=Path)
    sub.add_parser("export")
    args = parser.parse_args()
    with database() as db:
        if args.command=="collect":
            clients = {}
            for key in ([args.source] if args.source else SOURCES):
                harvest(db,key,datetime.now(SHANGHAI).date(),clients)
        elif args.command=="show":
            print(json.dumps(enrichment_input(db,args.id),ensure_ascii=False,indent=2))
        elif args.command=="leads":
            for row in db.execute("SELECT * FROM policy_lead ORDER BY listed_on DESC,url"):
                print(json.dumps(dict(row),ensure_ascii=False))
        elif args.command=="pending":
            for row in db.execute("SELECT id,published,publisher,title FROM item WHERE review='pending' ORDER BY published DESC,id"):
                print(json.dumps(dict(row),ensure_ascii=False))
        elif args.command=="report":
            for row in db.execute("""SELECT s.id,r.finished,r.status,r.scanned,r.added,r.updated,
                (SELECT count(*) FROM item_source WHERE source_id=s.id) total,
                (SELECT count(*) FROM policy_lead WHERE source_id=s.id) +
                (SELECT count(*) FROM discovery WHERE source_id=s.id) leads,r.reason FROM source s LEFT JOIN run r
                ON r.id=(SELECT max(id) FROM run WHERE source_id=s.id) ORDER BY s.id"""):
                print(json.dumps(dict(row),ensure_ascii=False))
        else:
            if args.command=="import-verified-edition":
                with db:
                    changed = import_verified_edition(db, json.loads(args.file.read_text(encoding="utf-8")))
                print("每周审稿写入", changed)
            if args.command=="review-lead":
                with db:
                    review_policy_lead(db,json.loads(args.file.read_text()))
            if args.command=="review":
                with db:
                    review(db,json.loads(args.file.read_text()))
            print("公开快照记录数", export(db, args.snapshot))


if __name__ == "__main__":
    main()
