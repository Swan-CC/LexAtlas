"use strict";
const topicInfo = {
  copyright: ["生成式 AI 著作权", "spark", "训练数据使用", "生成内容保护"],
  ai: ["人工智能监管", "cpu", "监管对象", "监管方式"],
  privacy: ["数据与个人信息保护", "lock", "保护对象", "个人权利"],
  platform: ["数字平台治理", "layers", "平台义务", "用户救济"],
  competition: ["竞争法与反垄断", "scales", "规制对象", "执法工具"],
  company: ["公司治理", "building", "治理主体", "披露机制"],
  civil: ["民商法前沿", "book", "保护对象", "救济途径"],
  crime: ["网络犯罪", "shield", "规制行为", "调查手段"],
  labor: ["劳动与社会保障", "people", "保护对象", "雇主义务"],
  finance: ["金融科技监管", "coins", "监管对象", "准入要求"],
  climate: ["环境与气候", "leaf", "政策目标", "实施机制"],
  intl: ["国际贸易与投资", "globe", "适用范围", "执行机制"],
};
const jurisdictions = {
  cn: ["中国", "China"],
  us: ["美国", "United States"],
  jp: ["日本", "Japan"],
  eu: ["欧盟", "European Union"],
  gb: ["英国", "United Kingdom"],
  de: ["德国", "Germany"],
  fr: ["法国", "France"],
  ca: ["加拿大", "Canada"],
  kr: ["韩国", "South Korea"],
  sg: ["新加坡", "Singapore"],
  au: ["澳大利亚", "Australia"],
};
const shapes = {
  spark:
    '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2zM20 2v4m-2-2h4"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  scales: '<path d="M12 3v17m-4 1h8M3 7l9-2 9 2M5 8l-3 7h6zM19 8l-3 7h6z"/>',
  building:
    '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9v1m6-1v1m-6 4v1m6-1v1m-4 5v-3h2v3"/>',
  book: '<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1zm0 0v15"/>',
  shield: '<path d="m12 2 8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z"/>',
  people:
    '<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/>',
  coins:
    '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v7c0 4 12 4 12 0V7M3 11c0 4 12 4 12 0m3 0c5 1 3 5-1 5m4-3v5c0 3-7 4-9 2"/>',
  leaf: '<path d="M4 20c1-8 9-10 13-14M5 16C1 7 14 4 21 3c-1 10-5 18-16 13z"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  compare: '<path d="M3 5h7v14H3zm11 0h7v14h-7z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  minus: '<path d="M4 12h16"/>',
  target:
    '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  pin: '<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0z"/><circle cx="12" cy="9" r="2"/>',
  file: '<path d="M5 3h9l5 5v13H5zm9 0v6h5M8 13h8m-8 4h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  external: '<path d="M13 3h8v8m0-8L10 14m0-8H4v14h14v-6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  sliders:
    '<path d="M3 7h7m4 0h7M3 17h11m4 0h3"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
};
const ic = (name) =>
  '<svg aria-hidden="true" class="ic" viewBox="0 0 24 24">' +
  (shapes[name] || "") +
  "</svg>";
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const records = [
  ...(window.copyrightRecords || []),
  ...(window.topicRecords || []),
].sort((a, b) => b.date.localeCompare(a.date));
const geo = window.geoAtlas;
const docs = (topic, jur) =>
  records.filter((r) => r.topic === topic && (!jur || r.jur === jur));
const covered = (topic) => [...new Set(docs(topic).map((r) => r.jur))];
const tname = (t) => topicInfo[t][0],
  jname = (j) => jurisdictions[j][0];
const art = (r) => "#article/" + r.topic + "/" + r.id,
  profile = (t, j) => "#jur/" + t + "/" + j;
