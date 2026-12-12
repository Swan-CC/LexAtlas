PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS source (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, endpoint TEXT NOT NULL, policy TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1, last_success TEXT
);
CREATE TABLE IF NOT EXISTS item (
 id INTEGER PRIMARY KEY, source_id TEXT NOT NULL REFERENCES source(id), url TEXT NOT NULL UNIQUE,
 digest TEXT NOT NULL UNIQUE, title TEXT NOT NULL, published TEXT NOT NULL, publisher TEXT NOT NULL,
 jurisdiction TEXT NOT NULL, identifier TEXT, source_summary TEXT, official_pdf TEXT,
 kind TEXT, legal_status TEXT, effective TEXT, collected_at TEXT NOT NULL,
 title_zh TEXT, summary_zh TEXT, key_points TEXT, review TEXT NOT NULL DEFAULT 'pending'
 CHECK(review IN ('pending','approved','rejected')), reviewed_at TEXT
);
CREATE TABLE IF NOT EXISTS item_topic (
 item_id INTEGER NOT NULL REFERENCES item(id), topic TEXT NOT NULL, PRIMARY KEY(item_id,topic)
);
CREATE TABLE IF NOT EXISTS run (
 id INTEGER PRIMARY KEY, source_id TEXT NOT NULL REFERENCES source(id), started TEXT NOT NULL,
 finished TEXT NOT NULL, window_start TEXT NOT NULL, window_end TEXT NOT NULL, status TEXT NOT NULL,
 scanned INTEGER NOT NULL, added INTEGER NOT NULL, updated INTEGER NOT NULL, reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS review_log (
 id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES item(id), digest TEXT NOT NULL,
 decision TEXT NOT NULL, evidence TEXT NOT NULL, reviewed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item_source (
 item_id INTEGER NOT NULL REFERENCES item(id), source_id TEXT NOT NULL REFERENCES source(id),
 PRIMARY KEY (source_id,item_id)
);
INSERT OR IGNORE INTO item_source SELECT id,source_id FROM item;
CREATE TABLE IF NOT EXISTS policy_lead (
 url TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES source(id),
 title TEXT NOT NULL, listed_on TEXT NOT NULL, found_at TEXT NOT NULL
);

-- A URL may surface under several queries. These hits never enter item or export directly.
CREATE TABLE IF NOT EXISTS discovery (
 source_id TEXT NOT NULL REFERENCES source(id), url TEXT NOT NULL, payload TEXT NOT NULL,
 index_day TEXT, changed_at TEXT NOT NULL, PRIMARY KEY(source_id,url)
);
