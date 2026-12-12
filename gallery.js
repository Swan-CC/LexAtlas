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

  const fields = window.lexPractices;

  const $ = (s) => document.querySelector(s);
  const panel = $("#panel"),
    gallery = $("#gallery"),
    stage = $("#stage");
  const count = fields.length,
    cycle = (x) => ((x % count) + count) % count;
  const number = (i) => String(i + 1).padStart(2, "0");
  const legacy = { crime: "compliance", platform: "ai", civil: "disputes" };
  const indexOf = (id) => fields.findIndex((f) => f.id === (legacy[id] || id));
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
  // Prepare only labels that actually receive a pointer or keyboard focus.
  const rollingLabels = ".dot-track button, .practice-links a, .index-list button, .panel-jump, .mast .brand, #jur-shortcuts button";
  function prepareLabel(event) {
    if (reduced.matches || (event.pointerType && event.pointerType !== "mouse")) return;
    const control = event.target.closest(rollingLabels);
    if (!control || control.contains(event.relatedTarget) || control.querySelector(".label-window")) return;
    const nodes = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
    const words = [];
    while (nodes.nextNode()) {
      if (nodes.currentNode.textContent.trim()) words.push(nodes.currentNode);
    }
    if (!words.length) return;
    if (!control.hasAttribute("aria-label"))
      control.setAttribute("aria-label", control.textContent.trim());
    for (const node of words) {
      const frame = document.createElement("span");
      frame.className = "label-window";
      frame.setAttribute("aria-hidden", "true");
      Array.from(node.textContent.trim()).forEach((letter, index) => {
        const glyph = document.createElement("span");
        glyph.className = "label-glyph";
        glyph.textContent = letter;
        glyph.style.setProperty("--letter-delay", Math.min(index, 12) * 22 + "ms");
        frame.append(glyph);
      });
      node.replaceWith(frame);
    }
  }
  document.addEventListener("pointerover", prepareLabel);
  document.addEventListener("focusin", prepareLabel);
  const icons = {
    moon: '<path d="M20.5 13.5A8.9 8.9 0 0 1 10.5 3a9 9 0 1 0 10 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    close: '<path d="m5 5 14 14m0-14L5 19"/>',
  };
  const icon = (key) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[key] + "</svg>";
  const imageSrc = (id) =>
    window.lexCoverImages?.[id] || "covers/" + id + ".webp?v=blue-print-1";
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
    toastTimer;
  const practiceLinks = $("#detail-fields");
  const practicePicker = $("#practice-picker");
  practicePicker.onchange = () => {
    location.replace("#detail/" + practicePicker.value);
  };
  const touchLayout = matchMedia("(pointer: coarse)");
  let tiltedFace, tiltFrame = 0, lastTiltTime = 0;
  // TiltedCard spring: stiffness 100, damping 30, mass 2.
  const tiltAxis = () => ({ value: 0, velocity: 0, target: 0 });
  const pitch = tiltAxis(), yaw = tiltAxis(), lift = tiltAxis();
  function clearTilt() {
    cancelAnimationFrame(tiltFrame);
    tiltFrame = lastTiltTime = 0;
    if (tiltedFace) tiltedFace.firstElementChild.style.removeProperty("transform");
    tiltedFace = null;
    for (const axis of [pitch, yaw, lift])
      axis.value = axis.velocity = axis.target = 0;
  }
  function animateTilt(now) {
    const dt = Math.max(0, Math.min((now - lastTiltTime) / 1000, 1 / 30));
    lastTiltTime = now;
    let moving = false;
    for (const axis of [pitch, yaw, lift]) {
      for (let i = 0; i < 4; i++) {
        axis.velocity += (50 * (axis.target - axis.value) - 15 * axis.velocity) * dt / 4;
        axis.value += axis.velocity * dt / 4;
      }
      if (Math.abs(axis.target - axis.value) + Math.abs(axis.velocity) > 0.001)
        moving = true;
      else {
        axis.value = axis.target;
        axis.velocity = 0;
      }
    }
    tiltedFace.firstElementChild.style.transform =
      `perspective(max(800px, 170cqw)) rotateX(${pitch.value}deg) rotateY(${yaw.value}deg) scale(${1 + 0.05 * lift.value})`;
    tiltFrame = moving ? requestAnimationFrame(animateTilt) : 0;
    if (!moving && !lift.target) clearTilt();
  }
  function wakeTilt() {
    if (tiltFrame) return;
    lastTiltTime = performance.now();
    tiltFrame = requestAnimationFrame(animateTilt);
  }
  function releaseTilt() {
    if (!tiltedFace) return;
    pitch.target = yaw.target = lift.target = 0;
    wakeTilt();
  }
  reduced.addEventListener("change", clearTilt);
  window.addEventListener("blur", clearTilt);
  const faces = [],
    labels = [],
    ticks = [];
  fields.forEach((f, i) => {
    const face = document.createElement("a");
    face.href = "#detail/" + f.id;
    face.className = "face";
    face.dataset.field = f.id;
    face.style.setProperty("--paper", "#eae4d9");
    face.style.setProperty("--face-ink", "#123d80");
    face.setAttribute("aria-label", "进入" + f.zh);
    face.innerHTML = `<span class="cover-surface"><img draggable="false" alt="">
      <span class="cover-meta"><span class="volume"></span><span class="practice-tag"></span></span>
      <span class="cover-question" lang="en"></span>
      <span class="cover-bottom"><span class="cover-titles"><span class="cover-zh"></span><span class="cover-en" lang="en"></span></span>
      <span class="explore"><span class="record-count"></span> 探索 <span aria-hidden="true">→</span></span></span></span>`;
    face.querySelector("img").src = imageSrc(f.cover);
    face.querySelector(".volume").textContent =
      "VOL. " + number(i) + " / " + count;
    face.querySelector(".practice-tag").textContent = f.area;
    face.querySelector(".cover-question").textContent = "“" + f.question + "”";
    face.querySelector(".cover-zh").textContent = f.zh;
    face.querySelector(".cover-en").textContent = f.en;
    face.querySelector(".record-count").textContent = f.records.length + " 篇";
    function followMouse(event) {
      if (reduced.matches || touchLayout.matches || event.pointerType !== "mouse" ||
          event.buttons || drag?.moved || i !== current) return;
      if (tiltedFace && tiltedFace !== face) clearTilt();
      tiltedFace = face;
      const rect = face.getBoundingClientRect();
      pitch.target = (0.5 - (event.clientY - rect.top) / rect.height) * 16;
      yaw.target = ((event.clientX - rect.left) / rect.width - 0.5) * 16;
      lift.target = 1;
      wakeTilt();
    }
    face.addEventListener("pointerenter", followMouse);
    face.addEventListener("pointermove", followMouse);
    face.addEventListener("pointerleave", releaseTilt);
    face.addEventListener("pointerdown", clearTilt);
    face.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (performance.now() > suppressClickUntil && i === current)
        enterField(i);
    });
    const option = document.createElement("button");
    option.textContent = f.zh;
    option.title = f.zh;
    option.setAttribute("aria-label", f.zh);
    option.dataset.index = i;
    option.onclick = () => jump(i);
    fieldTabs.append(option);
    const link = document.createElement("a");
    link.href = "#detail/" + f.id;
    link.textContent = f.zh;
    link.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      if (link.hash !== location.hash) location.replace(link.href);
    };
    practiceLinks.append(link);
    practicePicker.add(new Option(f.zh, f.id));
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
    if (tiltedFace && (tiltedFace !== faces[current] || position !== target))
      clearTilt();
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
    $("#folio").textContent = "全球法律图鉴 · 每周一更新 · " + number(i) + " / " + count;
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
  let entryVeil = null;
  function clearEntryVeil() {
    if (!entryVeil) return;
    for (const effect of entryVeil.getAnimations()) effect.cancel();
    entryVeil.remove();
    entryVeil = null;
  }
  function enterField(i) {
    if (entryVeil) return;
    const id = fields[i].id;
    cancelAnimationFrame(animation);
    animation = 0;
    drag = null;
    history.replaceState(null, "", "#field/" + id);
    const destination = "#detail/" + id;
    history.pushState(null, "", destination);
    transitionToRoute(destination);
  }
  async function transitionToRoute(destination) {
    if (reduced.matches || !Element.prototype.animate) {
      route();
      return;
    }
    if (panel.open) closePanel();
    const veil = document.createElement("div");
    veil.className = "entry-veil";
    veil.setAttribute("aria-hidden", "true");
    entryVeil = veil;
    document.body.append(veil);
    try {
      await veil.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 205, easing: "ease-in", fill: "forwards",
      }).finished;
      if (location.hash !== destination) return;
      route();
      await veil.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 360, easing: "ease-out", fill: "forwards",
      }).finished;
    } catch (error) {
      if (error.name !== "AbortError") throw error;
    } finally {
      if (entryVeil === veil) clearEntryVeil();
    }
  }
  function route() {
    const [page, id] = location.hash.slice(1).split("/");
    const i = indexOf(id);
    const showDetail = page === "detail" && i >= 0;
    const restoring = gallery.hidden;
    document.documentElement.classList.toggle("reading-view", showDetail);
    if (panel.open) closePanel();
    if (showDetail) {
      clearTilt();
      cancelAnimationFrame(animation);
      animation = 0;
      drag = null;
      const canonicalId = fields[i].id;
      if (id !== canonicalId)
        history.replaceState(history.state, "", "#detail/" + canonicalId);
      selected = canonicalId;
      write("selected", canonicalId);
      practicePicker.value = canonicalId;
      Array.from(practiceLinks.children).forEach((link, index) => {
        if (index === i) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
      detail.hidden = false;
      gallery.hidden = true;
      $("#detail-zh").textContent = fields[i].zh;
      $("#detail-en").textContent = fields[i].en;
      document.querySelectorAll("[data-home]").forEach((link) => {
        link.href = "#field/" + canonicalId;
      });
      window.LexNews.open(fields[i]);
      document.title = fields[i].zh + " · LexAtlas";
      $("#detail-title").focus({ preventScroll: true });
      return;
    }
    window.LexNews.close();
    detail.hidden = true;
    gallery.hidden = false;
    if (restoring) {
      window.scrollTo({ top: 0, behavior: "instant" });
      target = i >= 0 ? i : 0;
      settle(false);
      measure();
      faces[current].focus({ preventScroll: true });
    } else if (i >= 0 && i !== current) jump(i);
  }
  window.addEventListener("hashchange", () => {
    clearEntryVeil();
    const [page, id] = location.hash.slice(1).split("/");
    const nextIsDetail = page === "detail" && indexOf(id) >= 0;
    if (nextIsDetail !== gallery.hidden) transitionToRoute(location.hash);
    else route();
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
        "<p>LexAtlas 全球法律图鉴涵盖 12 个法律领域，每周一更新。滚动鼠标、上下滑动，或使用方向键翻看封面。点击封面即可进入对应领域。</p>" +
        "<p>专题按北京时间的收录周次筛选，周一至周日为一周。每条资讯标注原文发布日期。</p>";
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
  theme();
  window.addEventListener("lexatlas-edition", () => {
    faces.forEach((face, index) => {
      face.querySelector(".record-count").textContent = fields[index].records.length + " 篇";
    });
  });
  metadata(initial);
  measure();
  settle(false);
  route();
  const resize = new ResizeObserver(measure);
  resize.observe(gallery);
})();
