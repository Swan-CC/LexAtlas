#!/usr/bin/env python3
"""Preview, publish, resume or verify one explicitly reviewed LexAtlas edition."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.request import Request, urlopen

import collect
from intake import write_local

ROOT = collect.ROOT
FEED = "dist/collected.js"
MAIN = "refs/remotes/origin/main"
PAGES = "refs/remotes/origin/gh-pages"
PENDING = ROOT / ".local" / "pending-publication.json"
REPO = "https://github.com/Swan-CC/LexAtlas.git"
API = "https://api.github.com/repos/Swan-CC/LexAtlas/contents/dist/collected.js?ref=main"
STATIC = "https://swan-cc.github.io/LexAtlas/collected.js"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git(*args, data=None):
    def run(options):
        return subprocess.run(["git", *options, *args], cwd=ROOT, input=data, capture_output=True,
                              env=dict(os.environ, GIT_TERMINAL_PROMPT="0"), timeout=75)
    result = run([])
    # This checkout sometimes has a disconnected local proxy. Retry only a
    # refused loopback connection, without changing the user's Git settings.
    if (result.returncode and args[0] in ("fetch", "push")
            and b"Failed to connect to 127.0.0.1 port" in result.stderr):
        result = run(["-c", "http.https://github.com.proxy="])
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors="replace").strip() or "git " + args[0] + " failed")
    return result.stdout.decode()


def rev(ref):
    return git("rev-parse", ref).strip()


def parse(text):
    match = re.fullmatch(r'window\.lexCollected = (\[.*\]);\nwindow\.lexCollectedRevision = "([0-9T:.+-]+)";\n',
                         text, re.S)
    require(match, "快照格式异常")
    rows, revision = json.loads(match[1]), match[2]
    datetime.strptime(revision, "%Y-%m-%dT%H:%M:%S.%f+00:00")
    require(len(rows) == len({r["id"] for r in rows}) == len({r["url"] for r in rows}), "快照有重复记录")
    require(collect.render(rows, revision) == text, "快照包含额外内容或格式异常")
    return rows, revision


def prepare(db, entries, previous):
    """Publish just this batch. A pending revision must not erase the last approved version."""
    old, revision = parse(previous)
    selected = set()
    collect.import_verified_edition(db, entries, selected)
    approved = collect.public_records(db, selected)
    require(len(approved) == len(entries), "审稿与入库数量不一致")
    by_id = {row["id"]: row for row in old}
    changed = []
    for row in approved:
        if by_id.get(row["id"]) != row:
            print("修订" if row["id"] in by_id else "新增", row["title"], row["date"], row["publisher"],
                  row["jur"], row["fields"], row["url"], row["summary"])
            changed.append(row["id"])
            by_id[row["id"]] = row
    if not changed:
        return previous, []
    rows = sorted(by_id.values(), key=lambda r: (-int(r["date"].replace("-", "")), r["url"]))
    stamp = datetime.now(timezone.utc).isoformat(timespec="microseconds")
    require(stamp > revision, "版本时间未前进，请检查工作机时间")
    result = collect.render(rows, stamp)
    parse(result)
    return result, changed


def fetch():
    for opt in ([], ["--push"]):
        require(git("remote", "get-url", *opt, "--all", "origin").strip() == REPO,
                "origin 必须唯一指向 Swan-CC/LexAtlas")
    git("fetch", "--no-tags", "origin", "refs/heads/main:" + MAIN, "refs/heads/gh-pages:" + PAGES)


def preflight():
    require(git("branch", "--show-current").strip() == "main", "请先检查当前分支")
    require(not git("diff", "--cached", "--name-only"), "有已暂存改动，请先处理")
    for state in ("MERGE_HEAD", "CHERRY_PICK_HEAD", "rebase-apply", "rebase-merge"):
        require(not (ROOT / git("rev-parse", "--git-path", state).strip()).exists(), "仓库操作尚未完成")
    require(not (ROOT / FEED).is_symlink(), "不能写入符号链接")
    if not PENDING.exists():
        require(rev("HEAD") == rev(MAIN), "本地与远端 main 有分歧，请先核对历史")
        require(not git("diff", "--name-only", "--", FEED), "快照存在未确认改动，请先核对")
    changes = git("diff", "--name-only", PAGES, MAIN + ":dist").splitlines()
    require(set(changes) <= {".nojekyll", "collected.js"}, "Pages 存在其他静态文件差异，停止覆盖")


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def finish_main():
    receipt = json.loads(PENDING.read_text(encoding="utf-8"))
    base = receipt["base"]
    snapshot = (ROOT / FEED).read_text(encoding="utf-8")
    if snapshot == git("show", base + ":" + FEED) and rev("HEAD") == base:
        # A crash before the atomic replacement leaves the previous file intact.
        snapshot = receipt["snapshot"]
        require(digest(snapshot) == receipt["sha256"], "本地发布凭据已改变")
        parse(snapshot)
        write_local(ROOT / FEED, snapshot)
        os.chmod(ROOT / FEED, 0o644)
    require(digest(snapshot) == receipt["sha256"], "本地快照与待发布凭据不符")
    parse(snapshot)
    if rev("HEAD") == base:
        require(rev(MAIN) == base, "远端已经前进，请核对后续改动")
        git("diff", "--check", "--", FEED)
        git("commit", "--only", "-m", "Publish verified LexAtlas news for " + receipt["day"], "--", FEED)
    head = rev("HEAD")
    require(git("show", "-s", "--format=%P", head).strip() == base
            and git("diff", "--name-only", base, head).splitlines() == [FEED]
            and git("show", head + ":" + FEED) == snapshot, "待推送提交与审核快照不一致")
    if rev(MAIN) != head:
        require(rev(MAIN) == base, "远端 main 已变化，停止推送")
        git("push", "origin", head + ":refs/heads/main")
        fetch()
    require(rev(MAIN) == head, "无法确认 main 版本")
    PENDING.unlink()
    print("main 已同步", head, flush=True)


def deploy_pages():
    base = rev(PAGES)
    dist = rev(MAIN + ":dist")
    # Only the reviewed feed can differ during a news release.
    require(set(git("diff", "--name-only", base, dist).splitlines()) <= {".nojekyll", "collected.js"},
            "Pages 有独立改动，停止同步")
    empty = git("hash-object", "-w", "--stdin", data=b"").strip()
    entries = git("ls-tree", "-z", dist) + "100644 blob " + empty + "\t.nojekyll\0"
    tree = git("mktree", "-z", data=entries.encode()).strip()
    require(git("diff", "--name-status", dist, tree).splitlines() == ["A\t.nojekyll"], "发布树包含额外文件")
    if tree == rev(base + "^{tree}"):
        print("Pages 无需重复部署", base, flush=True)
        return
    sha = git("commit-tree", tree, "-p", base, "-m", "Deploy LexAtlas edition " + rev(MAIN)[:12]).strip()
    git("push", "origin", sha + ":refs/heads/gh-pages")
    fetch()
    require(rev(PAGES) == sha and rev(MAIN + ":dist") == dist, "发布期间分支已变化，请重新核对")
    print("Pages 已推送", sha, flush=True)


def verify(snapshot, changed, wait):
    rows, revision = parse(snapshot)
    require(rows, "没有可核对的公开资讯")
    failures = {}
    for name, url in (("GitHub API", API), ("Pages 静态快照", STATIC)):
        for delay in ([0, 5, 10, 15, 25, 35] if wait else [0, 3]):
            time.sleep(delay)
            try:
                headers = {"Cache-Control": "no-cache"}
                if url == API:
                    headers["Accept"] = "application/vnd.github.raw+json"
                with urlopen(Request(url, headers=headers), timeout=12) as response:
                    require(response.read(len(snapshot.encode()) + 1) == snapshot.encode(), "版本尚未一致")
                print(name, "通过", revision, len(rows), "条", flush=True)
                failures.pop(name, None)
                break
            except (OSError, ValueError) as err:
                failures[name] = str(err)
                if getattr(err, "code", None) in (401, 403, 429):
                    break
    node = Path.home() / ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
    payload = dict(records=rows, revision=revision, today=str(datetime.now(collect.SHANGHAI).date()), changed=changed)
    for attempt in range(2):
        result = subprocess.run([str(node) if node.exists() else "node", str(collect.HERE / "verify-sites.cjs")],
                                input=json.dumps(payload).encode(), timeout=100)
        if not result.returncode:
            break
        if not attempt:
            time.sleep(3)
    if result.returncode:
        failures["浏览器"] = "至少一个站点的专题页未核实，见上方结果"
    require(not failures, str(failures))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    for name in ("check", "publish"):
        commands.add_parser(name).add_argument("file", type=Path)
    commands.add_parser("sync", help="Resume an interrupted publication or repair Pages from main")
    commands.add_parser("verify", help="Read-only comparison of both public sites against origin/main")
    args = cli.parse_args()
    changed = []
    if args.command == "check":
        with collect.database() as db:
            _, changed = prepare(db, json.loads(args.file.read_text(encoding="utf-8")), git("show", "HEAD:" + FEED))
            db.rollback()
        print("预检通过，公开变更", len(changed), "条，未提交")
        return
    with collect.database() as db:
        fetch()
        if args.command != "verify":
            preflight()
            if args.command == "publish":
                require(not PENDING.exists(), "上次发布未完成，请先运行 sync")
                with db:
                    snapshot, changed = prepare(db, json.loads(args.file.read_text(encoding="utf-8")),
                                                git("show", MAIN + ":" + FEED))
                if changed:
                    receipt = dict(base=rev(MAIN), day=str(datetime.now(collect.SHANGHAI).date()),
                                   sha256=digest(snapshot), snapshot=snapshot)
                    write_local(PENDING, json.dumps(receipt, ensure_ascii=False))
                else:
                    print("无新的公开变更")
            if PENDING.exists():
                finish_main()
            deploy_pages()
        snapshot = git("show", MAIN + ":" + FEED)
        aligned = git("show", PAGES + ":collected.js") == snapshot
    verify(snapshot, changed, args.command != "verify")
    require(aligned, "gh-pages 分支与 main 的公开快照不一致")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, RuntimeError, OSError, subprocess.SubprocessError) as err:
        sys.exit(f"未完成：{err}")
