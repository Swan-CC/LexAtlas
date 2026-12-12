#!/usr/bin/env python3
"""Build a private, deduplicated editorial queue and optionally cache selected US originals."""
import argparse
from datetime import datetime, timedelta, timezone
from html import escape, unescape
import json
import os
import re
import tempfile
from urllib.parse import quote

import collect
from discovery import UK
from httpclient import Client


def write_local(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, mode="w", encoding="utf-8", delete=False) as f:
        f.write(text)
    os.replace(f.name, path)


def latest(db, key):
    return db.execute("SELECT * FROM run WHERE source_id=? ORDER BY id DESC LIMIT 1", (key,)).fetchone()


def priority(entry):
    """Rank by explicit legal signals, never by how many queries happened to match."""
    title = entry["title"]
    if entry.get("category") in {"travel_advice", "hmrc_contact", "service_manual_guide"} or re.search(
            r"information collection|federal acquisition regulation|webinars|service availability", title, re.I):
        return "low"
    if (entry.get("category") in {"cma_case", "decision", "design_decision", "employment_tribunal_decision",
                                  "open_consultation", "algorithmic_transparency_record"}
            or entry.get("legal_status") in {"Rule", "Proposed Rule"}
            or collect.classify(title)
            or re.search(r"sanctions|proposed rule change|export licen[cs]|economic crime|tax avoidance|enforcement", title, re.I)):
        return "high"
    return "normal"


def refresh(db, today):
    clients = {}
    monday = today - timedelta(days=today.weekday())
    cutoff = datetime.combine(monday, datetime.min.time(), collect.SHANGHAI)
    for key in collect.SOURCES:
        last = latest(db, key)
        if not last or datetime.fromisoformat(last["finished"]) < cutoff:
            collect.harvest(db, key, today, clients)


def queue(db, today, days=None):
    # Include changes published after the preceding Monday's morning scan.
    if days is None:
        days = 8 + today.weekday()
    start = today - timedelta(days=days - 1)
    since = datetime.combine(start, datetime.min.time(), collect.SHANGHAI).astimezone(timezone.utc).isoformat()
    sources = {}
    for key, source in collect.SOURCES.items():
        row = latest(db, key)
        sources[key] = dict(row) if row else {"status": "not_run"}
        sources[key].update(name=source.name, endpoint=source.endpoint)
        if source.mode == "search":
            sources[key].update(query=UK[source.agency][0], agencies=UK[source.agency][1])

    published = {r["url"]: r["reviewed_at"] for r in db.execute(
        "SELECT url,reviewed_at FROM item WHERE review='approved'")}
    us_ids = {r[0] for r in db.execute(
        "SELECT identifier FROM item WHERE review='approved' AND jurisdiction='us' AND identifier IS NOT NULL")}
    candidates = {}
    for row in db.execute("""SELECT id,identifier,source_id FROM item WHERE review='pending'
                           AND (published>=? OR collected_at>=?) ORDER BY published DESC,id""", (str(start), since)):
        if row["source_id"] in ("fr", "sec", "ftc") and row["identifier"] in us_ids:
            continue
        item = collect.enrichment_input(db, row["id"])
        item["sources"] = [r[0] for r in db.execute(
            "SELECT source_id FROM item_source WHERE item_id=? ORDER BY source_id", (row["id"],))]
        candidates[item["url"]] = item

    def add_lead(hit, key):
        url = hit["url"]
        if url in published:
            stamp = hit.get("indexed")
            if not stamp or datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone(timezone.utc) <= datetime.fromisoformat(published[url]):
                return
        item = candidates.setdefault(url, dict(hit, review="lead",
                                               topics=collect.classify(hit["title"] + " " + hit.get("journal", "")), sources=[]))
        item["sources"].append(key)
        if key.startswith("uk_") and key[3:] not in item["topics"]:
            item["topics"].append(key[3:])
        if url in published:
            item["check_revision"] = True

    for r in db.execute("SELECT * FROM policy_lead WHERE listed_on>=? ORDER BY listed_on DESC,url", (str(start),)):
        add_lead(dict(r), r["source_id"])
    for r in db.execute("""SELECT source_id,payload FROM discovery WHERE index_day>=?
                           OR (index_day IS NULL AND changed_at>=?) ORDER BY index_day DESC,url,source_id DESC""",
                        (str(start), since)):
        add_lead(json.loads(r["payload"]), r["source_id"])

    topics = {t: [] for t in collect.TOPICS}
    unassigned = []
    items = sorted(candidates.values(), key=lambda e: ("high", "normal", "low").index(priority(e)))
    for i, entry in enumerate(items, 1):
        entry["priority"] = priority(entry)
        entry["ref"] = i
        for t in entry["topics"]:
            topics[t].append(i)
        if not entry["topics"]:
            unassigned.append(i)
    return dict(start=str(start), end=str(today), generated=collect.now(), sources=sources,
                topics=topics, unassigned=unassigned, candidates=items)


