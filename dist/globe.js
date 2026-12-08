/* Natural Earth geographic coordinates are rotated as a sphere. D3's
   orthographic projection clips geometry at the visible horizon. */
window.createNewsGlobe = function createNewsGlobe(
  canvas,
  { points, isEuMember, name, onPick },
) {
  const d3 = window.d3,
    features = window.globeFeatures;
  const ctx = canvas.getContext("2d");
  const projection = d3.geoOrthographic().precision(0.65).clipAngle(90);
  const path = d3.geoPath(projection, ctx);
  const grid = d3.geoGraticule().step([30, 20])();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const offsets = {
    gb: [-18, -22],
    eu: [19, 16],
    jp: [19, -14],
    kr: [-19, 15],
    cn: [-12, 17],
    fr: [-20, 19],
    de: [19, -15],
    sg: [18, 15],
    us: [12, -17],
    ca: [-17, -16],
    au: [12, 16],
  };
  let lon = 50,
    lat = 29,
    initial = [50, 29],
    width = 0,
    height = 0,
    radius = 0,
    cx = 0,
    cy = 0,
    dpr = 1,
    covered = [],
    selection = "",
    pins = [],
    drag = null,
    frame = 0,
    spin = 0,
    disposed = false;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const wrap = (x) => ((((x + 540) % 360) + 360) % 360) - 180;
  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  function draw() {
    frame = 0;
    if (disposed || !width) return;
    const dark = document.documentElement.dataset.theme === "dark";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    projection.rotate([-lon, -lat, 0]).translate([cx, cy]).scale(radius);
    ctx.save();
    ctx.translate(cx, cy + radius * 1.04);
    ctx.scale(1, 0.105);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.76);
    shadow.addColorStop(0, dark ? "#0008" : "#33392d38");
    shadow.addColorStop(0.65, dark ? "#0002" : "#41443210");
    shadow.addColorStop(1, "transparent");
    ctx.fillStyle = shadow;
    ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    ctx.restore();
    circle(cx, cy, radius);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = dark ? "#454b47" : "#dfe3da";
    ctx.fill();
    for (const f of features) {
      const iso = f.properties.id;
      const member = isEuMember(iso);
      const has = covered.includes(iso) || (member && covered.includes("eu"));
      const chosen = iso === selection || (member && selection === "eu");
      ctx.beginPath();
      path(f);
      ctx.fillStyle = chosen
        ? dark
          ? "#e9cb90"
          : "#927340"
        : has
          ? dark
            ? "#ac9b74"
            : "#d0bf97"
          : dark
            ? "#767a6d"
            : "#f5f3e9";
      ctx.fill();
      ctx.strokeStyle = dark ? "#343e3899" : "#888d7d99";
      ctx.lineWidth = Math.max(0.45, radius / 430);
      ctx.stroke();
    }
    ctx.beginPath();
    path(grid);
    ctx.strokeStyle = dark ? "#c7cebe26" : "#75827332";
    ctx.lineWidth = 0.65;
    ctx.stroke();
    const light = ctx.createRadialGradient(
      cx - radius * 0.4,
      cy - radius * 0.42,
      radius * 0.05,
      cx - radius * 0.26,
      cy - radius * 0.24,
      radius * 1.5,
    );
    light.addColorStop(0, "#fffff72e");
    light.addColorStop(0.46, "#f7f6e80c");
    light.addColorStop(0.74, "#1e2e2622");
    light.addColorStop(1, "#11231e8a");
    ctx.fillStyle = light;
    ctx.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius);
    ctx.restore();
    circle(cx, cy, radius - 0.3);
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = dark ? "#b4b9a744" : "#898e7f85";
    ctx.stroke();
    pins = [];
    const ordered = [...covered].sort(
      (a, b) => Number(a === selection) - Number(b === selection),
    );
    for (const key of ordered) {
      const ll = points[key];
      if (!ll || d3.geoDistance([lon, lat], ll) > 1.525) continue;
      const [x, y] = projection(ll),
        [dx, dy] = offsets[key] || [16, -18],
        label = name(key),
        chosen = selection === key;
      ctx.font =
        "500 " +
        (width < 350 ? 11 : 12) +
        'px -apple-system, "PingFang SC", sans-serif';
      const w = ctx.measureText(label).width + 12,
        h = 21;
      let tx = clamp(x + dx - (dx < 0 ? w : 0), 3, width - w - 3),
        ty = clamp(y + dy - h / 2, 3, height - h - 3);
      for (const p of pins) {
        if (
          tx < p.tx + p.w + 2 &&
          tx + w > p.tx - 2 &&
          ty < p.ty + h + 2 &&
          ty + h > p.ty - 2
        )
          ty = clamp(p.ty + h + 4, 3, height - h - 3);
      }
      ctx.strokeStyle = dark ? "#dfd6bb" : "#776b4f";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx + w / 2, ty + h / 2);
      ctx.stroke();
      circle(x, y, 4.4);
      ctx.fillStyle = dark ? "#f0e1bf" : "#fff9ec";
      ctx.fill();
      ctx.strokeStyle = "#74633f";
      ctx.stroke();
      circle(x, y, 2.25);
      ctx.fillStyle = "#805c2b";
      ctx.fill();
      ctx.fillStyle = chosen ? "#252923" : dark ? "#252923" : "#faf9f2";
      ctx.fillRect(tx, ty, w, h);
      ctx.strokeStyle = chosen ? "#252923" : dark ? "#737a69" : "#c0bba9";
      ctx.strokeRect(tx + 0.25, ty + 0.25, w - 0.5, h - 0.5);
      ctx.fillStyle = chosen || dark ? "#f7f5eb" : "#332f24";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(label, tx + w / 2, ty + h / 2 + 0.5);
      pins.push({ key, x, y, tx, ty, w, h });
    }
  }
  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = r.width;
    height = r.height;
    if (!width || !height) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    radius = Math.min(width * 0.444, height * 0.444);
    cx = width * 0.5;
    cy = height * 0.47;
    schedule();
  }
  function pick(x, y) {
    const pin = [...pins]
      .reverse()
      .find(
        (p) =>
          (x >= p.tx - 2 &&
            x <= p.tx + p.w + 2 &&
            y >= p.ty - 2 &&
            y <= p.ty + p.h + 2) ||
          Math.hypot(p.x - x, p.y - y) < 7,
      );
    if (pin) {
      onPick(pin.key);
      return;
    }
    if (Math.hypot(x - cx, y - cy) > radius) return;
    const ll = projection.invert([x, y]);
    if (!ll) return;
    const feature = features.find((f) => d3.geoContains(f, ll));
    if (feature) onPick(feature.properties.id);
  }
  function orient(to) {
    cancelAnimationFrame(spin);
    if (!to) return;
    const start = performance.now(),
      from = [lon, lat],
      dx = wrap(to[0] - lon);
    const paint = (now) => {
      const t = reduced.matches ? 1 : clamp((now - start) / 440, 0, 1),
        k = 1 - (1 - t) ** 3;
      lon = wrap(from[0] + dx * k);
      lat = from[1] + (to[1] - from[1]) * k;
      schedule();
      if (t < 1) spin = requestAnimationFrame(paint);
    };
    spin = requestAnimationFrame(paint);
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(spin);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lon,
      lat,
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    canvas.classList.add("held");
    lon = wrap(drag.lon - (dx * 78) / radius);
    lat = clamp(drag.lat + (dy * 65) / radius, -87, 87);
    schedule();
  };
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const wasDrag = drag.moved;
    drag = null;
    canvas.classList.remove("held");
    if (!wasDrag && e.type === "pointerup") {
      const r = canvas.getBoundingClientRect();
      pick(e.clientX - r.left, e.clientY - r.top);
    }
  }
  canvas.onpointerup = release;
  canvas.onpointercancel = release;
  canvas.onlostpointercapture = release;
  canvas.onkeydown = (e) => {
    const change = {
      ArrowLeft: [-14, 0],
      ArrowRight: [14, 0],
      ArrowUp: [0, 10],
      ArrowDown: [0, -10],
    }[e.key];
    if (change) {
      e.preventDefault();
      cancelAnimationFrame(spin);
      lon = wrap(lon + change[0]);
      lat = clamp(lat + change[1], -87, 87);
      schedule();
    }
    if (e.key === "Home") {
      e.preventDefault();
      orient(initial);
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    start(keys, center) {
      covered = keys;
      initial = center;
      [lon, lat] = center;
      resize();
    },
    select(key, focus) {
      selection = key;
      if (focus) orient(key ? points[key] : initial);
      schedule();
    },
    reset() {
      orient(initial);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(spin);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onkeydown =
          null;
    },
  };
};
