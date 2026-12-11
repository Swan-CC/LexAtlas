/* Orthographic projection of the solid map. Baked horizontal faces keep the
   detailed coastlines crisp without a GPU or a network dependency. */
const relief = (() => {
  const W = 1080,
    H = 496,
    ox = 40,
    oy = 26,
    res = 1.75;
  const reliefHeight = 14;
  const initial = { yaw: -0.25, tilt: 0.77, scale: 1, x: 0, y: 0 };
  let camera = { ...initial },
    surface = null,
    scene = null,
    frame = 0;
  let grip = null,
    lastDrag = 0,
    observer = null;
  const limit = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const paths = geo.countries.map((c) => ({
    ...c,
    outline: new Path2D(c.path),
  }));
  const shell = new Path2D();
  shell.roundRect(0, 0, W, H, 15);

  function texture() {
    const canvas = document.createElement("canvas");
    canvas.width = W * res;
    canvas.height = H * res;
    const ctx = canvas.getContext("2d");
    ctx.scale(res, res);
    return { canvas, ctx };
  }
  function faceColor(ctx, start, end) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, start);
    g.addColorStop(1, end);
    return g;
  }
  function materials(keys, chosen) {
    const board = texture(),
      land = texture(),
      edge = texture(),
      activeEdge = texture();
    const b = board.ctx,
      l = land.ctx;
    b.fillStyle = faceColor(b, "#48504e", "#28302d");
    b.fill(shell);
    b.strokeStyle = "#818580";
    b.lineWidth = 1.8;
    b.stroke(shell);
    b.save();
    b.clip(shell);
    b.translate(ox, oy);
    b.strokeStyle = "rgba(211,221,215,.22)";
    b.lineWidth = 0.65;
    b.stroke(new Path2D(geo.grid));
    b.restore();
    b.font = "8px monospace";
    b.fillStyle = "#d2d4cb";
    for (let i = 0; i <= 30; i++) {
      const x = 34 + (i * (W - 68)) / 30;
      b.fillRect(x, 9, 1, i % 5 === 0 ? 7 : 3);
      b.fillRect(x, H - 15, 1, i % 5 === 0 ? 6 : 3);
    }
    b.textAlign = "center";
    ["150° W", "90° W", "30° W", "30° E", "90° E", "150° E"].forEach((txt, i) =>
      b.fillText(txt, 118 + i * 169, H - 19),
    );
    for (const x of [13, W - 13])
      for (const y of [13, H - 13]) {
        b.fillStyle = "#171c1a";
        b.beginPath();
        b.arc(x, y, 3.2, 0, Math.PI * 2);
        b.fill();
        b.strokeStyle = "#8e928c";
        b.lineWidth = 0.9;
        b.stroke();
        b.beginPath();
        b.moveTo(x - 1.6, y + 1.3);
        b.lineTo(x + 1.6, y - 1.3);
        b.stroke();
      }
    for (const ctx of [l, edge.ctx, activeEdge.ctx]) ctx.translate(ox, oy);
    const stone = faceColor(l, "#f5f4ec", "#c5c8c1");
    const lit = faceColor(l, "#ffc179", "#ff8c48"),
      chosenFace = faceColor(l, "#ffe1a6", "#ffbb65");
    const keysById = new Map();
    const union = new Path2D(),
      glowing = new Path2D();
    for (const c of paths) {
      const key = keys.includes(c.id)
        ? c.id
        : keys.includes("eu") && geo.euMembers.includes(c.id)
          ? "eu"
          : "";
      keysById.set(c.id, key);
      l.fillStyle = key ? (chosen.includes(key) ? chosenFace : lit) : stone;
      l.fill(c.outline, "evenodd");
      l.strokeStyle = key ? "#9b6041" : "#91968e";
      l.lineWidth = 0.55;
      l.stroke(c.outline);
      union.addPath(c.outline);
      if (key) glowing.addPath(c.outline);
    }
    b.save();
    b.translate(ox, oy);
    // Fixed illumination follows the selected jurisdictions, including small islands.
    b.shadowColor = "rgba(255,164,71,.66)";
    b.shadowBlur = 7 * res;
    b.fillStyle = "#d59b62";
    b.fill(glowing);
    b.restore();
    edge.ctx.fillStyle = "#88908a";
    edge.ctx.fill(union);
    activeEdge.ctx.fillStyle = "#bd7443";
    activeEdge.ctx.fill(glowing);
    return {
      board: board.canvas,
      land: land.canvas,
      edge: edge.canvas,
      activeEdge: activeEdge.canvas,
      keysById,
    };
  }
  function layout() {
    const { width, height } = scene.rect;
    const cos = Math.cos(camera.yaw),
      sin = Math.sin(camera.yaw),
      ct = Math.cos(camera.tilt),
      st = Math.sin(camera.tilt);
    const fit = Math.min(
      (width * 0.91) / (W * 1.04),
      (height * 0.91) / (H * 0.76 + W * 0.17),
    );
    const s = fit * camera.scale,
      cx = width / 2 + camera.x,
      cy = height * 0.51 + camera.y;
    return {
      a: s * cos,
      b: s * sin * ct,
      c: -s * sin,
      d: s * cos * ct,
      up: s * st,
      cx,
      cy,
      fit,
    };
  }
  function point(v, x, y, z = 0) {
    return [
      v.cx + v.a * (x - W / 2) + v.c * (y - H / 2),
      v.cy + v.b * (x - W / 2) + v.d * (y - H / 2) - v.up * z,
    ];
  }
  function draw() {
    frame = 0;
    if (!scene) return;
    const { canvas, ctx, rect, dpr } = scene;
    if (!rect.width || !canvas.isConnected) return;
    const v = layout(),
      d = dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const layer = (z) => {
      const [x, y] = point(v, 0, 0, z);
      ctx.setTransform(v.a * d, v.b * d, v.c * d, v.d * d, x * d, y * d);
    };
    layer(-24);
    ctx.save();
    ctx.shadowColor = "rgba(18,22,19,.36)";
    ctx.shadowBlur = 19 * d * v.fit;
    ctx.shadowOffsetY = 10 * d * v.fit;
    ctx.fillStyle = "rgba(25,28,23,.32)";
    ctx.fill(shell);
    ctx.restore();
    for (let z = -24; z < 0; z += 1.2) {
      layer(z);
      ctx.fillStyle =
        z < -21
          ? "#161b19"
          : z < -17
            ? "#777f78"
            : z < -12
              ? "#9ba099"
              : z < -9
                ? "#575e58"
                : "#424943";
      ctx.fill(shell);
    }
    layer(0);
    ctx.drawImage(surface.board, 0, 0, W, H);
    // The coastlines grow from the plate to the cap at one fixed height.
    // All countries share their base and rotate around the same origin.
    for (let z = 0; z < reliefHeight; z += 1.5) {
      layer(z);
      ctx.drawImage(surface.edge, 0, 0, W, H);
      ctx.drawImage(surface.activeEdge, 0, 0, W, H);
    }
    layer(reliefHeight);
    ctx.drawImage(surface.land, 0, 0, W, H);
    positionMarkers(v);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const offsets = {
    us: [-23, 19],
    cn: [-20, 21],
    jp: [19, -19],
    gb: [-26, -22],
    eu: [18, 19],
    de: [20, -19],
    fr: [-25, 17],
    kr: [-21, 17],
    sg: [18, 13],
    au: [16, 18],
    ca: [-17, -18],
  };
  function positionMarkers(v) {
    const factor = scene.rect.width < 560 ? 0.78 : 1;
    for (const el of scene.markers) {
      const j = el.dataset.jur,
        [x, y] = geo.points[j],
        p = point(v, x + ox, y + oy, reliefHeight);
      const [dx, dy] = offsets[j];
      el.style.left = p[0] + "px";
      el.style.top = p[1] + "px";
      el.style.setProperty("--dx", dx * factor + "px");
      el.style.setProperty("--dy", dy * factor + "px");
    }
  }
  function resize() {
    if (!scene) return;
    scene.rect = scene.stage.getBoundingClientRect();
    scene.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { canvas, rect, dpr } = scene;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    draw();
  }
  function hit(clientX, clientY) {
    const r = scene.stage.getBoundingClientRect(),
      v = layout(),
      cx = clientX - r.left - v.cx,
      cy = clientY - r.top - v.cy + v.up * reliefHeight;
    const det = v.a * v.d - v.b * v.c;
    const x = (cx * v.d - v.c * cy) / det + W / 2 - ox,
      y = (v.a * cy - cx * v.b) / det + H / 2 - oy;
    const ctx = scene.hit;
    for (const c of paths) {
      const k = surface.keysById.get(c.id);
      if (k && ctx.isPointInPath(c.outline, x, y, "evenodd")) return k;
    }
    return "";
  }
  function pointerDown(e) {
    if (e.button !== 0 || grip) return;
    grip = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      original: { ...camera },
      moved: false,
      pan: e.shiftKey,
      marker: e.target.closest("[data-jur]")?.dataset.jur,
    };
    scene.stage.setPointerCapture(e.pointerId);
  }
  function pointerMove(e) {
    if (!grip || e.pointerId !== grip.id) return;
    const dx = e.clientX - grip.x,
      dy = e.clientY - grip.y;
    if (!grip.moved && Math.hypot(dx, dy) < 4) return;
    grip.moved = true;
    scene.stage.classList.add("dragging");
    if (grip.pan) {
      camera.x = limit(
        grip.original.x + dx,
        -scene.rect.width * 0.5,
        scene.rect.width * 0.5,
      );
      camera.y = limit(
        grip.original.y + dy,
        -scene.rect.height * 0.5,
        scene.rect.height * 0.5,
      );
    } else {
      camera.yaw = grip.original.yaw + dx * 0.006;
      camera.tilt = limit(grip.original.tilt + dy * 0.005, 0.15, 1.22);
    }
    schedule();
  }
  function release(e) {
    if (!grip || grip.id !== e.pointerId) return;
    const g = grip;
    grip = null;
    scene.stage.classList.remove("dragging");
    if (g.moved) {
      lastDrag = performance.now();
      return;
    }
    if (e.type === "pointerup") {
      const j = g.marker || hit(e.clientX, e.clientY);
      if (j) pickJur(j);
    }
  }
  function zoomBy(change) {
    camera.scale = limit(camera.scale + change, 0.65, 2.6);
    schedule();
    syncControls();
  }
  function syncControls() {
    if (!scene) return;
    const plus = document.querySelector('[data-act="zoomIn"]'),
      minus = document.querySelector('[data-act="zoomOut"]');
    if (plus) plus.disabled = camera.scale >= 2.6;
    if (minus) minus.disabled = camera.scale <= 0.65;
  }
  function reset() {
    camera = { ...initial };
    schedule();
    syncControls();
  }
  function mount() {
    const stage = document.getElementById("relief-view");
    observer?.disconnect();
    observer = null;
    grip = null;
    scene = null;
    if (!stage) return;
    const canvas = stage.querySelector("canvas"),
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const keys = covered(topic),
      chosen = page === "select" ? selected : [];
    const materialKey = keys.join(",") + "|" + chosen.join(",");
    if (surface?.id !== materialKey) {
      surface = materials(keys, chosen);
      surface.id = materialKey;
    }
    scene = {
      stage,
      ctx,
      canvas,
      hit: document.createElement("canvas").getContext("2d"),
      markers: stage.querySelectorAll(".marker"),
    };
    stage.onpointerdown = pointerDown;
    stage.onpointermove = pointerMove;
    stage.onpointerup = release;
    stage.onpointercancel = release;
    stage.onclick = (e) => {
      if (e.detail !== 0 || performance.now() - lastDrag < 150) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    stage.onkeydown = (e) => {
      if (e.target !== stage) return;
      const actions = {
        ArrowLeft: () => (camera.yaw -= 0.12),
        ArrowRight: () => (camera.yaw += 0.12),
        ArrowUp: () => (camera.tilt = limit(camera.tilt - 0.1, 0.15, 1.22)),
        ArrowDown: () => (camera.tilt = limit(camera.tilt + 0.1, 0.15, 1.22)),
        Home: reset,
        "+": () => zoomBy(0.2),
        "-": () => zoomBy(-0.2),
      };
      if (actions[e.key]) {
        e.preventDefault();
        actions[e.key]();
        schedule();
      }
    };
    resize();
    observer = new ResizeObserver(resize);
    observer.observe(stage);
    syncControls();
  }
  return { mount, reset, zoomBy };
})();
