"""Offline workflow regression tests. All pushes go to a temporary bare repository."""
from datetime import date
import json
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import unittest
from unittest.mock import Mock, patch

import collect
import discovery
import intake
import publish
import sources


DAY = date(2026, 1, 1)
BASE = collect.render([], "2025-01-01T00:00:00.000000+00:00")


def example(**kw):
    row = dict(url="https://www.gov.uk/example", published=str(DAY), jurisdiction="gb",
               title_zh="测试", summary_zh="测试摘要", key_points="测试要点", review="approved",
               publisher="测试机关", identifier="TEST-1", legal_status="测试", kind="监管执法",
               topics=["privacy", "ai"], evidence="仅限临时数据库的测试依据", effective=None)
    return dict(row, **kw)


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row
        self.db.executescript((collect.HERE / "schema.sql").read_text())
        self.db.executemany("INSERT INTO source(id,name,endpoint,policy) VALUES(?,?,?,?)",
                            [(key, s.name, s.endpoint, s.evidence) for key, s in collect.SOURCES.items()])
        self.db.commit()

    def test_weekly_window_and_shanghai_monday_refresh(self):
        monday = date(2027, 1, 4)
        self.assertEqual(intake.queue(self.db, monday)["start"], "2026-12-28")
        self.assertEqual(intake.queue(self.db, date(2027, 1, 10))["start"], "2026-12-28")
        self.assertEqual(intake.queue(self.db, monday, days=15)["start"], "2026-12-21")
        with patch.dict(collect.SOURCES, {"fr": collect.SOURCES["fr"]}, clear=True), \
                patch.object(intake, "latest") as latest, patch.object(collect, "harvest") as harvest:
            latest.return_value = {"finished": "2027-01-03T15:59:59+00:00"}
            intake.refresh(self.db, monday)
            harvest.assert_called_once()
            latest.return_value = {"finished": "2027-01-03T16:00:00+00:00"}
            intake.refresh(self.db, date(2027, 1, 10))
            harvest.assert_called_once()

    def test_zero_is_valid_only_for_empty_first_page(self):
        def read(*pages):
            client = Mock()
            client.get.side_effect = [json.dumps(p) for p in pages]
            return list(sources.federal_register(client, sources.SOURCES["ftc"], DAY, DAY))
        empty = {"description": "FTC", "count": 0}
        self.assertEqual(read(empty), [])
        for page in ({"error": 503}, {"count": 1}, {"count": 0, "error": "failure"}):
            with self.assertRaises(ValueError):
                read(page)
        with self.assertRaises(ValueError):
            read({"results": [], "next_page_url": "/more"}, empty)

    def test_leads_merge_without_becoming_publishable(self):
        hit = dict(title="Artificial intelligence", link="/example", public_timestamp="2026-01-01T12:00:00Z")
        client = Mock()
        client.get.return_value = json.dumps(dict(total=75, results=[hit]))
        with patch.object(collect, "Client", return_value=client):
            for key in ("uk_ai", "uk_privacy", "uk_ai"):
                collect.harvest(self.db, key, DAY)
            client.get.return_value = b'''<feed xmlns="http://www.w3.org/2005/Atom"><entry>
                <title>Notice</title><link href="https://www.gov.uk/example"/>
                <updated>2026-01-01T12:00:00Z</updated></entry></feed>'''
            collect.harvest(self.db, "atom_cma", DAY)
        data = intake.queue(self.db, DAY, 3)
        self.assertEqual(len(data["topics"]), 12)
        self.assertEqual(len(data["candidates"]), 1)
        self.assertEqual(data["topics"]["ai"], data["topics"]["privacy"])
        self.assertEqual(len(data["candidates"][0]["sources"]), 3)
        self.assertNotIn("published", data["candidates"][0])
        self.assertEqual(data["sources"]["uk_ai"]["added"], 0)
        self.assertIn("75", data["sources"]["uk_ai"]["reason"])
        self.assertFalse(collect.public_records(self.db))

    def test_partial_date_kept_as_metadata(self):
        client = Mock()
        client.get.return_value = json.dumps({"message": {"total-results": 1, "items": [
            {"DOI": "10.0000/Example", "published": {"date-parts": [[2026]]}}]}})
        rows, _ = discovery.discover(client, discovery.CHANNELS["doi_1747-1532"], DAY, DAY)
        self.assertIsNone(rows[0]["indexed"])
        self.assertEqual(rows[0]["doi"], "10.0000/example")

    def test_relevance_is_only_a_reading_order(self):
        self.assertEqual(intake.priority(dict(title="UK Sanctions List")), "high")
        self.assertEqual(intake.priority(dict(title="Sanctions", category="travel_advice")), "low")
        self.assertEqual(intake.priority(dict(title="Federal Acquisition Regulation")), "low")

    def test_failed_batch_rolls_back_and_no_implicit_release(self):
        for invalid in (example(review="pending"), example(evidence=""), example(topics=["fake"]),
                        example(url="https://www.gov.uk.example.org/test"), example(identifier="other"),
                        example(url="https://doi.org/10.0000/example"), example()):
            with self.assertRaises(ValueError), self.db:
                publish.prepare(self.db, [example(), invalid], BASE)
            self.assertEqual(self.db.execute("SELECT count(*) FROM item").fetchone()[0], 0)
        with self.db:
            collect.import_verified_edition(self.db, [example()])
        with self.db:
            result, changed = publish.prepare(self.db, [example(url="https://www.gov.uk/b", identifier="B")], BASE)
        self.assertEqual(len(changed), 1)
        self.assertNotIn(example()["url"], result)
        self.assertNotIn(example()["evidence"], result)
        self.assertNotIn("key_points", result)

    def test_stale_review_and_pending_revision(self):
        raw = dict(title="Privacy", url="https://www.federalregister.gov/documents/x", status="Rule",
                   identifier="2026-111", published=str(DAY), source_summary="", official_pdf=None,
                   effective=None, publisher="Agency")
        collect.upsert(self.db, "fr", raw)
        item = collect.enrichment_input(self.db, 1)
        entry = example(identifier=raw["identifier"], jurisdiction="us", digest=item["digest"],
                        url="https://www.govinfo.gov/content/pkg/FR-2026-01-01/html/2026-111.htm")
        with self.db:
            first, _ = publish.prepare(self.db, [entry], BASE)
        with self.db:
            collect.upsert(self.db, "fr", dict(raw, title="Privacy updated"))
        for stale in (entry, dict(entry, digest=""), dict(entry, identifier="2026-999")):
            with self.assertRaises(ValueError), self.db:
                publish.prepare(self.db, [stale], first)
        second, _ = publish.prepare(self.db, [example()], first)
        self.assertEqual(len(publish.parse(second)[0]), 2)
        self.assertIn(raw["url"], second)


class PublishingTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "site"
        remote = Path(tmp.name) / "remote.git"
        self.root.mkdir()
        subprocess.run(["git", "init", "-q", "--bare", str(remote)], check=True)
        for target, key, value in ((publish, "ROOT", self.root), (publish, "REPO", str(remote)),
                                   (publish, "PENDING", self.root / ".local" / "pending.json"),
                                   (collect, "DB", self.root / ".local" / "test.db"),
                                   (publish, "verify", Mock())):
            p = patch.object(target, key, value)
            p.start()
            self.addCleanup(p.stop)
        g = publish.git
        g("init", "-q", "-b", "main")
        g("config", "user.name", "Workflow Test")
        g("config", "user.email", "test@example.invalid")
        g("config", "commit.gpgsign", "false")
        g("remote", "add", "origin", str(remote))
        (self.root / "dist").mkdir()
        (self.root / publish.FEED).write_text(BASE)
        (self.root / "dist/index.html").write_text("local test")
        g("add", "dist")
        g("commit", "-m", "base")
        pages = g("commit-tree", publish.rev("HEAD:dist"), "-m", "base pages").strip()
        g("push", "origin", "HEAD:refs/heads/main", pages + ":refs/heads/gh-pages")
        self.file = self.root / ".local" / "reviewed.json"
        intake.write_local(self.file, json.dumps([example()]))

    def run_cli(self, *args):
        with patch("sys.argv", ["publish.py", *map(str, args)]):
            publish.main()

    def test_preview_resume_and_noop(self):
        g = publish.git
        base = publish.rev("HEAD")
        self.run_cli("check", self.file)
        with collect.database() as db:
            self.assertFalse(collect.public_records(db))
        self.assertEqual(publish.rev("HEAD"), base)

        def disconnected(*args, **kw):
            if args[0] == "push":
                raise RuntimeError("offline")
            return g(*args, **kw)

        with patch.object(publish, "git", disconnected), self.assertRaisesRegex(RuntimeError, "offline"):
            self.run_cli("publish", self.file)
        self.assertTrue(publish.PENDING.exists())
        self.assertEqual(publish.rev(publish.MAIN), base)
        self.run_cli("sync")
        head = publish.rev(publish.MAIN)
        pages = publish.rev(publish.PAGES)
        self.assertFalse(publish.PENDING.exists())
        self.assertEqual(g("diff", "--name-only", base, head).strip(), publish.FEED)
        self.assertEqual(g("diff", "--name-status", head + ":dist", pages).strip(), "A\t.nojekyll")
        self.assertEqual(len(publish.parse(g("show", pages + ":collected.js"))[0]), 1)
        self.run_cli("publish", self.file)
        self.assertEqual((head, pages), (publish.rev(publish.MAIN), publish.rev(publish.PAGES)))

    def test_staged_or_unrelated_remote_stops_release(self):
        g = publish.git
        (self.root / "local.txt").write_text("private")
        g("add", "local.txt")
        with self.assertRaisesRegex(ValueError, "暂存"):
            self.run_cli("publish", self.file)
        g("remote", "set-url", "--push", "origin", "/invalid")
        with self.assertRaisesRegex(ValueError, "origin"):
            self.run_cli("sync")


if __name__ == "__main__":
    unittest.main()
