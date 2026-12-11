"use strict";
(() => {
  if (location.protocol !== "https:") return;

  const checkInterval = 5 * 60 * 1000;
  const timeout = 4500;
  const sources = [
    ["https://api.github.com/repos/Swan-CC/LexAtlas/contents/dist/collected.js?ref=main",
      { Accept: "application/vnd.github.raw+json" }],
    ["https://raw.githubusercontent.com/Swan-CC/LexAtlas/main/dist/collected.js", {}],
  ];
  const fields = new Set(window.lexPractices.map(({ id }) => id));
  const recordDate = /^\d{4}-\d{2}-\d{2}$/;
  let checkedAt = 0;

  function validRecord(record) {
    if (!record || !/^collected-[a-f0-9]{20}$/.test(record.id) ||
        !Array.isArray(record.fields) || !record.fields.length ||
        !record.fields.every((field) => fields.has(field)) ||
        !/^[a-z]{2}$/.test(record.jur) ||
        !recordDate.test(record.date) || !recordDate.test(record.collectedOn) ||
        !["title", "summary", "publisher", "kind", "url"].every((key) =>
          typeof record[key] === "string" && record[key].trim(),
        )) return false;
    try {
      const link = new URL(record.url);
      return link.protocol === "https:" && !link.username && !link.password;
    } catch {
      return false;
    }
  }

  async function readEdition(url, headers) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        headers, credentials: "omit", cache: "no-store", signal: controller.signal,
      });
      if (!response.ok) return;
      const text = await response.text();
      const match = /^window\.lexCollected = (\[[\s\S]*\]);\s*window\.lexCollectedRevision = "(\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d\.\d{6}\+00:00)";\s*$/.exec(text);
      if (!match) return;
      const [, payload, revision] = match;
      if (revision === window.lexCollectedRevision) return true;
      if (revision < (window.lexCollectedRevision || "")) return;
      const records = JSON.parse(payload);
      if (!Array.isArray(records) || !records.every(validRecord) ||
          new Set(records.map(({ id }) => id)).size !== records.length) return;
      window.lexCollected = records;
      window.lexCollectedRevision = revision;
      window.dispatchEvent(new Event("lexatlas-edition"));
      return true;
    } catch {
      // Use the previous approved edition when the data source is unavailable.
    } finally {
      clearTimeout(timer);
    }
  }

  async function refresh() {
    if (document.hidden || Date.now() - checkedAt < checkInterval) return;
    checkedAt = Date.now();
    for (const [url, headers] of sources) {
      if (await readEdition(url, headers)) break;
    }
  }

  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, checkInterval);
  refresh();
})();
