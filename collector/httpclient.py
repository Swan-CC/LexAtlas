"""Unauthenticated HTTPS only; do not follow challenges or redirects automatically."""
import re
import time
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Client:
    agent = "LexAtlas/1.0"
    def __init__(self, endpoint):
        self.origin = urlsplit(endpoint).netloc
        self.opener = build_opener(NoRedirect())
        self.last = 0
        self.delay = 2
        self.robot = RobotFileParser()
        url = "https://" + self.origin + "/robots.txt"
        try:
            rules = self.fetch(url).decode("utf-8-sig")
        except HTTPError as err:
            if err.code == 404:
                rules = ""
            elif (err.code in (301, 308) and self.origin == "publications.europa.eu"
                  and err.headers.get("Location") == "https://op.europa.eu/robots.txt"):
                rules = self.fetch("https://op.europa.eu/robots.txt").decode("utf-8-sig")
            else:
                raise
        if rules.lstrip().startswith("<"):
            raise ValueError("robots.txt 返回 HTML，无法确认规则")
        # robotparser does not implement wildcard path expressions. Block those
        # paths separately rather than silently treating '*' as literal text.
        self.extra_blocks = [re.compile("^" + re.escape(path.rstrip("$")).replace(r"\*", ".*") +
                                        ("$" if path.endswith("$") else ""))
                             for path in re.findall(r"(?im)^\s*disallow:\s*([^\s#]+)", rules)
                             if "*" in path or path.endswith("$")]
        self.robot.parse([line.strip() for line in rules.splitlines()])
        self.delay = max(self.delay, self.robot.crawl_delay(self.agent) or 0)
        rate = self.robot.request_rate(self.agent)
        if rate:
            self.delay = max(self.delay, rate.seconds / rate.requests)

    def fetch(self, url):
        for attempt in range(2):
            time.sleep(max(0, self.delay - (time.monotonic() - self.last)))
            self.last = time.monotonic()
            try:
                with self.opener.open(Request(url, headers={"User-Agent":self.agent}), timeout=25) as res:
                    if res.status != 200:
                        raise ValueError("HTTP %s，停止本来源" % res.status)
                    data = res.read(8_000_001)
                    if len(data) > 8_000_000:
                        raise ValueError("响应超过大小限制")
                    if not data.strip():
                        raise ValueError("响应无内容")
                    return data
            except HTTPError as err:
                if attempt or err.code not in (502, 503, 504) or err.headers.get("Retry-After"):
                    raise
                time.sleep(3)

    def get(self, url):
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.netloc != self.origin:
            raise ValueError("响应指向未核准的来源域")
        if not self.robot.can_fetch(self.agent, url) or any(rx.search(parsed.path) for rx in self.extra_blocks):
            raise ValueError("robots.txt 禁止访问此路径")
        return self.fetch(url)
