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
  const eu = new Set(
    "at be bg hr cy cz dk ee fi fr de gr hu ie it lv lt lu mt nl pl pt ro sk si es se".split(
      " ",
    ),
  );
  const types = ["全部", "立法动态", "司法案例", "监管动态", "学术前沿"];
  const category = {
    法规: "立法动态",
    立法资料: "立法动态",
    立法说明: "立法动态",
    部门规章: "监管动态",
    官方指引: "监管动态",
    政策咨询: "监管动态",
    研究报告: "监管动态",
    官方资料: "监管动态",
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
    ["copyright.js", "copyrightRecords"],
    ["topics.js", "topicRecords"],
    ["news-items.js", "newsAdditions"],
    ["globe.js", "createNewsGlobe"],
  ];
  let assets = null,
    token = 0,
    globe = null,
    topic = null,
    items = [],
    keys = [],
    jur = "",
    type = "全部",
    uiObserver = null;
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
  function setJur(key, focus) {
    jur = key;
    renderPicks();
    renderNews();
    globe?.select(key, focus);
  }
  function renderPicks() {
    const host = $("#jur-picks");
    host.replaceChildren();
    const choices = ["", ...keys];
    if (jur && !choices.includes(jur)) choices.push(jur);
    for (const key of choices) {
      const b = document.createElement("button");
      b.dataset.jur = key;
      b.textContent = key ? countryName(key) : "全球";
      b.setAttribute("aria-pressed", String(key === jur));
      b.onclick = () => {
        setJur(key, true);
        host
          .querySelector('[aria-pressed="true"]')
          .focus({ preventScroll: true });
      };
      host.append(b);
    }
  }
  function positionDot() {
    const bar = $("#news-types"),
      active = bar.querySelector("[aria-pressed=true]");
    if (!active) return;
    bar.style.setProperty("--dot-x", active.offsetLeft + 1 + "px");
    bar.style.setProperty(
      "--dot-y",
      active.offsetTop + (active.offsetHeight - 7) / 2 + "px",
    );
  }
  function renderTabs() {
    const bar = $("#news-types");
    bar.replaceChildren();
    types.forEach((t) => {
      const b = document.createElement("button");
      b.textContent = t;
      b.dataset.type = t;
      b.onclick = () => {
        type = t;
        renderNews();
      };
      bar.append(b);
    });
    const dot = document.createElement("i");
    dot.className = "traveller";
    dot.setAttribute("aria-hidden", "true");
    bar.append(dot);
  }
  const ext =
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 2.5h4.5V7M13 3 7 9M7 4H3v9h9V9"/></svg>';
  function renderNews() {
    const filtered = items.filter(
      (r) =>
        (!jur || r.jur === jur || (eu.has(jur) && r.jur === "eu")) &&
        (type === "全部" || type === (category[r.kind] || r.kind)),
    );
    $("#news-types")
      .querySelectorAll("button")
      .forEach((b) => {
        const yes = b.dataset.type === type;
        b.setAttribute("aria-pressed", String(yes));
        b.setAttribute("aria-current", String(yes));
      });
    positionDot();
    $("#news-types").classList.add("ready");
    const where = jur ? countryName(jur) : "全球";
    const includesEU = eu.has(jur) && filtered.some((r) => r.jur === "eu");
    $("#feed-count").textContent =
      where +
      (includesEU ? "（含欧盟资料）" : "") +
      " · " +
      filtered.length +
      " 条资讯";
    const list = $("#news-list");
    if (!filtered.length) {
      list.innerHTML =
        '<div class="empty-news"><p>' +
        escape(where) +
        "在当前筛选下暂无收录。</p></div>";
      const container = list.firstElementChild;
      if (type !== "全部") {
        const b = document.createElement("button");
        b.textContent = "查看全部类型";
        b.onclick = () => {
          type = "全部";
          renderNews();
        };
        container.append(b);
      }
      if (jur) {
        const b = document.createElement("button");
        b.textContent = "查看全球资讯";
        b.onclick = () => setJur("", true);
        container.append(b);
      }
      return;
    }
    list.innerHTML = filtered
      .map(
        (r) =>
          '<article class="news-row"><a target="_blank" rel="noopener noreferrer" href="' +
          escape(r.url) +
          '"><div class="news-byline"><span>' +
          escape(category[r.kind] || r.kind) +
          "</span><i></i><span>" +
          countryName(r.jur) +
          '</span><time datetime="' +
          r.date +
          '">' +
          r.date.replaceAll("-", ".") +
          "</time></div><h3>" +
          escape(r.title) +
          "</h3><p>" +
          escape(r.summary) +
          '</p><div class="news-source"><span>' +
          escape(r.publisher) +
          '</span><span class="original">阅读原文' +
          ext +
          "</span></div></a></article>",
      )
      .join("");
  }
  function close() {
    token++;
    globe?.dispose();
    globe = null;
    uiObserver?.disconnect();
    uiObserver = null;
    topic = null;
  }
  async function open(field) {
    close();
    const request = token;
    topic = field.id;
    type = "全部";
    jur = "";
    $("#detail").scrollTop = 0;
    $("#news-list").textContent = "";
    $("#feed-count").textContent = "正在载入资讯…";
    $("#news-types").replaceChildren();
    $("#jur-picks").replaceChildren();
    $("#reset-globe").onclick = null;
    try {
      await ready();
      if (token !== request) return;
      items = [
        ...window.copyrightRecords,
        ...window.topicRecords,
        ...window.newsAdditions,
      ]
        .filter((r) => r.topic === topic)
        .sort(
          (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
        );
      keys = Object.keys(names).filter((k) => items.some((r) => r.jur === k));
      // Start within the coverage area for topics concentrated on one hemisphere.
      const centers = {
        copyright: [53, 30],
        ai: [57, 34],
        privacy: [116, 33],
        platform: [0, 45],
        competition: [-39, 42],
        company: [48, 29],
        civil: [3, 45],
        crime: [62, 40],
        labor: [-49, 47],
        finance: [58, 31],
        climate: [-48, 52],
        intl: [136, -1],
      };
      renderTabs();
      renderPicks();
      renderNews();
      globe = window.createNewsGlobe($("#news-globe"), {
        points,
        isEuMember: (iso) => eu.has(iso),
        name: countryName,
        onPick: (key) => setJur(key, false),
      });
      globe.start(keys, centers[topic] || [25, 26]);
      $("#reset-globe").onclick = () => globe?.reset();
      uiObserver = new ResizeObserver(positionDot);
      uiObserver.observe($("#news-types"));
    } catch (error) {
      if (token !== request) return;
      $("#feed-count").textContent = "资料加载未完成";
      $("#news-list").innerHTML =
        '<div class="load-error"><button>重新载入</button></div>';
      $("#news-list button").onclick = () => open(field);
      console.error("Unable to load topic view", error);
    }
  }
  return { open, close };
})();