def reading_list(data):
    practices = (collect.ROOT / "dist/practice.js").read_text(encoding="utf-8")
    names = dict(re.findall(r'id: "(\w+)",\s*zh: "([^"]+)"', practices))
    items = data["candidates"]
    lines = [f"# LexAtlas 待核验清单 · {data['end']}", "",
             f"{data['start']} 至 {data['end']}，含窗口内补采和修订，共 {len(items)} 条。跨专题沿用同一序号。",
             f"按标题与文件类型优先看 {sum(i['priority'] == 'high' for i in items)} 条。优先级只决定核验顺序。",
             "以下是检索线索。索引日期、订阅更新与转载日期均需回查首发原文。"]
    def plain(value):
        return re.sub(r"([\\\[\]*_`|])", r"\\\1", escape(" ".join(value.split())))
    for key, refs in [*data["topics"].items(), ("unassigned", data["unassigned"])]:
        label = "待分类" if key == "unassigned" else names.get(key, key)
        lines.extend(["", f"## {label} · {len(refs)}", ""])
        for ref in refs:
            item = items[ref-1]
            url = quote(item["url"], safe=":/?&=%+,-._~")
            stamp = item.get("published") or item.get("indexed") or item.get("listed_on") or "日期待查"
            tag = "刊登" if item.get("published") else "线索"
            rank = {"high": "优先", "normal": "常规", "low": "低相关"}[item["priority"]]
            lines.append(f"- {ref:03} · {rank} · {tag} {stamp[:10]} · [{plain(item['title'])}]({url})"
                         + " · " + ", ".join(item["sources"]))
    lines.extend(["", "## 各通道最近一次采集", "", "| 通道 | 窗口 | 状态 | 读取数 | 说明 |", "|---|---|---|---:|---|"])
    for key, run in data["sources"].items():
        label = key if not key.startswith("doi_") else key + " · " + plain(run["name"])
        lines.append(f"| {label} | {run.get('window_start','')} – {run.get('window_end','')} | "
                     f"{run['status']} | {run.get('scanned','')} | {plain(run.get('reason',''))} |")
    return "\n".join(lines) + "\n"


def originals(db, folder, ids):
    """Only derive the GovInfo HTML sibling of a verified, same-number PDF URL."""
    client = Client("https://www.govinfo.gov")
    for item_id in dict.fromkeys(ids):
        item = collect.enrichment_input(db, item_id)
        number = item["identifier"]
        base = "https://www.govinfo.gov/content/pkg/FR-" + item["published"][:10]
        if (item["source_id"] not in ("fr", "sec", "ftc") or not re.fullmatch(r"\d{4}-\d+", number or "")
                or item["official_pdf"] != f"{base}/pdf/{number}.pdf"):
            raise ValueError(f"记录 {item_id} 没有匹配文号与日期的 GovInfo 刊本")
        url = f"{base}/html/{number}.htm"
        path = folder / "originals" / (number + "-" + item["digest"][:12] + ".txt")
        if not path.exists():
            raw = client.get(url).decode("utf-8", errors="strict")
            body = re.search(r"<pre>(.*?)</pre>", raw, re.S | re.I)
            if not body or f"[FR Doc No: {number}]" not in body[1]:
                raise ValueError("正式文本未匹配文号，需回查 PDF")
            write_local(path, url + "\n" + unescape(re.sub(r"<[^>]+>", "", body[1])))
        print(path)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--offline", action="store_true", help="Use only the existing local database")
    cli.add_argument("--days", type=int, choices=range(1, 31), metavar="1..30",
                     help="Override the default window from last Monday through the collection date")
    cli.add_argument("--originals", type=int, nargs="+", metavar="ITEM_ID")
    args = cli.parse_args()
    today = datetime.now(collect.SHANGHAI).date()
    folder = collect.DB.resolve().parent / "editions" / str(today)
    with collect.database() as db:
        if args.originals:
            if args.offline:
                cli.error("下载刊本需要联网")
            originals(db, folder, args.originals)
            return
        if not args.offline:
            refresh(db, today)
        data = queue(db, today, args.days)
    path = folder / "queue.json"
    write_local(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    write_local(folder / "queue.md", reading_list(data))
    print(path, "候选", len(data["candidates"]), "未分类", len(data["unassigned"]))
    print("专题命中（可交叉）", {k: len(v) for k, v in data["topics"].items()})
    for key, run in data["sources"].items():
        if run["status"] != "success" or run.get("reason"):
            print(key, run["status"], run.get("reason", ""))


if __name__ == "__main__":
    main()
