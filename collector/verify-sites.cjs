// Read-only smoke test using an isolated browser profile and the public front ends.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const home = require("node:os").homedir();
const bundled = path.join(home, ".cache/codex-runtimes/codex-primary-runtime/dependencies/node");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, bundled] }));

const sites = {
  "GitHub Pages": "https://swan-cc.github.io/LexAtlas/",
  WorkBuddy: "https://a1c65757face2adde.app.workbuddy.host/?sharecode=SBKXXKLDFP",
};
const { records, revision, today, changed } = JSON.parse(fs.readFileSync(0, "utf8"));
const monday = new Date(today + "T00:00:00Z");
monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
const weekStart = monday.toISOString().slice(0, 10);
const thisWeek = r => r.collectedOn >= weekStart && r.collectedOn <= today;
const sample = records.find(r => changed.includes(r.id) && thisWeek(r))
  || records.find(thisWeek) || records[0];

async function verify(browser, [name, url]) {
  const page = await browser.newPage({ timezoneId: "Asia/Shanghai", reducedMotion: "reduce" });
  try {
    page.setDefaultTimeout(16000);
    const res = await page.goto(url + "#detail/" + sample.fields[0], { waitUntil: "domcontentloaded" });
    assert.equal(res.status(), 200, "HTTP " + res.status());
    await page.locator('script[src*="live-news.js"]').waitFor({ state: "attached" });
    await page.waitForFunction(v => window.lexCollectedRevision === v, revision);
    assert.deepEqual(await page.evaluate(() => window.lexCollected), records);
    const picker = page.locator("#today-stamp");
    await page.waitForFunction(() => document.querySelector("#today-count")?.textContent !== "—");
    assert.equal(await picker.inputValue(), "week", "页面尚未启用本周筛选");
    assert.equal(await page.locator("#period-label").textContent(), "本周收录文献");
    if (!thisWeek(sample)) await picker.selectOption("0");
    const row = page.locator("#news-list article").filter({ hasText: sample.title }).first();
    await row.scrollIntoViewIfNeeded();
    await row.waitFor({ state: "visible" });
    assert.equal(await row.locator("h3").textContent(), sample.title);
    assert.equal(await row.locator("small").textContent(), sample.publisher);
    assert.equal(await row.locator("a").getAttribute("href"), sample.url);
    console.log(name, "通过", revision, thisWeek(sample) ? "本周" : "全部", sample.title);
  } catch (error) {
    console.error(name, "未通过", error.message.slice(0, 280));
    process.exitCode = 1;
  } finally {
    await page.close();
  }
}

(async () => {
  const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const browser = await chromium.launch({
    executablePath: process.env.LEXATLAS_CHROME || (fs.existsSync(chrome) ? chrome : undefined),
    headless: true, args: ["--disable-gpu"],
  });
  try {
    await Promise.all(Object.entries(sites).map(site => verify(browser, site)));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
