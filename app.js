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
  toastTimer;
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
  const groups = [
    ["atlas", "全球探索", ["atlas", "jur", "article"]],
    ["select", "比较研究", ["select", "report"]],
    ["saved", "我的收藏", ["saved"]],
  ];
  $("#header").innerHTML =
    `<div class="topbar wrap"><a class="brand" href="#atlas/${topic}" aria-label="LexAtlas 首页"><img src="icon.svg" alt=""><span>LEXATLAS</span></a><span class="brand-caption">全球法律图鉴</span><nav aria-label="主导航" data-dots="navigation">${groups.map(([pg, name, pages]) => `<a href="#${pg}/${topic}" aria-label="${name}" class="${pages.includes(page) ? "on" : ""}">${name}</a>`).join("")}</nav><button data-act="search" class="head-search" aria-label="搜索">${ic("search")}</button></div>`;
}
function navigate(hash) {
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}
function renderRoute() {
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
  relief.mount();
  syncDots();
  const strip = document.querySelector(".filter-scroll"),
    active = strip?.querySelector(".on");
  if (active && strip.scrollWidth > strip.clientWidth)
    strip.scrollLeft =
      active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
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
  const pinned = ["copyright", "ai", "privacy", "platform", "competition"];
  const ids = pinned.includes(topic) ? pinned : [...pinned.slice(0, 4), topic];
  return `<div class="filters"><span class="filter-label">研究专题</span><div class="filter-scroll"><div class="filter-options" data-dots="primary-topics">${ids.map((t) => `<button data-topic="${t}" class="${t === topic ? "on" : ""}" aria-pressed="${t === topic}">${tname(t)}</button>`).join("")}</div></div><button class="alltopics" data-act="topics">全部专题 ${ic("grid")}</button></div>`;
}
function home() {
  const active = covered(topic),
    picks = active.slice(0, 3).map((j) => docs(topic, j)[0]);
  const topics = Object.keys(topicInfo),
    index = topics.indexOf(topic);
  const neighbor = (step) =>
    topics[(index + step + topics.length) % topics.length];
  const neighborButton = (step, label) =>
    `<button class="reel-neighbor" data-topic="${neighbor(step)}" aria-label="${label}，${tname(neighbor(step))}"><span>${tname(neighbor(step))}</span></button>`;
  return `${topicPills()}<section class="exhibit">${mapPanel(false)}
    <div class="topic-reel">${neighborButton(-1, "上个专题")}<h1>${tname(topic)}</h1>${neighborButton(1, "下个专题")}</div>
    <div class="exhibit-caption"><div class="exhibit-meta">专题 ${String(index + 1).padStart(2, "0")} / ${topics.length}<i></i>${active.length} 个法域<i></i>${docs(topic).length} 份资料</div><a class="button primary" href="#select/${topic}">${ic("compare")}比较法域</a></div>
  </section><div class="rowhead"><div><h2>专题选读</h2><i class="en">Selected readings</i></div><button class="linkbutton" data-act="readings">全部资料（${docs(topic).length}）</button></div><div class="cards">${picks.map((r) => card(r)).join("")}</div>`;
}
function mapPanel(multi) {
  const keys = covered(topic);
  return `<div class="mapframe"><div class="scene-heading"><span class="scene-id"><i class="fiducial" aria-hidden="true"></i>世界法域 <b>/</b> WORLD MAP</span><span class="gesture">${ic("globe")} 拖动旋转 <b>·</b> 点击${multi ? "选择" : "阅读"}</span></div><div id="relief-view" class="relief-view" tabindex="0" role="group" aria-label="可拖动旋转的立体法域地图，方向键调整视角，加减键缩放，Home 键复位"><canvas aria-hidden="true"></canvas>${keys.map((j) => `<button class="marker ${multi && selected.includes(j) ? "chosen" : ""}" data-jur="${j}" aria-label="${jname(j)}，${docs(topic, j).length} 份资料"><span class="pin-core"></span><span class="tag">${jurisdictions[j][0]}</span></button>`).join("")}</div><div class="scene-controls"><div class="zoom-controls"><button data-act="zoomIn" aria-label="放大地图">${ic("plus")}</button><button data-act="zoomOut" aria-label="缩小地图">${ic("minus")}</button><button data-act="resetMap" aria-label="恢复默认视角">${ic("target")}</button></div><div class="scene-legend"><i></i>有专题资料</div><button class="linkbutton" data-act="${multi ? "toCards" : "jurList"}">${ic("list")}法域列表</button></div></div>`;
}
function pickJur(j) {
  if (page === "select") toggleSelection(j);
  else navigate(profile(topic, j));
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
  paint();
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
    ' 个</span></div><div class="choose" data-dots="jur-selection">' +
    active
      .map(
        (j) =>
          '<button class="' +
          (selected.at(-1) === j
            ? "on recent"
            : selected.includes(j)
              ? "on"
              : "") +
          '" aria-pressed="' +
          selected.includes(j) +
          '" data-choose="' +
          j +
          '"><span>' +
          jname(j) +
          "<small>" +
          jurisdictions[j][1] +
          "</small></span>" +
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
  syncDots();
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
                "" +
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
      relief.zoomBy(0.25);
      break;
    case "zoomOut":
      relief.zoomBy(-0.25);
      break;
    case "resetMap":
      relief.reset();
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
  else if (d.jur) pickJur(d.jur);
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
// Record local offsets so shared dots glide across a group even when the
// document fragment is replaced by a route or filter change.
const previousDots = new Map();
function syncDots() {
  const groups = document.querySelectorAll(
    "[data-dots],.tabs,.topicgrid:has([data-topic]),.buttons:has([data-issue])",
  );
  for (const group of groups) {
    const key =
      group.dataset.dots ||
      Object.keys(group.querySelector("button")?.dataset || {})[0];
    if (!key) continue;
    group.classList.add("dot-group");
    const active = group.querySelector(".recent") || group.querySelector(".on");
    if (!active) continue;
    for (const el of group.querySelectorAll("button,a")) {
      if (el.tagName === "BUTTON")
        el.setAttribute("aria-pressed", String(el.classList.contains("on")));
      else if (el === active) el.setAttribute("aria-current", "page");
    }
    let dot = group.querySelector(":scope > .travel-dot");
    if (!dot) {
      dot = document.createElement("i");
      dot.className = "travel-dot";
      dot.setAttribute("aria-hidden", "true");
      group.append(dot);
    }
    const g = group.getBoundingClientRect(),
      r = active.getBoundingClientRect();
    const x = r.left - g.left + group.scrollLeft + 3,
      y =
        r.top -
        g.top +
        group.scrollTop +
        (group.classList.contains("choose") ? 14 : r.height / 2 - 3);
    dot.style.transform = `translate(${x}px,${y}px)`;
    const last = previousDots.get(key);
    if (
      last &&
      (last.x !== x || last.y !== y) &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      dot.animate(
        [
          { transform: `translate(${last.x}px,${last.y}px)` },
          { transform: dot.style.transform },
        ],
        { duration: 260, easing: "cubic-bezier(.2,.75,.2,1)" },
      );
    }
    previousDots.set(key, { x, y });
  }
}
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(syncDots, 90);
});
window.addEventListener("hashchange", renderRoute);
window.addEventListener("DOMContentLoaded", renderRoute, { once: true });
