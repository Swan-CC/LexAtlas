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
from datetime import datetime, timedelta, timezone, date
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from httpclient import Client
from sources import SOURCES, TOPICS, KINDS, federal_register, press_feed

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DB = Path(os.environ.get("LEXATLAS_DB", str(ROOT / ".local" / "news.sqlite3")))
SHANGHAI = timezone(timedelta(hours=8))
ADAPTERS = {"fr": federal_register, "rss": press_feed}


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


def upsert(db, source, row):
    spec = SOURCES[source]
    url = canonical(row["url"])
    if urlsplit(url).hostname != urlsplit(spec.endpoint).hostname:
        raise ValueError("原文链接域名待核验")
    text = " ".join([row["title"], row["source_summary"], row["publisher"]])
    topics = classify(text)
    digest = hashlib.sha256(json.dumps({k:v for k,v in row.items() if k != "url"},
                                       sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    existing = db.execute("SELECT id,digest FROM item WHERE url=?", (url,)).fetchone()
    if not existing and not topics:
        return (0, 0)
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
        title_zh=NULL,summary_zh=NULL,key_points=NULL,review='pending',reviewed_at=NULL""",
        (source,url,digest,row["title"],row["published"],row["publisher"],spec.jurisdiction,
         row["identifier"],row["source_summary"],row["official_pdf"],suggest_kind(row),
         row["status"],row["effective"],now()))
    item_id = db.execute("SELECT id FROM item WHERE url=?", (url,)).fetchone()[0]
    set_topics(db,item_id,topics)
    return (int(not existing), int(bool(existing)))


def set_topics(db,item_id,topics):
    db.execute("DELETE FROM item_topic WHERE item_id=?", (item_id,))
    db.executemany("INSERT INTO item_topic VALUES(?,?)", [(item_id,t) for t in sorted(set(topics))])


def harvest(db, key, today):
    source = SOURCES[key]
    state = db.execute("SELECT * FROM source WHERE id=?", (key,)).fetchone()
    start = (date.fromisoformat(state["last_success"]) - timedelta(days=2)
             if state["last_success"] else today - timedelta(days=29))
    started, scanned, added, updated = now(), 0, 0, 0
    status, reason = "success", ""
    try:
        if not state["enabled"] or source.hold:
            status, reason = "skipped", source.hold or "管理员停用"
        else:
            client = Client(source.endpoint)
            with db:
                for record in ADAPTERS[source.mode](client,source,start,today):
                    scanned += 1
                    if start <= date.fromisoformat(record["published"][:10]) <= today:
                        a,u = upsert(db,key,record)
                        added += a
                        updated += u
                db.execute("UPDATE source SET last_success=? WHERE id=?", (today,key))
    except Exception as err:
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


def export(db):
    records = []
    for row in db.execute("SELECT * FROM item WHERE review='approved' ORDER BY published DESC,url"):
        topics = [r[0] for r in db.execute("SELECT topic FROM item_topic WHERE item_id=? ORDER BY topic",(row["id"],))]
        records.append(dict(id="collected-"+hashlib.sha256(row["url"].encode()).hexdigest()[:20],
                            fields=topics,title=row["title_zh"],summary=row["summary_zh"],jur=row["jurisdiction"],
                            publisher=row["publisher"],date=row["published"][:10],kind=row["kind"],url=row["url"],
                            collectedOn=datetime.fromisoformat(row["collected_at"]).astimezone(SHANGHAI).date().isoformat()))
    body = "window.lexCollected = " + json.dumps(records, ensure_ascii=False, indent=2).replace("<","\\u003c") + ";\n"
    out = ROOT / "dist/collected.js"
    if not out.exists() or out.read_text() != body:
        with tempfile.NamedTemporaryFile(dir=out.parent, mode="w", delete=False) as tmp:
            tmp.write(body)
        os.chmod(tmp.name, 0o644)
        os.replace(tmp.name,out)
    return len(records)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("collect").add_argument("--source", choices=SOURCES)
    sub.add_parser("report")
    sub.add_parser("pending")
    sub.add_parser("show").add_argument("id",type=int)
    sub.add_parser("review").add_argument("file",type=Path)
    sub.add_parser("export")
    args = parser.parse_args()
    DB.parent.mkdir(parents=True, exist_ok=True)
    with open(str(DB)+".lock","a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        db = sqlite3.connect(DB)
        db.row_factory = sqlite3.Row
        db.executescript((HERE/"schema.sql").read_text())
        with db:
            for key,s in SOURCES.items():
                db.execute("""INSERT INTO source(id,name,endpoint,policy) VALUES(?,?,?,?)
                    ON CONFLICT(id) DO UPDATE SET name=excluded.name,endpoint=excluded.endpoint,policy=excluded.policy""",
                    (key,s.name,s.endpoint,s.evidence))
        if args.command=="collect":
            for key in ([args.source] if args.source else SOURCES):
                harvest(db,key,datetime.now(SHANGHAI).date())
            export(db)
        elif args.command=="show":
            print(json.dumps(enrichment_input(db,args.id),ensure_ascii=False,indent=2))
        elif args.command=="pending":
            for row in db.execute("SELECT id,published,publisher,title FROM item WHERE review='pending' ORDER BY published DESC,id"):
                print(json.dumps(dict(row),ensure_ascii=False))
        elif args.command=="report":
            for row in db.execute("""SELECT s.id,r.finished,r.status,r.scanned,r.added,r.updated,
                (SELECT count(*) FROM item WHERE source_id=s.id) total,r.reason FROM source s LEFT JOIN run r
                ON r.id=(SELECT max(id) FROM run WHERE source_id=s.id) ORDER BY s.id"""):
                print(json.dumps(dict(row),ensure_ascii=False))
        else:
            if args.command=="review":
                with db:
                    review(db,json.loads(args.file.read_text()))
            print("公开快照记录数",export(db))


if __name__ == "__main__":
    main()
