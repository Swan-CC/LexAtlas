"""Verified source entry points. A policy hold is an intentional, logged adapter state."""
from dataclasses import dataclass
from datetime import date, datetime
from email.utils import parsedate_to_datetime
import json
from urllib.parse import urlencode, urlsplit
import xml.etree.ElementTree as ET


@dataclass(frozen=True)
class Source:
    name: str
    jurisdiction: str
    endpoint: str
    evidence: str
    mode: str
    hold: str = ""


SOURCES = {
    "cac": Source("中国网信网", "cn", "https://www.cac.gov.cn/", "https://www.cac.gov.cn/", "hold",
                  "首页可读并声明版权所有；未核实可自动采集、再利用的资讯订阅或列表授权"),
    "govcn": Source("国务院政策文件库", "cn", "https://www.gov.cn/zhengce/zhengcewenjianku/",
                    "https://www.gov.cn/home/2014-02/23/content_5046258.htm", "hold",
                    "入口依赖脚本跳转到独立搜索域；未核实开放接口与相应内容提供单位的使用许可"),
    "spc": Source("最高人民法院", "cn", "https://www.court.gov.cn/zixun/gengduo/104.html",
                  "https://www.court.gov.cn/", "hold", "典型案例列表可读；robots 返回 HTML，自动采集和再利用条款未确认"),
    "fr": Source("美国联邦公报", "us", "https://www.federalregister.gov/api/v1/documents.json",
                 "https://www.federalregister.gov/developers/documentation/api/v1", "fr"),
    "sec": Source("美国证券交易委员会", "us", "https://www.sec.gov/rss/news/press.xml",
                  "https://www.sec.gov/files/about/secrss.shtml", "rss"),
    "ftc": Source("美国联邦贸易委员会", "us", "https://www.ftc.gov/feeds/press-release.xml",
                  "https://www.ftc.gov/news-events/stay-connected/ftc-rss-feeds", "rss"),
    "eurlex": Source("EUR-Lex", "eu", "https://eur-lex.europa.eu/content/help/search/predefined-rss.html",
                     "https://eur-lex.europa.eu/content/help/search/predefined-rss.html", "hold",
                     "官方说明列有订阅，但当前环境遇到访问验证；尚未验证实际 feed 和适用条款"),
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
    "competition": r"antitrust|anti.competitive|merger review|unfair competition|monopol",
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
    url = source.endpoint + "?" + urlencode(query, doseq=True)
    seen = set()
    while url:
        if url in seen or len(seen) >= 150:
            raise ValueError("分页重复或超过本轮上限，保留上次成功游标")
        seen.add(url)
        page = json.loads(client.get(url))
        if not isinstance(page.get("results"), list):
            raise ValueError("API 未返回 results 数组")
        for row in page["results"]:
            agencies = ", ".join(a["name"] for a in (row.get("agencies") or []) if a.get("name"))
            yield dict(title=row["title"], published=row["publication_date"], url=row["html_url"],
                       publisher=agencies or source.name, identifier=row["document_number"],
                       source_summary=row.get("abstract") or "", official_pdf=row.get("pdf_url"),
                       status=row["type"], effective=row.get("effective_on"))
        url = page.get("next_page_url")


def press_feed(client, source, start, end):
    root = ET.fromstring(client.get(source.endpoint))
    channel = root.find("channel")
    if channel is None:
        raise ValueError("响应不是已支持的 RSS 频道")
    for entry in channel.findall("item"):
        published = parsedate_to_datetime(entry.findtext("pubDate")).isoformat()
        yield dict(title=entry.findtext("title"), published=published, url=entry.findtext("link"),
                   publisher=source.name, identifier=entry.findtext("guid"), status=None,
                   effective=None, source_summary="", official_pdf=None)
