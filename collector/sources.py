"""Verified source entry points. A policy hold is an intentional, logged adapter state."""
from dataclasses import dataclass
from datetime import datetime, timedelta
import json
from urllib.parse import quote, urlencode, urljoin, urlsplit
import xml.etree.ElementTree as ET


@dataclass(frozen=True)
class Source:
    name: str
    jurisdiction: str
    endpoint: str
    evidence: str
    mode: str
    hold: str = ""
    agency: str = ""
    link_host: str = ""


SOURCES = {
    "cac": Source("中国网信网", "cn", "https://www.cac.gov.cn/wxzw/zcfg/bmgz/A09370303index_1.htm", "https://www.cac.gov.cn/wxzw/zcfg/bmgz/A09370303index_1.htm", "hold",
                  "部门规章栏目可读，未核实允许定时采集的官方接口或使用条件"),
    "govcn": Source("国务院政策线索（国防科工局选登）", "cn",
                    "https://www.sastind.gov.cn/n10086167/n10086221/rss.xml",
                    "https://www.sastind.gov.cn/n10118180/index.html", "policy_leads", link_host="www.gov.cn"),
    "spc": Source("最高人民法院", "cn", "https://www.court.gov.cn/zixun/gengduo/104.html",
                  "https://www.court.gov.cn/", "hold", "国家法律法规数据库 robots 明令禁止自动采集；法院公报访问规则重定向，暂缓自动接入"),
    "fr": Source("美国联邦公报", "us", "https://www.federalregister.gov/api/v1/documents.json",
                 "https://www.federalregister.gov/developers/documentation/api/v1", "fr"),
    "sec": Source("美国证券交易委员会（联邦公报）", "us", "https://www.federalregister.gov/api/v1/documents.json",
                  "https://www.federalregister.gov/agencies/securities-and-exchange-commission", "fr",
                  agency="securities-and-exchange-commission"),
    "ftc": Source("美国联邦贸易委员会（联邦公报）", "us", "https://www.federalregister.gov/api/v1/documents.json",
                  "https://www.federalregister.gov/agencies/federal-trade-commission", "fr",
                  agency="federal-trade-commission"),
    "eurlex": Source("欧盟出版局（《欧盟官方公报》）", "eu", "https://publications.europa.eu/webapi/rdf/sparql",
                     "https://op.europa.eu/en/web/cellar/the-official-journal-act-by-act", "cellar",
                     link_host="eur-lex.europa.eu"),
}

TOPICS = {
    "company": r"corporate governance|mergers?|acquisitions?|shareholder|board of directors",
    "capital": r"securities|securities and exchange commission|stock exchange|investment compan|underwriting|broker.dealer",
    "disputes": r"arbitrat|litigation|dispute resolution|bankruptcy|court judgment",
    "investment": r"foreign investment|cross.border investment|CFIUS|investment screening|outbound investment",
    "intl": r"export control|trade agreement|tariffs?|antidumping|countervailing|economic sanctions|foreign assets control",
    "ai": r"artificial intelligence|machine learning|algorithmic|generative AI",
    "privacy": r"personal (data|information)|data protection|privacy|data breach",
    "copyright": r"copyright|patents?|trademarks?|intellectual property",
    "competition": r"antitrust|anti.competitive|merger review|notified concentration|state aid|unfair competition|monopol",
    "compliance": r"bribery|money laundering|corporate fraud|internal controls|foreign corrupt practices",
    "finance": r"crypto|digital assets?|blockchain|stablecoin|fintech|payment systems?|tokeni[sz]",
    "labor": r"labor relations|employment|worker safety|wage|overtime|occupational safety|collective bargaining",
}
KINDS = ("立法动态", "司法案例", "监管执法", "商业交易", "实务解读", "研究报告")


def federal_register(client, source, start, end):
    # Paginate the entire date window; topic filtering happens after retrieval.
    fields = ("title", "abstract", "publication_date", "document_number", "html_url",
              "pdf_url", "type", "agencies", "effective_on")
    query = {"conditions[publication_date][gte]": str(start),
             "conditions[publication_date][lte]": str(end), "per_page": 100,
             "order": "oldest", "fields[]": fields}
    if source.agency:
        query["conditions[agencies][]"] = source.agency
    url = source.endpoint + "?" + urlencode(query, doseq=True)
    seen = set()
    while url:
        if url in seen or len(seen) >= 150:
            raise ValueError("分页重复或超过本轮上限，保留上次成功游标")
        seen.add(url)
        page = json.loads(client.get(url))
        # An empty agency query can omit results entirely. Never accept
        # an incomplete continuation page or a generic error as an empty feed.
        if (len(seen) == 1 and set(page) == {"description", "count"}
                and type(page["count"]) is int and page["count"] == 0 and page["description"]):
            return
        if not isinstance(page.get("results"), list):
            raise ValueError("API 未返回 results 数组")
        for row in page["results"]:
            agencies = ", ".join(a["name"] for a in (row.get("agencies") or []) if a.get("name"))
            yield dict(title=row["title"], published=row["publication_date"], url=row["html_url"],
                       publisher=agencies or source.name, identifier=row["document_number"],
                       source_summary=row.get("abstract") or "", official_pdf=row.get("pdf_url"),
                       status=row["type"], effective=row.get("effective_on"))
        url = page.get("next_page_url")


def policy_leads(client, source, start, end):
    channel = ET.fromstring(client.get(source.endpoint)).find("channel")
    if channel is None or not channel.findall("item"):
        raise ValueError("政策 RSS 未返回可解析的条目")
    for entry in channel.findall("item"):
        title = (entry.findtext("title") or "").strip()
        if not title.startswith("国务院"):
            continue
        stamp = datetime.strptime(entry.findtext("publishTime").strip(), "%Y-%m-%d %H:%M:%S")
        url = urljoin(source.endpoint, entry.findtext("link").strip())
        if urlsplit(url).netloc != urlsplit(source.endpoint).netloc:
            raise ValueError("政策线索链接域名待核验")
        yield dict(title=title,url=url,listed_on=stamp.date().isoformat())


def cellar(client, source, start, end):
    # Query explicit OJ publication dates; document/adoption dates can be different.
    while start <= end:
        last = min(end, start + timedelta(days=6))
        dates = " ".join('"{}"^^xsd:date'.format(start + timedelta(days=i))
                         for i in range((last - start).days + 1))
        offset = 0
        while True:
            query = """PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT DISTINCT ?celex ?d ?title WHERE {
  VALUES ?d { %s }
  ?act cdm:official-journal-act_date_publication ?d; cdm:resource_legal_id_celex ?celex .
  ?exp cdm:expression_belongs_to_work ?act;
       cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG>;
       cdm:expression_title ?title .
} ORDER BY ?d ?celex ?title LIMIT 250 OFFSET %d""" % (dates, offset)
            params = urlencode({"query": query, "format":"application/sparql-results+json"})
            rows = json.loads(client.get(source.endpoint + "?" + params))["results"]["bindings"]
            if not isinstance(rows, list):
                raise ValueError("CELLAR 响应缺少结果数组")
            for row in rows:
                identifier = row["celex"]["value"]
                yield dict(title=row["title"]["value"], published=row["d"]["value"],
                           url="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:"+quote(identifier,safe=""),
                           publisher=source.name, identifier=identifier, source_summary="", official_pdf=None,
                           status=None, effective=None)
            if len(rows) < 250:
                break
            offset += len(rows)
            if offset >= 10000:
                raise ValueError("CELLAR 分页超过单周上限，保留游标")
        start = last + timedelta(days=1)
