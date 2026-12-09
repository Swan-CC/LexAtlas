"""Regression checks for the publication gate, incremental updates and topic joins."""
import sqlite3
import unittest
from unittest.mock import patch

import collect


class PipelineTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript((collect.HERE / "schema.sql").read_text())
        self.db.execute("INSERT INTO source(id,name,endpoint,policy) VALUES('fr','FR','','')")
        self.row = dict(title="Privacy safeguards in artificial intelligence", url="https://www.federalregister.gov/a",
                        published="2026-12-07", publisher="Agency", source_summary="", identifier="1",
                        official_pdf=None, effective=None, status="Proposed Rule")

    def test_review_revision_and_multi_topic(self):
        self.assertEqual(collect.upsert(self.db,"fr",self.row),(1,0))
        self.assertEqual(collect.upsert(self.db,"fr",dict(self.row,url=self.row["url"]+"?utm_source=x")),(0,0))
        self.assertEqual(collect.upsert(self.db,"fr",dict(self.row,url=self.row["url"]+"-mirror")),(0,0))
        item = collect.enrichment_input(self.db,1)
        self.assertEqual(set(item["topics"]),{"privacy","ai"})
        self.assertEqual(item["review"],"pending")
        entry = dict(item,review="approved",kind="立法动态",evidence="official rule",
                     title_zh="标题",summary_zh="摘要",key_points="要点")
        collect.review(self.db,entry)
        self.assertEqual(collect.enrichment_input(self.db,1)["review"],"approved")
        self.assertEqual(collect.upsert(self.db,"fr",dict(self.row,status="Rule")),(0,1))
        self.assertEqual(collect.enrichment_input(self.db,1)["review"],"pending")
        with self.assertRaises(ValueError):
            collect.review(self.db,entry)

    def test_agency_channel_reuses_reviewed_record(self):
        self.db.execute("INSERT INTO source(id,name,endpoint,policy) VALUES('sec','SEC','','')")
        collect.upsert(self.db,"fr",self.row)
        self.assertEqual(collect.upsert(self.db,"sec",self.row),(0,0))
        self.assertEqual(list(r[0] for r in self.db.execute(
            "SELECT source_id FROM item_source ORDER BY source_id")),["fr","sec"])
        self.assertEqual(self.db.execute("SELECT count(*) FROM item").fetchone()[0],1)

    def test_repost_date_kept_separate_from_first_publication(self):
        self.db.execute("INSERT INTO source(id,name,endpoint,policy) VALUES('govcn','政策','','')")
        url = "https://www.sastind.gov.cn/example"
        record = dict(url=url,title="国务院办公厅关于测试的通知",listed_on="2026-12-07")
        self.db.commit()
        with patch.object(collect,"Client"), patch.dict(collect.ADAPTERS,policy_leads=lambda *args:[record]):
            collect.harvest(self.db,"govcn",collect.date(2026,12,9))
        self.assertEqual(self.db.execute("SELECT count(*) FROM item").fetchone()[0],0)
        data=dict(lead_url=url,original_url="https://www.gov.cn/example",original_title=record["title"],
                  published="2026-12-01",publisher="国务院办公厅",topics=["privacy"],kind="立法动态",
                  review="approved",title_zh="标题",summary_zh="摘要",key_points="要点",evidence="测试核验")
        collect.review_policy_lead(self.db,data)
        self.assertEqual(tuple(self.db.execute("SELECT published,review FROM item").fetchone()),
                         ("2026-12-01","approved"))

    def test_failed_page_rolls_back_and_keeps_cursor(self):
        def fail_after_row(*args):
            yield self.row
            raise RuntimeError("incomplete page")
        self.db.commit()
        with patch.object(collect,"Client"), patch.dict(collect.ADAPTERS,fr=fail_after_row):
            collect.harvest(self.db,"fr",collect.date(2026,12,9))
        self.assertIsNone(self.db.execute("SELECT last_success FROM source").fetchone()[0])
        self.assertEqual(self.db.execute("SELECT count(*) FROM item").fetchone()[0],0)
        self.assertEqual(tuple(self.db.execute("SELECT status,added FROM run").fetchone()),("error",0))


if __name__ == "__main__":
    unittest.main()
