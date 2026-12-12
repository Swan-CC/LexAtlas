"""Bounded discovery only. Search hits and index updates are never publication dates."""
from datetime import date, datetime
from html import unescape
import json
from urllib.parse import urlencode, urljoin, urlsplit
from xml.etree import ElementTree as ET

from sources import Source, TOPICS

# Restrict search to relevant bodies: broad GOV.UK queries also return travel,
# health and unrelated service pages. An agency match is still only a lead.
CMA = "competition-and-markets-authority"
FCA = "financial-conduct-authority"
OFSI = "office-of-financial-sanctions-implementation"
TREASURY = "hm-treasury"
EAT = "employment-appeal-tribunal"
UK = {
    "company": ("corporate governance merger shareholder", ["companies-house", CMA]),
    "capital": ("securities financial disclosure", [FCA, TREASURY, "companies-house"]),
    "disputes": ("arbitration judgment", [EAT, "central-arbitration-committee", "ministry-of-justice"]),
    "investment": ("foreign investment screening", ["cabinet-office", TREASURY]),
    "intl": ("sanctions export control", [OFSI, "export-control-joint-unit", "foreign-commonwealth-development-office"]),
    "ai": ("artificial intelligence", ["department-for-science-innovation-and-technology", "government-digital-service", CMA]),
    "privacy": ("data protection", ["government-digital-service", "ministry-of-justice", "home-office"]),
    "copyright": ("intellectual property", ["intellectual-property-office"]),
    "competition": ("competition merger", [CMA, "ofcom", "payment-systems-regulator"]),
    "compliance": ("corporate fraud enforcement", ["serious-fraud-office", "hm-revenue-customs", FCA]),
    "finance": ("cryptoassets digital assets", [FCA, TREASURY, "payment-systems-regulator"]),
    "labor": ("employment rights minimum wage", [EAT, "employment-tribunal", "central-arbitration-committee"]),
}
ATOMS = {"cma": CMA, "fca": FCA, "ofsi": OFSI, "hmrc": "hm-revenue-customs"}
JOURNALS = {
    "1747-1532": "Journal of Intellectual Property Law & Practice",
    "2044-3994": "International Data Privacy Law",
    "1369-3034": "Journal of International Economic Law",
    "0026-7961": "The Modern Law Review",
    "0143-6503": "Oxford Journal of Legal Studies",
    "0165-0750": "Common Market Law Review",
    "1474-7456": "World Trade Review",
    "0021-8553": "Journal of African Law",
    "0952-617X": "International Journal of Comparative Labour Law and Industrial Relations",
    "0263-3264": "Yearbook of European Law",
    "1744-6414": "Journal of Competition Law & Economics",
}
if tuple(UK) != tuple(TOPICS):
    raise ValueError("请同步更新专题检索规则")

CHANNELS = {
    "uk_" + key: Source("GOV.UK · " + key, "gb", "https://www.gov.uk/api/search.json",
                       "https://docs.publishing.service.gov.uk/repos/search-api/using-the-search-api.html",
                       "search", agency=key) for key in UK
}
CHANNELS.update({
    "atom_" + key: Source("GOV.UK Atom · " + key, "gb",
                          "https://www.gov.uk/government/organisations/" + slug + ".atom",
                          "https://www.gov.uk/help/terms-conditions", "atom")
    for key, slug in ATOMS.items()
})
CHANNELS.update({
    "doi_" + issn: Source("Crossref · " + name, "", "https://api.crossref.org/journals/" + issn + "/works",
                          "https://www.crossref.org/documentation/retrieve-metadata/rest-api/", "journal")
    for issn, name in JOURNALS.items()
})


def uk_hit(title, link, stamp, **extra):
    url = urljoin("https://www.gov.uk/", link)
    if not link or urlsplit(url).netloc != "www.gov.uk" or not title.strip():
        raise ValueError("英国线索缺标题或链接异常")
    datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    return dict(url=url, title=unescape(title.strip()), indexed=stamp, **extra)


def discover(client, source, start, end):
    if source.mode == "search":
        words, bodies = UK[source.agency]
        params = dict(q=words, filter_organisations=bodies, count=350,
                      filter_public_timestamp=f"from:{start},to:{end}",
                      fields="title,link,public_timestamp,content_store_document_type,organisations")
        page = json.loads(client.get(source.endpoint + "?" + urlencode(params, doseq=True)))
        rows = [uk_hit(r["title"], r["link"], r["public_timestamp"],
                       organisations=[o["title"] for o in r.get("organisations", [])],
                       category=r.get("content_store_document_type")) for r in page["results"]]
        total = page["total"]
    elif source.mode == "atom":
        root = ET.fromstring(client.get(source.endpoint))
        ns = "{http://www.w3.org/2005/Atom}"
        if root.tag != ns + "feed":
            raise ValueError("未返回 Atom feed")
        rows = [uk_hit(e.findtext(ns+"title"), e.find(ns+"link").attrib["href"], e.findtext(ns+"updated"))
                for e in root.findall(ns+"entry")]
        total = len(rows)
    else:
        params = {"filter": f"from-pub-date:{start},until-pub-date:{end},type:journal-article",
                  "rows": 50, "select": "DOI,title,container-title,published,published-online,published-print,URL,issued"}
        page = json.loads(client.get(source.endpoint + "?" + urlencode(params)))["message"]
        rows = []
        for item in page["items"]:
            doi = item["DOI"].lower()
            if not doi.startswith("10.") or "/" not in doi:
                raise ValueError("无法识别 DOI")
            dates = {k: item[k]["date-parts"][0] for k in ("published", "published-online", "published-print", "issued")
                     if k in item}
            # Preserve partial (year or month only) dates without inventing a day.
            days = [date(*v) for v in dates.values() if len(v) == 3 and start <= date(*v) <= end]
            rows.append(dict(url="https://doi.org/" + doi, title=unescape((item.get("title") or [doi])[0]),
                             journal=unescape((item.get("container-title") or [""])[0]), doi=doi,
                             indexed=max(days).isoformat() if days else None, dates=dates))
        total = page["total-results"]
    if not isinstance(total, int) or total < len(rows) or (total and not rows):
        raise ValueError("检索计数与结果不符")
    return rows, total


def store_hits(db, key, rows, start, end, timestamp, canonical):
    added = updated = 0
    for row in rows:
        stamp = row["indexed"]
        if stamp and not start <= date.fromisoformat(stamp[:10]) <= end:
            continue
        url = canonical(row["url"])
        payload = json.dumps(dict(row, url=url), ensure_ascii=False, sort_keys=True)
        old = db.execute("SELECT payload FROM discovery WHERE source_id=? AND url=?", (key, url)).fetchone()
        if old and old[0] == payload:
            continue
        db.execute("""INSERT INTO discovery(source_id,url,payload,index_day,changed_at) VALUES (?,?,?,?,?)
                      ON CONFLICT(source_id,url) DO UPDATE SET payload=excluded.payload,
                      index_day=excluded.index_day,changed_at=excluded.changed_at""",
                   (key, url, payload, stamp[:10] if stamp else None, timestamp))
        added += int(not old)
        updated += int(bool(old))
    return added, updated
