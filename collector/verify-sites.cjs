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
const sample = records.find(r => changed.includes(r.id) && r.collectedOn === today)
  || records.find(r => r.collectedOn === today) || records[0];

async function verify(browser, [name, url]) {
  const page = await browser.newPage({ timezoneId: "Asia/Shanghai", reducedMotion: "reduce" });
  try {
    page.setDefaultTimeout(16000);
    const res = await page.goto(url + "#detail/" + sample.fields[0], { waitUntil: "domcontentloaded" });
    assert.equal(res.status(), 200, "HTTP " + res.status());
    await page.locator('script[src*="live-news.js"]').waitFor({ state: "attached" });
    await page.waitForFunction(v => window.lexCollectedRevision === v, revision);
    assert.deepEqual(await page.evaluate(() => window.lexCollected), records);
    await page.locator("#news-list article").first().waitFor({ state: "attached" });
    const period = sample.collectedOn === today ? "1" : "0";
    await page.locator("#today-stamp").selectOption(period);
    const row = page.locator("#news-list article").filter({ hasText: sample.title }).first();
    await row.scrollIntoViewIfNeeded();
    await row.waitFor({ state: "visible" });
    assert.equal(await row.locator("h3").textContent(), sample.title);
    assert.equal(await row.locator("small").textContent(), sample.publisher);
    assert.equal(await row.locator("a").getAttribute("href"), sample.url);
    console.log(name, "通过", revision, period === "1" ? "今日" : "全部", sample.title);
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
