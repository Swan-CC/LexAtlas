"use strict";
window.LexNews = (() => {
  const names = {
    cn: "中国",
    jp: "日本",
    kr: "韩国",
    sg: "新加坡",
    us: "美国",
    ca: "加拿大",
    gb: "英国",
    eu: "欧盟",
    de: "德国",
    fr: "法国",
    au: "澳大利亚",
  };
  const points = {
    cn: [104, 35],
    jp: [138, 36],
    kr: [128, 36],
    sg: [103.82, 1.35],
    us: [-98, 39],
    ca: [-102, 56],
    gb: [-2.5, 54.8],
    eu: [4.35, 50.85],
    de: [10, 51],
    fr: [2.5, 46.7],
    au: [133, -25],
  };
  // ISO country codes for the EU jurisdiction shown in the source records.
  const euMembers = new Set(
    "at be bg hr cy cz dk ee fi fr de gr hu ie it lv lt lu mt nl pl pt ro sk si es se".split(
      " ",
    ),
  );
  function mapJurisdiction(code) {
    if (keys.includes(code)) return code;
    return keys.includes("eu") && euMembers.has(code) ? "eu" : code;
  }
  const types = ["全部", "立法动态", "司法案例", "监管动态", "学术前沿"];
  const category = {
    法规: "立法动态",
    立法资料: "立法动态",
    立法说明: "立法动态",
    部门规章: "监管动态",
    官方指引: "监管动态",
    政策咨询: "监管动态",
    官方资料: "监管动态",
    监管执法: "监管动态",
    商业交易: "监管动态",
    实务解读: "监管动态",
    研究报告: "学术前沿",
  };
  const $ = (selector) => document.querySelector(selector),
    nativeNames = new Intl.DisplayNames(["zh-CN"], {
      type: "region",
      fallback: "none",
    });
  function countryName(k) {
    return (
      names[k] ||
      (/^[a-z]{2}$/.test(k) ? nativeNames.of(k.toUpperCase()) : null) ||
      window.globeFeatures?.find((f) => f.properties.id === k)?.properties
        .name ||
      k
    );
  }
  const escape = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (ch) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[ch],
    );
  const modules = [
    ["vendor/d3-geo-bundle.js", "d3"],
    ["globe-data.js", "globeFeatures"],
    ["globe.js", "createNewsGlobe"],
  ];
  let assets = null,
    token = 0,
    globe = null,
    observer = null,
    reveals = null,
    timer = 0,
    records = [],
    activeField = null,
    items = [],
    keys = [],
    jur = "",
    type = "全部";
  function ready() {
    if (!assets)
      assets = Promise.all(
        modules.map(
          ([src, key]) =>
            new Promise((resolve, reject) => {
              if (window[key]) {
                resolve();
                return;
              }
              const script = document.createElement("script");
              script.src = src;
              script.onload = resolve;
              script.onerror = () => {
                script.remove();
                reject(new Error(src));
              };
              document.head.append(script);
            }),
        ),
      ).catch((err) => {
        assets = null;
        throw err;
      });
    return assets;
  }
  const dayFormatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scrollStyle = () => (reduced.matches ? "instant" : "smooth");
  function updatePeriod() {
    clearTimeout(timer);
    const today = dayFormatter.format(new Date());
    const picker = $("#today-stamp");
    // Calendar weeks in Shanghai, independent of the visitor's local time zone.
    const day = 86400000;
    const midnight = Date.parse(today + "T00:00:00+08:00");
    const weekday = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
    const monday = midnight - weekday * day;
    const previous = picker.value === "previous";
    const all = picker.value === "0";
    const start = dayFormatter.format(monday - (previous ? 7 : picker.value === "four" ? 21 : 0) * day);
    const end = dayFormatter.format(monday + (previous ? -1 : 6) * day);
    items = all ? records : records.filter(r =>
      r.collectedOn >= start && r.collectedOn <= end && r.collectedOn <= today
    );
    keys = [...new Set(items.map(r => r.jur))].sort((a, b) =>
      countryName(a).localeCompare(countryName(b), "zh-CN"),
    );
    if (!keys.includes(jur)) jur = "";
    const label = all ? "全部" : picker.selectedOptions[0].textContent;
    $("#period-label").textContent = label + "收录文献";
    $("#today-count").textContent = items.length;
    const until = start.slice(0, 4) === end.slice(0, 4) ? end.slice(5) : end;
    $("#map-day").textContent = all ? "全部日期" : (start + " – " + until).replaceAll("-", ".");
    renderJur();
    renderNews();
    updateCoverage();
    timer = setTimeout(updatePeriod, Math.max(100, monday + 7 * day - Date.now() + 100));
  }
  function updateCoverage() {
    globe.highlight(
      keys.flatMap((key) => (key === "eu" ? [...euMembers] : [key])),
    );
    $("#coverage-count").textContent = keys.length;
    const disclosure = $("#covered-jurs");
    $("#jur-shortcuts").replaceChildren();
    for (const key of keys) {
      const b = document.createElement("button");
      const count = items.filter((record) => record.jur === key).length;
      b.textContent = countryName(key) + " · " + count + " 篇";
      b.onclick = () => {
        disclosure.open = false;
        readFeed(key, "全部");
      };
      $("#jur-shortcuts").append(b);
    }
    disclosure.onkeydown = (e) => {
      if (e.key === "Escape" && disclosure.open) {
        disclosure.open = false;
        disclosure.querySelector("summary").focus();
      }
    };
  }
  function onVisible() {
    if (!document.hidden && globe) updatePeriod();
  }
  function positionDot() {
    const host = $("#news-types"),
      active = host.querySelector('[aria-pressed="true"]');
    if (!active) return;
    host.style.setProperty("--dot-x", active.offsetLeft + "px");
    host.style.setProperty(
      "--dot-y",
      active.offsetTop + (active.offsetHeight - 6) / 2 + "px",
    );
  }
  function renderTypes() {
    const host = $("#news-types");
    host.replaceChildren();
    const available = new Set(records.map((r) => category[r.kind] || r.kind));
    for (const t of new Set([...types, ...available])) {
      const b = document.createElement("button");
      b.textContent = t;
      b.dataset.type = t;
      b.onclick = () => {
        type = t;
        renderNews();
      };
      host.append(b);
    }
    const dot = document.createElement("i");
    dot.className = "traveller";
    dot.setAttribute("aria-hidden", "true");
    host.append(dot);
  }
  function renderJur() {
    const select = $("#jur-select"),
      choices = ["", ...new Set([...keys, ...(jur ? [jur] : [])])];
    select.replaceChildren();
    for (const k of choices)
      select.add(new Option(k ? countryName(k) : "全球", k));
    select.value = jur;
    select.onchange = () => {
      jur = select.value;
      renderNews();
    };
  }
  function renderNews() {
    const rows = items.filter(
      (r) =>
        (!jur || jur === r.jur) &&
        (type === "全部" || type === (category[r.kind] || r.kind)),
    );
    $("#news-types")
      .querySelectorAll("button")
      .forEach((b) => {
        const selected = b.dataset.type === type;
        b.setAttribute("aria-pressed", String(selected));
        b.setAttribute("aria-current", String(selected));
      });
    positionDot();
    $("#news-types").classList.add("ready");
    const region = jur ? countryName(jur) : "全球";
    $("#feed-title").textContent = region + "法规与资讯";
    $("#feed-count").textContent = region + " · " + rows.length + " 条";
    const list = $("#news-list");
    list
      .querySelectorAll(".reveal-block")
      .forEach((el) => reveals?.unobserve(el));
    if (!rows.length) {
      const box = document.createElement("div");
      box.className = "empty-notes";
      const p = document.createElement("p");
      p.textContent = region + "在当前筛选下暂无收录。";
      box.append(p);
      const reset = document.createElement("button");
      reset.textContent = "查看全球全部资讯";
      reset.onclick = () => {
        jur = "";
        type = "全部";
        $("#today-stamp").value = "0";
        updatePeriod();
      };
      box.append(reset);
      list.replaceChildren(box);
      return;
    }
    list.innerHTML = rows
      .map(
        (r) =>
          '<article class="news-row reveal-block"><div class="news-meta"><div class="reveal-cut"><time class="rise" datetime="' +
          escape(r.date) +
          '">' +
          escape(r.date.replaceAll("-", ".")) +
          '</time></div><div class="reveal-cut"><span class="rise">' +
          escape(countryName(r.jur)) +
          " / " +
          escape(category[r.kind] || r.kind) +
          '</span></div></div><a class="news-story" href="' +
          escape(r.url) +
          '" target="_blank" rel="noopener noreferrer"><div><h3 class="reveal-cut"><span class="rise">' +
          escape(r.title) +
          '</span></h3><p class="reveal-cut"><span class="rise">' +
          escape(r.summary) +
          '</span></p><small class="reveal-cut"><span class="rise">' +
          escape(r.publisher) +
          '</span></small></div><span class="original">阅读原文 ↗</span></a></article>',
      )
      .join("");
    list
      .querySelectorAll(".reveal-block")
      .forEach((el) => reveals?.observe(el));
  }
  function readFeed(country, which) {
    jur = country;
    type = which;
    renderJur();
    renderNews();
    $("#feed-heading").focus({ preventScroll: true });
    $("#news-section").scrollIntoView({
      block: "start",
      behavior: scrollStyle(),
    });
  }
  function close() {
    activeField = null;
    token++;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    observer?.disconnect();
    observer = null;
    reveals?.disconnect();
    reveals = null;
    $("#news-section").classList.remove("motion-ready");
    $(".notes-mast").classList.remove("in-view");
    globe?.dispose();
    globe = null;
  }
  async function open(field) {
    close();
    activeField = field;
    const request = token;
    jur = "";
    type = "全部";
    window.scrollTo({ top: 0, behavior: "instant" });
    const hero = $(".wine-hero");
    hero.dataset.field = field.id;
    $("#news-list").replaceChildren();
    $("#feed-count").textContent = "正在载入资讯…";
    $("#coverage-count").textContent = "—";
    $("#today-count").textContent = "—";
    $("#covered-jurs").open = false;
    $("#jur-shortcuts").replaceChildren();
    $("#globe-coordinate").textContent = "";
    $("#jur-select").replaceChildren();
    $("#news-types").replaceChildren();
    $("#feed-title").textContent = "全球法规与资讯";
    $("#back-to-globe").onclick = () => {
      window.scrollTo({ top: 0, behavior: scrollStyle() });
      $("#news-globe").focus({ preventScroll: true });
    };
    try {
      await ready();
      if (request !== token) return;
      records = field.records;
      if ("IntersectionObserver" in window) {
        reveals = new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting } of entries)
              target.classList.toggle("in-view", isIntersecting);
          },
          { rootMargin: "0px 0px -3% 0px" },
        );
        $("#news-section").classList.add("motion-ready");
        reveals.observe($(".notes-mast"));
      }
      renderTypes();
      globe = window.createNewsGlobe($("#news-globe"), {
        name: (code) =>
          mapJurisdiction(code) === "eu"
            ? countryName(code) + " · 欧盟"
            : countryName(code),
        onPick: (code) => readFeed(mapJurisdiction(code), "全部"),
      });
      updatePeriod();
      const firstRegion = keys.includes("cn") ? "cn" : items[0]?.jur;
      globe.start(points[firstRegion] || [35, 22]);
      document.addEventListener("visibilitychange", onVisible);
      document
        .querySelectorAll("[data-feed]")
        .forEach((b) => (b.onclick = () => readFeed("", b.dataset.feed)));
      observer = new ResizeObserver(positionDot);
      observer.observe($("#news-types"));
    } catch (err) {
      if (request !== token) return;
      $("#feed-count").textContent = "资料加载未完成";
      const retry = document.createElement("button");
      retry.textContent = "重新载入";
      retry.onclick = () => open(field);
      $("#news-list").replaceChildren(retry);
      console.error("Topic view could not load", err);
    }
  }
  $("#today-stamp").onchange = () => { if (globe) updatePeriod(); };
  window.addEventListener("lexatlas-edition", () => {
    if (!globe || !activeField) return;
    records = activeField.records;
    updatePeriod();
  });
  return { open, close };
})();