const $ = (s) => document.querySelector(s);
function saved(key) {
  try {
    const v = JSON.parse(localStorage.getItem("lexatlas-" + key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
const favorites = saved("articles").filter((id) =>
    records.some((r) => r.id === id),
  ),
  follows = saved("follows").filter(
    (x) =>
      typeof x === "string" &&
      topicInfo[x.split("/")[0]] &&
      jurisdictions[x.split("/")[1]],
  );
function save(key, v) {
  try {
    localStorage.setItem("lexatlas-" + key, JSON.stringify(v));
  } catch {
    notify("浏览器限制了存储，本次打开期间仍可使用收藏。");
  }
}
let page = "atlas",
  topic = "copyright",
  jur = "",
  id = "",
  selected = [],
  view = "side",
  issue = 0,
  kind = "全部",
  zoom = 1,
  pan = [0, 0],
  drag = null,
  toastTimer,
  focusTimer;
const modal = $("#dialog");
function notify(msg) {
  $("#toast").textContent = msg;
  $("#toast").className = "toast show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").className = "toast"), 2300);
}
function button(action, label, icon = "", extra = "") {
  return (
    '<button class="button ' +
    extra +
    '" data-act="' +
    action +
    '">' +
    (icon ? ic(icon) : "") +
    esc(label) +
    "</button>"
  );
}
function header() {
  const n = favorites.length + follows.length;
  $("#header").innerHTML =
    '<div class="topbar wrap"><a class="brand" href="#atlas/' +
    topic +
    '" aria-label="LexAtlas 首页"><img src="icon.svg" alt=""><span>LexAtlas<b>.</b></span></a><nav aria-label="主导航"><a class="' +
    (["atlas", "jur", "article"].includes(page) ? "on" : "") +
    '" href="#atlas/' +
    topic +
    '">全球探索</a><a class="' +
    (["select", "report"].includes(page) ? "on" : "") +
    '" href="#select/' +
    topic +
    '">比较研究</a></nav><div class="headacts"><button data-act="search" aria-label="搜索">' +
    ic("search") +
    '</button><i class="divider"></i><a href="#saved/' +
    topic +
    '" aria-label="我的收藏">' +
    ic("bookmark") +
    '<span class="long">我的收藏</span>' +
    (n ? '<span class="count">' + n + "</span>" : "") +
    "</a></div></div>";
}
function navigate(hash) {
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}
function renderRoute() {
  clearTimeout(focusTimer);
  $("#toast").className = "toast";
  if (modal.open) modal.close();
  const [pg, tid, arg, tab] = location.hash.slice(1).split("/");
  page = ["atlas", "jur", "article", "select", "report", "saved"].includes(pg)
    ? pg
    : "atlas";
  topic = Object.hasOwn(topicInfo, tid) ? tid : "copyright";
  jur = "";
  id = "";
  kind = "全部";
  zoom = 1;
  pan = [0, 0];
  if (page === "jur") {
    if (covered(topic).includes(arg)) jur = arg;
    else page = "atlas";
  }
  if (page === "article") {
    if (docs(topic).some((r) => r.id === arg)) id = arg;
    else page = "atlas";
  }
  if (page === "select" || page === "report") {
    selected = [
      ...new Set(
        (arg || "").split(",").filter((j) => covered(topic).includes(j)),
      ),
    ].slice(0, 4);
    if (page === "report" && selected.length < 2) page = "select";
    view = ["side", "issues", "time"].includes(tab) ? tab : "side";
    issue = 0;
  }
  header();
  paint();
  window.scrollTo(0, 0);
  $("#main").focus({ preventScroll: true });
  document.title =
    {
      atlas: "全球法律图鉴",
      jur: jur ? jname(jur) + " · " + tname(topic) : "法域阅读",
      article: id ? records.find((r) => r.id === id).title : "资料阅读",
      select: "选择比较法域",
      report: "比较研究",
      saved: "我的收藏",
    }[page] + " | LexAtlas";
}
function paint() {
  const main = $("#main");
  main.innerHTML = {
    atlas: home,
    jur: jurPage,
    article: articlePage,
    select: selectPage,
    report: reportPage,
    saved: savedPage,
  }[page]();
  bindMap();
}
function trail(parts) {
  return (
    '<div class="trail"><a href="#atlas/' +
    topic +
    '">全球探索</a>' +
    parts
      .map(
        ([label, href]) =>
          " <span>/</span> " +
          (href
            ? '<a href="' + href + '">' + esc(label) + "</a>"
            : "<span>" + esc(label) + "</span>"),
      )
      .join("") +
    "</div>"
  );
}
function meta(r) {
  return (
    '<div class="readmeta"><span class="jur">' +
    jname(r.jur) +
    '</span><i class="sep"></i><span>' +
    esc(r.kind) +
    '</span><i class="sep"></i><time>' +
    r.date.replaceAll("-", ".") +
    "</time></div>"
  );
}
function card(r, style = "doccard") {
  return (
    '<a class="' +
    style +
    '" href="' +
    art(r) +
    '">' +
    meta(r) +
    "<h3>" +
    esc(r.title) +
    "</h3><p>" +
    esc(r.summary) +
    "</p></a>"
  );
}
function topicPills() {
  let ids = ["copyright", "ai", "privacy", "platform", "competition"];
  if (!ids.includes(topic)) ids = [topic, ...ids.slice(0, 4)];
  return (
    '<div class="pills"><div class="scroller">' +
    ids
      .map(
        (t) =>
          '<button class="pill ' +
          (t === topic ? "on" : "") +
          '" aria-pressed="' +
          (t === topic) +
          '" data-topic="' +
          t +
          '">' +
          ic(topicInfo[t][1]) +
          tname(t) +
          "</button>",
      )
      .join("") +
    '</div><button class="pill alltopics" data-act="topics">' +
    ic("grid") +
    "全部专题</button></div>"
  );
}
function home() {
  const active = covered(topic);
  const picks = active.slice(0, 3).map((j) => docs(topic, j)[0]);
  return (
    '<div class="intro"><div><h1>全球法律图鉴</h1><p>从世界地图出发，探索同一法律议题在不同法域的实践。</p></div><div class="metrics"><div><strong>' +
    Object.keys(topicInfo).length +
    "</strong><small>研究专题</small></div><div><strong>" +
    new Set(records.map((r) => r.jur)).size +
    "</strong><small>收录法域</small></div></div></div>" +
    topicPills() +
    '<section><div class="maphead"><div><h2>法域探索</h2><i class="en">World Atlas</i></div><div class="mode"><a class="on" href="#atlas/' +
    topic +
    '">' +
    ic("map") +
    '探索</a><a href="#select/' +
    topic +
    '">' +
    ic("compare") +
    "比较</a></div></div>" +
    mapPanel(false) +
    '</section><div class="rowhead"><div><h2>专题选读</h2><i class="en">Selected Readings</i></div><button class="linkbutton" data-act="readings">' +
    ic("book") +
    "全部资料（" +
    docs(topic).length +
    '）</button></div><div class="cards">' +
    picks.map((r) => card(r)).join("") +
    "</div>"
  );
}
function makeCompass() {
  return '<svg class="compass" viewBox="0 0 38 66" aria-hidden="true"><text x="19" y="10" text-anchor="middle" fill="#43594b" font-family="Georgia" font-size="12">N</text><g transform="translate(19 36)" stroke="#6b7f6d" stroke-width=".8"><circle r="10" fill="none"/><path d="M0-20 4-2 0 0zM0 0l-4 2 4 18z" fill="#48614e"/><path d="M0-20-4-2 0 0zM0 0l4 2-4 18z" fill="#f3f5e8"/><path d="M-14 0h28" fill="none"/></g></svg>';
}
function mapPanel(multi) {
  return (
    '<div class="mapframe"><div class="mapstage" id="stage"><div class="maplabel"><span class="en">Thematic Map</span><strong>' +
    tname(topic) +
    '</strong></div><svg id="map" class="world" aria-label="世界法域专题地图"></svg>' +
    makeCompass() +
    '<div class="scale" aria-hidden="true">EQUAL EARTH<i></i></div><div class="maptools"><div><button data-act="zoomIn" aria-label="放大地图">' +
    ic("plus") +
    '</button><button data-act="zoomOut" aria-label="缩小地图">' +
    ic("minus") +
    '</button></div><button data-act="resetMap" aria-label="恢复全球视图">' +
    ic("target") +
    '</button></div><div id="tip" class="tip" hidden></div></div><div class="mapbottom"><span class="legend"><i class="swatch"></i>' +
    covered(topic).length +
    ' 个收录法域<i class="swatch pale"></i><span class="offlabel">暂无资料</span></span><button class="linkbutton" data-act="' +
    (multi ? "toCards" : "jurList") +
    '">' +
    ic("list") +
    "法域列表</button></div></div>"
  );
}
const markerOffsets = {
  us: [-18, 24],
  ca: [4, -18],
  cn: [-10, -24],
  jp: [30, 9],
  kr: [-22, 21],
  sg: [15, 19],
  au: [-4, 17],
  gb: [-36, -20],
  eu: [18, 24],
  fr: [-30, 20],
  de: [29, -14],
};
function marker(j) {
  const p = geo.points[j];
  if (!p) return "";
  const mapScale = $("#map").getScreenCTM()?.a || 1;
  const labelScale = Math.max(1, Math.min(3.3, 1 / mapScale));
  const compact = mapScale < 0.65;
  const compactOffsets = {
    gb: [-34, -17],
    eu: [6, 24],
    jp: [10, -19],
    cn: [-21, 18],
    de: [27, -13],
    fr: [-28, 15],
  };
  let [dx, dy] = (compact && compactOffsets[j]) || markerOffsets[j];
  dx *= labelScale;
  dy *= labelScale;
  const [x, y] = p,
    sel = page === "select" && selected.includes(j);
  return (
    '<g class="marker ' +
    (sel ? "selected" : "") +
    '" tabindex="0" role="button" aria-label="' +
    jname(j) +
    "，" +
    docs(topic, j).length +
    ' 份资料" data-jur="' +
    j +
    '"><path d="M' +
    x +
    " " +
    y +
    "l" +
    dx +
    " " +
    dy +
    '" fill="none" stroke="#71856f" stroke-width="1"/><circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="7" fill="#345b4330"/><circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="3.3" stroke="#f8faee" stroke-width="1.6" fill="#345a41"/><g transform="translate(' +
    (x + dx) +
    " " +
    (y + dy) +
    ") scale(" +
    labelScale +
    ')"><rect class="balloon" x="-20" y="-10" width="40" height="20" rx="3"/><text text-anchor="middle" y="4">' +
    jname(j) +
    "</text></g></g>"
  );
}
function bindMap() {
  const svg = $("#map");
  if (!svg || !geo) return;
  const active = covered(topic),
    w = geo.width,
    h = geo.height;
  svg.setAttribute("viewBox", "0 -6 " + w + " " + (h + 12));
  const eu = geo.euMembers || [];
  const lands = geo.countries
    .map((c) => {
      let key = active.includes(c.id)
        ? c.id
        : active.includes("eu") && eu.includes(c.id)
          ? "eu"
          : "";
      return (
        '<path d="' +
        c.path +
        '" class="land ' +
        (key ? "active" : "") +
        " " +
        (page === "select" && selected.includes(key) ? "selected" : "") +
        '" ' +
        (key ? 'data-jur="' + key + '"' : "") +
        "/>"
      );
    })
    .join("");
  const lines =
    page === "select"
      ? selected
          .slice(1)
          .map((j, i) => {
            const a = geo.points[selected[i]],
              b = geo.points[j];
            if (!a || !b) return "";
            return (
              '<path d="M' +
              a.join(" ") +
              " Q" +
              (a[0] + b[0]) / 2 +
              " " +
              (Math.min(a[1], b[1]) - 48) +
              " " +
              b.join(" ") +
              '" fill="none" stroke="#6a7852" stroke-dasharray="4 3" stroke-width="1.7"/>'
            );
          })
          .join("")
      : "";
  svg.innerHTML =
    '<g id="maplayer"><path class="grid" d="' +
    geo.grid +
    '"/>' +
    lands +
    '<g aria-hidden="true" class="ocean"><text x="' +
    0.075 * w +
    '" y="' +
    0.64 * h +
    '">Pacific Ocean</text><text x="' +
    0.432 * w +
    '" y="' +
    0.69 * h +
    '">Atlantic Ocean</text><text x="' +
    0.625 * w +
    '" y="' +
    0.81 * h +
    '">Indian Ocean</text></g>' +
    lines +
    active.map(marker).join("") +
    "</g>";
  applyZoom(false);
  const tip = $("#tip"),
    stage = $("#stage");
  function tooltip(e) {
    if (drag) return;
    const target = e.target.closest("[data-jur]");
    if (!target) {
      tip.hidden = true;
      return;
    }
    const j = target.dataset.jur;
    const rect = stage.getBoundingClientRect();
    tip.textContent = jname(j) + " · " + docs(topic, j).length + " 份资料";
    tip.hidden = false;
    tip.style.left =
      Math.max(
        4,
        Math.min(e.clientX - rect.left + 10, rect.width - tip.offsetWidth - 5),
      ) + "px";
    tip.style.top =
      Math.max(3, Math.min(e.clientY - rect.top - 32, rect.height - 35)) + "px";
  }
  svg.onpointermove = (e) => {
    if (!drag) {
      tooltip(e);
      return;
    }
    const scale = svg.getScreenCTM().a;
    const dx = (e.clientX - drag.x) / scale,
      dy = (e.clientY - drag.y) / scale;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      drag.moved = true;
      svg.setPointerCapture(e.pointerId);
    }
    pan = [drag.p[0] + dx, drag.p[1] + dy];
    applyZoom(false);
  };
  svg.onpointerleave = () => (tip.hidden = true);
  svg.onpointerdown = (e) => {
    if (zoom > 1) {
      drag = { x: e.clientX, y: e.clientY, p: pan.slice(), moved: false };
      tip.hidden = true;
    }
  };
  const stopDrag = () => {
    if (drag?.moved) svg.dataset.blockclick = "1";
    drag = null;
    setTimeout(() => delete svg.dataset.blockclick, 0);
  };
  svg.onpointerup = stopDrag;
  svg.onpointercancel = stopDrag;
  svg.onkeydown = (e) => {
    if (["Enter", " "].includes(e.key) && e.target.dataset.jur) {
      e.preventDefault();
      pickJur(e.target.dataset.jur);
    }
  };
}
function applyZoom(animate) {
  const layer = $("#maplayer");
  if (!layer) return;
  const { width: w, height: h } = geo;
  pan = [
    Math.max((-w * (zoom - 1)) / 2, Math.min((w * (zoom - 1)) / 2, pan[0])),
    Math.max((-h * (zoom - 1)) / 2, Math.min((h * (zoom - 1)) / 2, pan[1])),
  ];
  layer.style.transition = animate ? "transform .24s ease" : "";
  layer.style.transform =
    "translate(" +
    ((w / 2) * (1 - zoom) + pan[0]) +
    "px," +
    ((h / 2) * (1 - zoom) + pan[1]) +
    "px) scale(" +
    zoom +
    ")";
  $("#stage").classList.toggle("zoomed", zoom > 1);
  $('[data-act="zoomIn"]').disabled = zoom >= 4;
  $('[data-act="zoomOut"]').disabled = zoom <= 1;
}
function pickJur(j) {
  if (page === "select") {
    toggleSelection(j);
    return;
  }
  if (
    $("#maplayer") &&
    geo.points[j] &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !modal.open
  ) {
    zoom = Math.max(1.7, zoom);
    pan = [
      (geo.width / 2 - geo.points[j][0]) * zoom,
      (geo.height / 2 - geo.points[j][1]) * zoom,
    ];
    applyZoom(true);
    clearTimeout(focusTimer);
    focusTimer = setTimeout(() => navigate(profile(topic, j)), 220);
  } else navigate(profile(topic, j));
}
function jurPage() {
  const rs = docs(topic, jur),
    key = topic + "/" + jur,
    follow = follows.includes(key);
  const kinds = ["全部", ...new Set(rs.map((r) => r.kind))];
  return (
    trail([[tname(topic), "#atlas/" + topic], [jname(jur)]]) +
    '<div class="detailhead"><div class="eyebrow">' +
    jurisdictions[jur][1] +
    " / Jurisdiction</div><h1>" +
    jname(jur) +
    " · " +
    tname(topic) +
    '</h1><p class="sub">专题档案收录 ' +
    rs.length +
    ' 份材料，按材料日期排列。</p><div class="buttons">' +
    button(
      "follow",
      follow ? "已关注专题" : "关注专题",
      follow ? "check" : "bookmark",
    ) +
    button("addCompare", "加入比较", "compare", "primary") +
    '</div></div><div class="contentgrid"><section><h2 class="section-title">法域资料</h2><div class="tabs">' +
    kinds
      .map(
        (k) =>
          '<button data-kind="' +
          esc(k) +
          '" class="' +
          (kind === k ? "on" : "") +
          '">' +
          esc(k) +
          "</button>",
      )
      .join("") +
    "</div>" +
    rs
      .filter((r) => kind === "全部" || r.kind === kind)
      .map((r) => card(r, "record"))
      .join("") +
    '</section><aside class="aside"><h2 class="section-title">研究争点</h2>' +
    [0, 1]
      .map((i) => {
        const r = rs.find((r) => usable(r.issues[i]));
        return (
          "<p><b>" +
          topicInfo[topic][i + 2] +
          "</b><br>" +
          (r
            ? esc(r.issues[i]) +
              ' <a class="textlink" href="' +
              art(r) +
              '">查看依据</a>'
            : "本法域已收录材料未展开该问题。") +
          "</p>"
        );
      })
      .join("") +
    "</aside></div>"
  );
}
function articlePage() {
  const r = records.find((r) => r.id === id);
  return (
    trail([
      [tname(topic), "#atlas/" + topic],
      [jname(r.jur), profile(topic, r.jur)],
      ["资料阅读"],
    ]) +
    '<article class="reader">' +
    meta(r) +
    '<h1 class="article-title">' +
    esc(r.title) +
    '</h1><div class="readmeta"><span>' +
    esc(r.publisher) +
    '</span></div><p class="lead">' +
    esc(r.summary) +
    '</p><div class="prose">' +
    r.body.map((p) => "<p>" + esc(p) + "</p>").join("") +
    '</div><div class="sourcebox"><div class="readmeta">原始资料 · ' +
    r.date +
    "</div><b>" +
    esc(r.publisher) +
    '</b><div><a class="linkbutton" target="_blank" rel="noopener noreferrer" href="' +
    esc(r.url) +
    '">阅读官方原文 ' +
    ic("external") +
    '</a></div></div><div class="buttons">' +
    button(
      "bookmark",
      favorites.includes(id) ? "已收藏资料" : "收藏资料",
      favorites.includes(id) ? "check" : "bookmark",
    ) +
    '<a class="button" href="' +
    profile(topic, r.jur) +
    '">' +
    ic("book") +
    "返回法域档案</a></div></article>"
  );
}
function selHash(pg = "select", v = "") {
  return "#" + pg + "/" + topic + "/" + selected.join(",") + (v ? "/" + v : "");
}
function toggleSelection(j) {
  if (!covered(topic).includes(j)) return;
  if (selected.includes(j)) selected = selected.filter((x) => x !== j);
  else if (selected.length < 4) selected.push(j);
  else {
    notify("最多可比较 4 个法域，请先移除一个。");
    return;
  }
  history.replaceState(null, "", selHash());
  const y = window.scrollY;
  paint();
  window.scrollTo(0, y);
}
function selectPage() {
  let active = covered(topic);
  return (
    trail([["比较研究"]]) +
    '<div class="pagehead"><div class="eyebrow">Comparative Research</div><h1>选择比较法域</h1><p class="sub">在同一专题下选择 2–4 个法域，比较制度、争点与发展时间线。</p></div><div class="comptopic">' +
    button("topics", tname(topic), "sliders") +
    '<span class="sub">点击地图标记或下方法域名称进行选择</span></div>' +
    mapPanel(true) +
    '<div class="rowhead" id="cards"><h2>可选法域</h2><span class="sub">' +
    active.length +
    ' 个</span></div><div class="choose">' +
    active
      .map(
        (j) =>
          '<button class="' +
          (selected.includes(j) ? "on" : "") +
          '" aria-pressed="' +
          selected.includes(j) +
          '" data-choose="' +
          j +
          '"><span>' +
          jname(j) +
          "<small>" +
          jurisdictions[j][1] +
          "</small></span>" +
          ic(selected.includes(j) ? "check" : "plus") +
          "</button>",
      )
      .join("") +
    '</div><div class="comparebar"><span>已选 ' +
    selected.length +
    " / 4" +
    (selected.length ? " · " + selected.map(jname).join("、") : "") +
    '</span><button class="button primary" data-act="begin" ' +
    (selected.length < 2 ? "disabled" : "") +
    ">" +
    ic("compare") +
    "开始比较</button></div>"
  );
}
const usable = (s) =>
  s && s !== "本资料未讨论" && !/^本资料未讨论[。.]?$/.test(s);
