"use strict";
(() => {
  // Keep previously bookmarked reading and comparison URLs usable.
  if (
    location.protocol !== "file:" &&
    /^#(jur|article|select|report|saved)\//.test(location.hash)
  ) {
    location.replace("atlas.html" + location.hash);
    return;
  }

  const fields = [
    [
      "copyright",
      "生成式 AI 著作权",
      "GENERATIVE AI COPYRIGHT",
      "知识产权",
      "Who owns the output?",
      "Authorship and training data",
      "#061724",
      true,
    ],
    [
      "ai",
      "人工智能监管",
      "AI REGULATION",
      "人工智能",
      "How do we govern intelligence?",
      "Governance and accountability",
      "#132939",
      true,
    ],
    [
      "privacy",
      "数据与个人信息保护",
      "DATA PRIVACY",
      "数字权利",
      "What does a trace reveal?",
      "Personal information and individual rights",
      "#e5e2d7",
      false,
    ],
    [
      "platform",
      "数字平台治理",
      "PLATFORM GOVERNANCE",
      "数字经济",
      "Who sets the rules online?",
      "Platform duties and user remedies",
      "#d8dfcd",
      false,
    ],
    [
      "competition",
      "竞争法与反垄断",
      "COMPETITION LAW",
      "市场竞争",
      "Where does market power begin?",
      "Market power and merger review",
      "#24202e",
      true,
    ],
    [
      "company",
      "公司治理",
      "CORPORATE GOVERNANCE",
      "商业组织",
      "Who holds the company to account?",
      "Boards, control and disclosure",
      "#ddd8ce",
      false,
    ],
    [
      "civil",
      "民商法前沿",
      "CIVIL & COMMERCIAL LAW",
      "民商事关系",
      "What makes a promise binding?",
      "Contracts and civil remedies",
      "#e4ddcf",
      false,
    ],
    [
      "crime",
      "网络犯罪",
      "CYBERCRIME",
      "刑事法律",
      "What remains of a digital trace?",
      "Digital evidence and investigation",
      "#181e27",
      true,
    ],
    [
      "labor",
      "劳动与社会保障",
      "LABOUR & SOCIAL SECURITY",
      "劳动关系",
      "How is work protected?",
      "Work, rights and social protection",
      "#e0dfd4",
      false,
    ],
    [
      "finance",
      "金融科技监管",
      "FINTECH REGULATION",
      "金融科技",
      "How does value move?",
      "Digital finance and market access",
      "#182e31",
      true,
    ],
    [
      "climate",
      "环境与气候",
      "CLIMATE LAW",
      "环境保护",
      "How do climate goals take effect?",
      "Climate targets and implementation",
      "#d8e2d1",
      false,
    ],
    [
      "intl",
      "国际贸易与投资",
      "TRADE & INVESTMENT",
      "跨境经贸",
      "What crosses a border?",
      "Trade, investment and agreements",
      "#20263c",
      true,
    ],
  ].map(([id, zh, en, area, question, caption, paper, light]) => ({
    id,
    zh,
    en,
    area,
    question,
    caption,
    paper,
    light,
  }));

  const $ = (s) => document.querySelector(s);
  const panel = $("#panel"),
    gallery = $("#gallery"),
    stage = $("#stage");
  const count = fields.length,
    cycle = (x) => ((x % count) + count) % count;
  const number = (i) => String(i + 1).padStart(2, "0");
  const indexOf = (id) => fields.findIndex((f) => f.id === id);
  const read = (key) => {
    try {
      return localStorage.getItem("lexatlas.gallery." + key);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem("lexatlas.gallery." + key, value);
    } catch {}
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const icons = {
    moon: '<path d="M20.5 13.5A8.9 8.9 0 0 1 10.5 3a9 9 0 1 0 10 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    muted: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
    sound:
      '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6m2-9a9 9 0 0 1 0 12"/>',
    close: '<path d="m5 5 14 14m0-14L5 19"/>',
  };
  const icon = (key) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[key] + "</svg>";
  const imageSrc = (id) =>
    window.lexCoverImages?.[id] || "covers/" + id + ".webp";
  const detail = $("#detail"),
    menuTabs = $("#menu-tabs"),
    fieldTabs = $("#field-tabs");
  let openMenu = "";
  const initial = Math.max(0, indexOf(location.hash.split("/")[1]));
  let current = initial,
    position = initial,
    target = initial,
    animation = 0,
    drag = null,
    suppressClickUntil = 0;
  let cardH = 1,
    gap = 1,
    textWidths = [],
    centers = [],
    loopWidth = 0;
  let selected = fields.find((f) => f.id === read("selected"))?.id || "";
  let dark = read("theme") === "dark",
    soundOn = false,
    audio = null,
    toastTimer;
  const faces = [],
    labels = [],
    ticks = [];
  fields.forEach((f, i) => {
    const face = document.createElement("a");
    face.href = "#detail/" + f.id;
    face.className = "face";
    face.dataset.field = f.id;
    face.style.setProperty("--paper", f.paper);
    face.style.setProperty("--face-ink", f.light ? "#f1f2ec" : "#192019");
    face.setAttribute("aria-label", "进入" + f.zh);
    face.innerHTML =
      '<img draggable="false" alt=""><span class="imprint">LexAtlas</span><span class="catalogue">FIELD STUDIES / ' +
      number(i) +
      '</span><span class="cover-title"></span><span class="cursor-tag"></span>';
    face.querySelector("img").src = imageSrc(f.id);
    face.querySelector(".cover-title").textContent = f.question;
    face.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (performance.now() > suppressClickUntil && i === current)
        enterField(i);
    });
    face.querySelector(".cursor-tag").textContent = "OPEN FIELD";
    const option = document.createElement("button");
    option.textContent = f.zh;
    option.title = f.zh;
    option.setAttribute("aria-label", f.zh);
    option.dataset.index = i;
    option.onclick = () => jump(i);
    fieldTabs.append(option);
    face.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || i !== current || drag) return;
      const r = face.getBoundingClientRect();
      face.style.setProperty(
        "--cx",
        Math.max(0, Math.min(r.width - 116, e.clientX - r.left)) + "px",
      );
      face.style.setProperty(
        "--cy",
        Math.max(22, Math.min(r.height - 22, e.clientY - r.top)) + "px",
      );
    });
    $("#drum").append(face);
    faces.push(face);

    const label = document.createElement("button");
    label.className = "ribbon-label";
    label.tabIndex = -1;
    label.textContent = f.en;
    label.addEventListener("click", () => {
      if (performance.now() > suppressClickUntil) {
        if (i === current) enterField(i);
        else jump(i);
      }
    });
    $("#ribbon").append(label);
    labels.push(label);

    const tick = document.createElement("button");
    tick.setAttribute("aria-label", f.zh);
    tick.title = f.zh + " / " + f.en;
    tick.addEventListener("click", () => jump(i));
    $("#rail").append(tick);
    ticks.push(tick);
  });

  function draw() {
    const base = Math.floor(position),
      part = position - base,
      j = cycle(base);
    const nextWidth = (textWidths[j] + textWidths[cycle(j + 1)]) / 2 + gap;
    const scroll = centers[j] + part * nextWidth;
    for (let i = 0; i < count; i++) {
      let d = i - position;
      d -= Math.round(d / count) * count;
      const near = Math.abs(d),
        face = faces[i];
      face.hidden = near > 1.8;
      if (!face.hidden) {
        const angle = d * 1.17,
          radius = cardH * 0.94;
        const y = Math.sin(angle) * radius,
          z = (Math.cos(angle) - 1) * radius;
        face.style.transform =
          "translate(-50%,-50%) translate3d(0," +
          y.toFixed(2) +
          "px," +
          z.toFixed(2) +
          "px) rotateX(" +
          ((-angle * 180) / Math.PI).toFixed(3) +
          "deg)";
        face.style.opacity = String(
          Math.max(
            0,
            1 -
              Math.pow(Math.min(1, near), 2.3) * 0.968 -
              Math.max(0, near - 1) * 0.08,
          ),
        );
        face.style.filter =
          near < 0.008
            ? "none"
            : "blur(" + Math.min(6, near * near * 4.6).toFixed(2) + "px)";
        face.style.zIndex = String(Math.round((2 - near) * 100));
      }
      const active = i === current;
      if (!active && document.activeElement === face)
        faces[current].focus({ preventScroll: true });
      face.classList.toggle("current", active);
      face.tabIndex = active ? 0 : -1;
      face.setAttribute("aria-hidden", String(!active));
      face.style.pointerEvents = active ? "auto" : "none";
      let x = centers[i] - scroll;
      x -= Math.round(x / loopWidth) * loopWidth;
      const label = labels[i];
      label.style.visibility =
        Math.abs(x) > innerWidth / 2 + textWidths[i] / 2 ? "hidden" : "visible";
      label.style.transform =
        "translate(-50%,-50%) translateX(" + x.toFixed(2) + "px)";
      label.style.opacity = String(0.16 + 0.52 * Math.max(0, 1 - near));
    }
  }
  function mark(track, button) {
    for (const option of track.querySelectorAll("button"))
      option.setAttribute("aria-current", String(option === button));
    track.style.setProperty("--dot-x", button.offsetLeft + 1 + "px");
    if (!track.classList.contains("ready"))
      requestAnimationFrame(() => track.classList.add("ready"));
  }
  function syncFieldFilter(animate) {
    const active = fieldTabs.querySelector('[data-index="' + current + '"]');
    mark(fieldTabs, active);
    const strip = fieldTabs.parentElement,
      left = active.offsetLeft,
      right = left + active.offsetWidth;
    const scroll = strip.scrollLeft;
    if (left < scroll + 3 || right > scroll + strip.clientWidth - 3) {
      strip.scrollTo({
        left: left - (strip.clientWidth - active.offsetWidth) / 2,
        behavior: animate && !reduced.matches ? "smooth" : "instant",
      });
    }
  }
  function syncMenu() {
    const active = menuTabs.querySelector(
      '[data-open="' + (openMenu || "index") + '"]',
    );
    mark(menuTabs, active);
    for (const button of menuTabs.querySelectorAll("button"))
      button.setAttribute(
        "aria-expanded",
        String(button.dataset.open === openMenu),
      );
  }
  function metadata(i) {
    current = i;
    const f = fields[i];
    syncFieldFilter(true);
    $("#heading").textContent = f.zh + " · " + f.en;
    $("#caption").textContent = f.caption;
    $("#folio").textContent =
      "GLOBAL LEGAL ATLAS · " + number(i) + " / " + count;
    ticks.forEach((t, k) => t.setAttribute("aria-current", String(i === k)));
  }
  function measure() {
    if (gallery.hidden) return;
    syncMenu();
    syncFieldFilter(false);
    cardH =
      faces[current].offsetHeight ||
      parseFloat(getComputedStyle(faces[current]).height);
    const scale = parseFloat(getComputedStyle(gallery).width),
      mobile = scale <= 650;
    const font = Math.min(scale * (mobile ? 0.12 : 0.07), innerHeight * 0.1325),
      maxWidth = scale * (mobile ? 0.82 : 0.67);
    const measureText = document.createElement("canvas").getContext("2d");
    gap = scale * (mobile ? 0.075 : 0.055);
    let cursor = 0;
    for (let i = 0; i < count; i++) {
      measureText.font = font + "px " + getComputedStyle(labels[i]).fontFamily;
      const rough =
        measureText.measureText(fields[i].en).width -
        0.022 * font * (fields[i].en.length - 1);
      labels[i].style.fontSize =
        Math.min(font, (font * maxWidth) / rough) + "px";
      textWidths[i] = labels[i].offsetWidth;
      centers[i] = cursor + textWidths[i] / 2;
      cursor += textWidths[i] + gap;
    }
    loopWidth = cursor;
    draw();
  }
  function settle(updateUrl = true) {
    current = cycle(Math.round(target));
    position = current;
    target = current;
    metadata(current);
    draw();
    if (updateUrl && location.hash !== "#field/" + fields[current].id)
      history.replaceState(null, "", "#field/" + fields[current].id);
    document.title = fields[current].zh + " · LexAtlas";
  }
  function turn(to, updateUrl = true) {
    cancelAnimationFrame(animation);
    animation = 0;
    const from = position;
    target = to;
    const distance = to - from,
      duration = reduced.matches
        ? 0
        : Math.min(820, 520 + Math.abs(distance) * 55),
      start = performance.now();
    if (Math.abs(distance) > 0.1) tickSound();
    if (!duration || Math.abs(distance) < 0.001) {
      settle(updateUrl);
      return;
    }
    function frame(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      position = from + distance * (1 - Math.pow(1 - t, 3));
      const showing = cycle(Math.round(position));
      if (showing !== current) metadata(showing);
      draw();
      if (t < 1) animation = requestAnimationFrame(frame);
      else {
        animation = 0;
        settle(updateUrl);
      }
    }
    animation = requestAnimationFrame(frame);
  }
  function step(d) {
    turn(Math.round(target) + d);
  }
  function jump(i) {
    let d = i - cycle(Math.round(target));
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
    turn(Math.round(target) + d);
  }
  let wheelTime = 0,
    wheelSum = 0,
    wheelDirection = 0,
    wheelStepped = false,
    wheelStepTime = 0;
  gallery.addEventListener(
    "wheel",
    (e) => {
      if (
        panel.open ||
        e.ctrlKey ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ||
        !e.deltaY
      )
        return;
      e.preventDefault();
      const now = performance.now(),
        dir = Math.sign(e.deltaY);
      if (now - wheelTime > 145 || dir !== wheelDirection) {
        wheelSum = 0;
        wheelStepped = false;
      }
      wheelTime = now;
      wheelDirection = dir;
      const dy =
        Math.abs(e.deltaY) *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      wheelSum += dy;
      if (
        wheelSum >= 18 &&
        (!wheelStepped || (now - wheelStepTime > 720 && dy > 22))
      ) {
        step(dir);
        wheelSum = 0;
        wheelStepped = true;
        wheelStepTime = now;
      }
    },
    { passive: false },
  );
  stage.addEventListener("pointerdown", (e) => {
    if (
      e.button !== 0 ||
      !e.isPrimary ||
      e.target.closest(".rail,.ribbon-label")
    )
      return;
    drag = {
      id: e.pointerId,
      y: e.clientY,
      x: e.clientX,
      start: position,
      origin: Math.round(position),
      moved: false,
    };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dy = e.clientY - drag.y;
    if (
      !drag.moved &&
      (Math.abs(dy) < 7 || Math.abs(dy) < Math.abs(e.clientX - drag.x))
    )
      return;
    if (!drag.moved) {
      cancelAnimationFrame(animation);
      drag.start = position;
      drag.origin = Math.round(position);
      stage.setPointerCapture(e.pointerId);
      drag.moved = true;
    }
    const travel = -dy / Math.max(140, cardH * 0.8);
    position = drag.start + Math.max(-1.1, Math.min(1.1, travel));
    const showing = cycle(Math.round(position));
    if (showing !== current) metadata(showing);
    draw();
  });
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const g = drag;
    drag = null;
    if (!g.moved) return;
    suppressClickUntil = performance.now() + 260;
    const dy = g.y - e.clientY;
    const change =
      e.type === "pointercancel" || Math.abs(dy) < Math.min(45, cardH * 0.12)
        ? 0
        : Math.sign(dy);
    turn(g.origin + change);
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  document.addEventListener("keydown", (e) => {
    if (
      gallery.hidden ||
      panel.open ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey ||
      e.shiftKey
    )
      return;
    if (
      [
        "ArrowDown",
        "PageDown",
        "ArrowRight",
        "ArrowUp",
        "PageUp",
        "ArrowLeft",
        "Home",
        "End",
      ].includes(e.key)
    ) {
      e.preventDefault();
      if (e.repeat && animation) return;
      if (e.key === "Home") jump(0);
      else if (e.key === "End") jump(count - 1);
      else
        step(["ArrowDown", "PageDown", "ArrowRight"].includes(e.key) ? 1 : -1);
    }
  });
  function enterField(i) {
    const id = fields[i].id;
    cancelAnimationFrame(animation);
    animation = 0;
    drag = null;
    history.replaceState(null, "", "#field/" + id);
    history.pushState({ galleryReturn: id }, "", "#detail/" + id);
    route();
  }
  function route() {
    const [page, id] = location.hash.slice(1).split("/");
    const i = indexOf(id);
    const showDetail = page === "detail" && i >= 0;
    const restoring = gallery.hidden;
    if (panel.open) closePanel();
    if (showDetail) {
      cancelAnimationFrame(animation);
      animation = 0;
      drag = null;
      selected = id;
      write("selected", id);
      detail.hidden = false;
      gallery.hidden = true;
      $("#detail-title").textContent = fields[i].zh;
      $("#detail-en").textContent = fields[i].en;
      $("#return-field").href = "#field/" + id;
      window.LexNews.open(fields[i]);
      document.title = fields[i].zh + " · LexAtlas";
      $("#detail-title").focus({ preventScroll: true });
      return;
    }
    window.LexNews.close();
    detail.hidden = true;
    gallery.hidden = false;
    if (restoring) {
      target = i >= 0 ? i : 0;
      settle(false);
      measure();
      faces[current].focus({ preventScroll: true });
    } else if (i >= 0 && i !== current) jump(i);
  }
  window.addEventListener("hashchange", route);
  $("#return-field").addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (history.state?.galleryReturn === location.hash.split("/")[1])
      history.back();
    else location.replace(e.currentTarget.href);
  });
  function toast(text) {
    clearTimeout(toastTimer);
    $("#selection-toast").textContent = text;
    toastTimer = setTimeout(
      () => ($("#selection-toast").textContent = ""),
      1650,
    );
  }
  function closePanel(restoreFocus = false) {
    const trigger = menuTabs.querySelector('[data-open="' + openMenu + '"]');
    panel.close();
    openMenu = "";
    syncMenu();
    if (restoreFocus) trigger?.focus({ preventScroll: true });
  }
  function openPanel(name) {
    if (panel.open && openMenu === name) {
      closePanel(true);
      return;
    }
    openMenu = name;
    syncMenu();
    const title = {
      index: "选择领域",
      about: "关于 LexAtlas",
      selected: "已选领域",
    }[name];
    const area = $("#panel-content");
    area.innerHTML =
      '<div class="panel-head"><h2 id="panel-title">' +
      title +
      '</h2><button class="panel-close" aria-label="关闭">' +
      icon("close") +
      '</button></div><div class="panel-body"></div>';
    const body = area.querySelector(".panel-body");
    if (name === "index") {
      const list = document.createElement("div");
      list.className = "index-list";
      body.append(list);
      fields.forEach((f, i) => {
        const b = document.createElement("button");
        b.setAttribute("aria-current", String(current === i));
        b.innerHTML = "<span>" + f.zh + "</span><small>" + f.en + "</small>";
        b.onclick = () => {
          closePanel();
          jump(i);
          fieldTabs
            .querySelector('[data-index="' + i + '"]')
            .focus({ preventScroll: true });
        };
        list.append(b);
      });
    } else if (name === "about") {
      body.innerHTML =
        "<p>LexAtlas 全球法律图鉴收录 12 个法律研究领域。滚动鼠标、上下滑动，或使用方向键翻看封面。点击封面即可进入对应领域。</p>";
    } else {
      const f = fields.find((f) => f.id === selected);
      body.innerHTML = f
        ? "<p>" + f.zh + "<br><small>" + f.en + "</small></p>"
        : "<p>打开领域后，可以从这里再次进入。</p>";
      const b = document.createElement("button");
      b.className = "panel-jump";
      b.textContent = f ? "进入该领域" : "浏览领域";
      b.onclick = () => {
        closePanel(true);
        if (f) enterField(indexOf(f.id));
      };
      body.append(b);
    }
    area.querySelector(".panel-close").onclick = () => closePanel(true);
    if (!panel.open) panel.show();
  }
  menuTabs
    .querySelectorAll("[data-open]")
    .forEach((b) => (b.onclick = () => openPanel(b.dataset.open)));
  document.addEventListener("pointerdown", (e) => {
    if (panel.open && !panel.contains(e.target) && !menuTabs.contains(e.target))
      closePanel();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.open) {
      e.preventDefault();
      closePanel(true);
    }
  });
  $("#scroll-next").onclick = () => step(1);
  function theme() {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $("#theme").innerHTML = icon(dark ? "sun" : "moon");
    $("#theme").setAttribute(
      "aria-label",
      dark ? "切换浅色模式" : "切换深色模式",
    );
    $("#theme").setAttribute("aria-pressed", String(dark));
    document.querySelector('meta[name="theme-color"]').content = dark
      ? "#181918"
      : "#f0f0ee";
  }
  $("#theme").onclick = () => {
    dark = !dark;
    write("theme", dark ? "dark" : "light");
    theme();
  };
  function tickSound() {
    if (!soundOn || !audio || audio.state !== "running") return;
    const osc = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    osc.type = "sine";
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.039);
    g.gain.setValueAtTime(0.042, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.044);
    osc.connect(g);
    g.connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.05);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }
  function soundState() {
    $("#sound").innerHTML = icon(soundOn ? "sound" : "muted");
    $("#sound").setAttribute("aria-pressed", String(soundOn));
    $("#sound").setAttribute(
      "aria-label",
      soundOn ? "关闭翻页音效" : "打开翻页音效",
    );
  }
  $("#sound").onclick = async () => {
    try {
      if (!soundOn) {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        await audio.resume();
      }
      soundOn = !soundOn;
      soundState();
      tickSound();
    } catch {
      toast("此浏览器暂时无法播放音效");
    }
  };
  theme();
  soundState();
  metadata(initial);
  measure();
  settle(false);
  route();
  const resize = new ResizeObserver(measure);
  resize.observe(gallery);
})();