function reportPage() {
  let report = "";
  if (view === "time") {
    report =
      '<div class="timeline">' +
      reportDocs()
        .slice()
        .reverse()
        .map(
          (r) =>
            "<section>" +
            meta(r) +
            '<a href="' +
            art(r) +
            '">' +
            esc(r.title) +
            "</a><p>" +
            esc(r.summary) +
            "</p></section>",
        )
        .join("") +
      "</div>";
  } else {
    let rows = [];
    if (view === "side") {
      rows = [
        [
          "材料范围",
          (j) =>
            [...new Set(docs(topic, j).map((r) => r.kind))].map(esc).join("、"),
        ],
        [
          "资料要点",
          (j) =>
            docs(topic, j)
              .map((r) => "<p>" + esc(r.summary) + ref(r) + "</p>")
              .join(""),
        ],
        [
          "资料机构",
          (j) =>
            [...new Set(docs(topic, j).map((r) => r.publisher))]
              .map(esc)
              .join("、"),
        ],
      ];
    } else {
      rows = [
        [
          topicInfo[topic][2 + issue],
          (j) => {
            const items = docs(topic, j).filter((r) => usable(r.issues[issue]));
            return items.length
              ? items
                  .map((r) => "<p>" + esc(r.issues[issue]) + ref(r) + "</p>")
                  .join("")
              : "本组材料未展开这一争点。";
          },
        ],
      ];
      report =
        '<div class="buttons" style="margin-bottom:18px">' +
        [0, 1]
          .map(
            (i) =>
              '<button class="chip ' +
              (i === issue ? "on" : "") +
              '" data-issue="' +
              i +
              '">' +
              topicInfo[topic][i + 2] +
              "</button>",
          )
          .join("") +
        "</div>";
    }
    report +=
      '<div class="tablewrap"><table class="studytable" style="min-width:' +
      Math.max(500, selected.length * 205 + 110) +
      'px"><thead><tr><th>比较维度</th>' +
      selected.map((j) => '<th scope="col">' + jname(j) + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          ([key, fn]) =>
            '<tr><th scope="row">' +
            key +
            "</th>" +
            selected.map((j) => "<td>" + fn(j) + "</td>").join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table></div>";
  }
  return (
    trail([["比较研究", selHash()], ["研究报告"]]) +
    '<div class="pagehead"><div class="eyebrow">Comparative Report</div><h1>' +
    tname(topic) +
    ' · 比较研究</h1><p class="sub">' +
    selected.map(jname).join("、") +
    " · " +
    reportDocs().length +
    ' 份收录材料</p><div class="buttons"><a class="button" href="' +
    selHash() +
    '">' +
    ic("sliders") +
    "调整法域</a>" +
    button("export", "导出研究报告", "download") +
    '</div></div><div class="tabs">' +
    [
      ["side", "并列比较"],
      ["issues", "争点比较"],
      ["time", "时间线"],
    ]
      .map(
        ([k, n]) =>
          '<button class="' +
          (view === k ? "on" : "") +
          '" data-view="' +
          k +
          '">' +
          n +
          "</button>",
      )
      .join("") +
    "</div>" +
    report
  );
}
const ref = (r) =>
  '<a class="source" href="' + art(r) + '">' + esc(r.title) + "</a>";
const reportDocs = () => docs(topic).filter((r) => selected.includes(r.jur));
function download() {
  const rs = reportDocs();
  const blocks = [
    "# " + tname(topic) + " · 比较研究",
    selected.map(jname).join("、"),
    "## 并列比较",
    ...selected.flatMap((j) => [
      "### " + jname(j),
      ...docs(topic, j).map(
        (r) => "- " + r.summary + " [" + r.title + "](" + r.url + ")",
      ),
    ]),
    "## 争点比较",
    ...[0, 1].flatMap((i) => [
      "### " + topicInfo[topic][i + 2],
      ...selected.map((j) => {
        const rows = docs(topic, j).filter((r) => usable(r.issues[i]));
        return (
          "**" +
          jname(j) +
          "**\n\n" +
          (rows.length
            ? rows
                .map(
                  (r) =>
                    "- " + r.issues[i] + " [" + r.title + "](" + r.url + ")",
                )
                .join("\n")
            : "本组材料未展开这一争点。")
        );
      }),
    ]),
    "## 材料时间线",
    ...rs
      .slice()
      .reverse()
      .map(
        (r) =>
          "- " +
          r.date +
          " · " +
          jname(r.jur) +
          " · " +
          r.kind +
          " · [" +
          r.title +
          "](" +
          r.url +
          ")（" +
          r.publisher +
          "）",
      ),
  ];
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + blocks.join("\n\n")], {
      type: "text/markdown;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "LexAtlas-" + tname(topic) + "-" + selected.map(jname).join("-") + ".md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  notify("已生成 Markdown 研究报告");
}
function savedPage() {
  return (
    trail([["我的收藏"]]) +
    '<div class="pagehead"><div class="eyebrow">My Library</div><h1>我的收藏</h1><p class="sub">在此浏览器中保存的法域专题与阅读资料。</p></div><h2 class="section-title">关注的专题</h2>' +
    (follows.length
      ? follows
          .map((s) => {
            const [t, j] = s.split("/");
            return (
              '<div class="favrow"><a class="record" href="' +
              profile(t, j) +
              '"><h3>' +
              jname(j) +
              " · " +
              tname(t) +
              '</h3></a><button aria-label="取消关注" data-unfollow="' +
              s +
              '">' +
              ic("close") +
              "</button></div>"
            );
          })
          .join("")
      : '<p class="empty">在法域档案页点击「关注专题」，即可从这里继续研究。</p>') +
    '<h2 class="section-title" style="margin-top:24px">收藏的资料</h2>' +
    (favorites.length
      ? favorites
          .map(
            (f) =>
              '<div class="favrow">' +
              card(
                records.find((r) => r.id === f),
                "record",
              ) +
              '<button aria-label="移除收藏" data-unmark="' +
              f +
              '">' +
              ic("close") +
              "</button></div>",
          )
          .join("")
      : '<div class="empty">阅读时点击「收藏资料」，即可保存在这里。<br><a class="button" href="#atlas/' +
        topic +
        '">' +
        ic("map") +
        "探索地图</a></div>")
  );
}
function toggleSaved(arr, key, value) {
  const i = arr.indexOf(value);
  if (i < 0) arr.unshift(value);
  else arr.splice(i, 1);
  save(key, arr);
  header();
  paint();
  return i < 0;
}
function openModal(title, content) {
  $("#modal").innerHTML =
    '<div class="modalhead"><h2>' +
    title +
    '</h2><button autofocus aria-label="关闭" class="xbtn" data-act="close">' +
    ic("close") +
    "</button></div>" +
    content;
  if (!modal.open) modal.showModal();
}
function searchResults(q) {
  q = q.trim().toLowerCase();
  const found = (s) => s.toLowerCase().includes(q);
  const rows = [];
  for (const [t, v] of Object.entries(topicInfo)) {
    if (found(v[0])) rows.push(["#atlas/" + t, "专题", v[0]]);
  }
  for (const [j, v] of Object.entries(jurisdictions)) {
    if (found(v.join(" "))) {
      const t = covered(topic).includes(j)
        ? topic
        : records.find((r) => r.jur === j)?.topic;
      if (t) rows.push([profile(t, j), "法域", v[0] + " · " + tname(t)]);
    }
  }
  for (const r of records) {
    if (
      found(
        [
          r.title,
          r.summary,
          r.publisher,
          r.kind,
          jname(r.jur),
          tname(r.topic),
        ].join(" "),
      )
    )
      rows.push([art(r), "资料", r.title]);
  }
  return (
    (q ? rows : rows.slice(0, 8))
      .map(
        ([href, type, name]) =>
          '<a class="result" href="' +
          href +
          '">' +
          ic(type === "专题" ? "layers" : type === "法域" ? "pin" : "file") +
          "<span>" +
          esc(name) +
          "</span><small>" +
          type +
          "</small></a>",
      )
      .join("") ||
    '<p class="empty">没有找到相关内容，请尝试法域、资料名称或关键词。</p>'
  );
}
function handleAction(a) {
  switch (a) {
    case "topics":
      openModal(
        "选择研究专题",
        '<div class="topicgrid">' +
          Object.entries(topicInfo)
            .map(
              ([k, v]) =>
                '<button class="' +
                (k === topic ? "on" : "") +
                '" data-topic="' +
                k +
                '">' +
                ic(v[1]) +
                v[0] +
                "</button>",
            )
            .join("") +
          "</div>",
      );
      break;
    case "jurList":
      openModal(
        "选择法域",
        '<p class="sub">' +
          tname(topic) +
          '</p><div class="topicgrid">' +
          covered(topic)
            .map(
              (j) =>
                '<button data-pick="' +
                j +
                '">' +
                ic("pin") +
                jname(j) +
                " · " +
                docs(topic, j).length +
                " 份</button>",
            )
            .join("") +
          "</div>",
      );
      break;
    case "readings":
      openModal(
        "专题资料",
        '<p class="sub">' +
          tname(topic) +
          '</p><div class="results">' +
          docs(topic)
            .map((r) => card(r, "record"))
            .join("") +
          "</div>",
      );
      break;
    case "search":
      openModal(
        "搜索图鉴",
        '<label class="searchbox">' +
          ic("search") +
          '<input id="query" placeholder="搜索专题、法域或资料" aria-label="输入搜索关键词"></label><div class="results" id="results">' +
          searchResults("") +
          "</div>",
      );
      $("#query").focus();
      $("#query").oninput = (e) =>
        ($("#results").innerHTML = searchResults(e.target.value));
      break;
    case "about":
      openModal(
        "关于图鉴与资料",
        '<div class="prose"><p>LexAtlas 通过地图组织各法域的官方材料。每篇选读附材料日期、发布机构和原文入口。比较报告仅归纳所选材料覆盖的问题。</p><p>本站收录固定版本的专题材料。日期对应原始材料的发布、公布或裁判时间。个人收藏与专题关注保存在当前浏览器。</p><p>地图采用 Equal Earth 等积投影，底图来自 Natural Earth 公有领域地理数据。欧盟设独立研究入口。</p><a target="_blank" rel="noopener noreferrer" href="https://www.naturalearthdata.com/">Natural Earth 地图数据</a></div>',
      );
      break;
    case "close":
      modal.close();
      break;
    case "zoomIn":
      zoom = Math.min(4, zoom + 0.5);
      applyZoom(true);
      break;
    case "zoomOut":
      zoom = Math.max(1, zoom - 0.5);
      applyZoom(true);
      break;
    case "resetMap":
      zoom = 1;
      pan = [0, 0];
      applyZoom(true);
      break;
    case "toCards":
      $("#cards").scrollIntoView();
      break;
    case "follow":
      notify(
        toggleSaved(follows, "follows", topic + "/" + jur)
          ? "已关注这个法域专题"
          : "已取消关注",
      );
      break;
    case "bookmark":
      notify(
        toggleSaved(favorites, "articles", id)
          ? "资料已加入收藏"
          : "已移除收藏",
      );
      break;
    case "addCompare":
      navigate("#select/" + topic + "/" + jur);
      break;
    case "begin":
      if (selected.length >= 2) navigate(selHash("report", "side"));
      break;
    case "export":
      download();
      break;
  }
}
document.addEventListener("click", (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      modal.close();
    return;
  }
  const el = e.target.closest("button,a,[data-jur]");
  if (!el) return;
  const d = el.dataset;
  if (d.act) handleAction(d.act);
  else if (d.topic) {
    modal.open && modal.close();
    navigate("#" + (page === "select" ? "select" : "atlas") + "/" + d.topic);
  } else if (d.pick) pickJur(d.pick);
  else if (d.jur && !$("#map")?.dataset.blockclick) pickJur(d.jur);
  else if (d.choose) toggleSelection(d.choose);
  else if (d.kind) {
    kind = d.kind;
    paint();
  } else if (d.view) {
    view = d.view;
    history.replaceState(null, "", selHash("report", view));
    paint();
  } else if (d.issue !== undefined) {
    issue = Number(d.issue);
    paint();
  } else if (d.unfollow) toggleSaved(follows, "follows", d.unfollow);
  else if (d.unmark) toggleSaved(favorites, "articles", d.unmark);
  else if (
    el.tagName === "A" &&
    el.hash &&
    el.origin === location.origin &&
    modal.open
  )
    modal.close();
});
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(bindMap, 100);
});
window.addEventListener("hashchange", renderRoute);
renderRoute();
