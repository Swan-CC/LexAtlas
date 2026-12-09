/* Both hemispheres of the wire cage track the same camera. Country hit
   testing inverts the front projection, so a click cannot select hidden land. */
window.createNewsGlobe = function (canvas, { name, onPick }) {
  const d3 = window.d3,
    features = window.globeFeatures,
    ctx = canvas.getContext("2d");
  const front = d3.geoOrthographic().clipAngle(90).precision(0.55);
  const back = d3
    .geoOrthographic()
    .clipAngle(90)
    .reflectX(true)
    .precision(0.65);
  const land = d3.geoOrthographic().clipAngle(90).precision(0.5);
  const frontPath = d3.geoPath(front, ctx),
    backPath = d3.geoPath(back, ctx),
    landPath = d3.geoPath(land, ctx);
  const grid = d3.geoGraticule().step([30, 25])();
  const bounds = features.map((feature) => ({
    feature,
    box: d3.geoBounds(feature),
  }));
  // A conservative spherical cap avoids projecting countries behind the horizon.
  const radians = Math.PI / 180;
  const layers = bounds.map(({ feature, box: [[w, s], [e, n]] }) => {
    const span = e >= w ? e - w : e + 360 - w;
    const latitude = ((s + n) * radians) / 2,
      longitude = (w + span / 2) * radians;
    const reach = Math.min(Math.PI / 2, ((span + n - s) * radians) / 2);
    return {
      feature,
      x: Math.cos(latitude) * Math.cos(longitude),
      y: Math.cos(latitude) * Math.sin(longitude),
      z: Math.sin(latitude),
      threshold: -Math.sin(reach) - 0.002,
    };
  });
  const coord = document.querySelector("#globe-coordinate");
  const motionButton = document.querySelector("#globe-motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let vx = 0,
    vy = 0,
    previousFrame = 0,
    inView = false,
    pointer = null,
    nextHoverCheck = 0,
    resumeAt = 0;
  const tip = document.querySelector("#globe-tooltip");
  let longitude = 36,
    latitude = 23,
    width = 0,
    height = 0,
    radius = 0,
    dpr = 1;
  let highlights = new Set(),
    hover = "",
    drag = null,
    drawFrame = 0,
    disposed = false;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    wrap = (v) => ((((v + 540) % 360) + 360) % 360) - 180;
  function curve(path, geom, ink, weight) {
    ctx.beginPath();
    path(geom);
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  function draw() {
    if (disposed || !radius) return;
    const cx = width / 2,
      cy = height / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    front.translate([cx, cy]).scale(radius).rotate([-longitude, -latitude, 0]);
    back
      .translate([cx, cy])
      .scale(radius)
      .rotate([180 - longitude, latitude, 0]);
    land
      .translate([cx, cy])
      .scale(radius * 1.035)
      .rotate([-longitude, -latitude, 0]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    const glass = ctx.createRadialGradient(
      cx - radius * 0.35,
      cy - radius * 0.42,
      radius * 0.1,
      cx,
      cy,
      radius * 1.2,
    );
    glass.addColorStop(0, "rgba(255,255,245,.72)");
    glass.addColorStop(0.64, "rgba(248,249,233,.53)");
    glass.addColorStop(1, "rgba(217,222,201,.44)");
    ctx.fillStyle = glass;
    ctx.fill();
    curve(backPath, grid, "rgba(22,23,18,.30)", 0.84);
    curve(frontPath, grid, "rgba(12,14,10,.85)", 1.05);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 1.32;
    ctx.strokeStyle = "#151710";
    ctx.stroke();
    const cosLat = Math.cos(latitude * radians),
      z = Math.sin(latitude * radians),
      x = cosLat * Math.cos(longitude * radians),
      y = cosLat * Math.sin(longitude * radians);
    for (const layer of layers) {
      if (x * layer.x + y * layer.y + z * layer.z < layer.threshold) continue;
      const f = layer.feature;
      const k = f.properties.id,
        active = highlights.has(k);
      ctx.beginPath();
      landPath(f);
      ctx.fillStyle = active
        ? "#090a07"
        : k === hover
          ? "rgba(220,224,198,.97)"
          : "rgba(246,246,226,.86)";
      ctx.fill();
      ctx.lineWidth = active ? 1.1 : 0.67;
      ctx.strokeStyle = active ? "#090a07" : "rgba(41,42,30,.58)";
      ctx.stroke();
    }
    if (hover) {
      const f = features.find((v) => v.properties.id === hover);
      if (f) curve(landPath, f, "#12130d", 1.45);
    }
  }
  function animate(now) {
    drawFrame = 0;
    if (disposed || document.hidden || !inView) {
      previousFrame = 0;
      return;
    }
    const dt = Math.min(48, previousFrame ? now - previousFrame : 16.67);
    previousFrame = now;
    let moving = false;
    if (!drag) {
      if (!reduced.matches && Math.hypot(vx, vy) > 0.001) {
        const decay = Math.exp(-dt / 175);
        longitude = wrap(longitude + vx * 175 * (1 - decay));
        latitude = clamp(latitude + vy * 175 * (1 - decay), -82, 82);
        vx *= decay;
        vy *= decay;
        moving = true;
      } else if (motionButton.dataset.running === "true") {
        if (now >= resumeAt)
          longitude = wrap(longitude + dt * (reduced.matches ? 0.0018 : 0.005));
        moving = true;
      }
    }
    draw();
    if (pointer && now >= nextHoverCheck) {
      updateHover(pointer.x, pointer.y);
      nextHoverCheck = now + 85;
    }
    const label =
      Math.abs(latitude).toFixed(1) +
      "°" +
      (latitude < 0 ? "S" : "N") +
      "  " +
      Math.abs(longitude).toFixed(1) +
      "°" +
      (longitude < 0 ? "W" : "E");
    if (coord.textContent !== label) coord.textContent = label;
    if (moving) redraw();
    else previousFrame = 0;
  }
  function redraw() {
    if (!drawFrame && !disposed && inView && !document.hidden)
      drawFrame = requestAnimationFrame(animate);
  }
  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (
      width === box.width &&
      height === box.height &&
      dpr === Math.min(devicePixelRatio || 1, 2)
    )
      return;
    width = box.width;
    height = box.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    radius = Math.min(width, height) * 0.468;
    redraw();
  }
  function hit(x, y) {
    const dist = Math.hypot(x - width / 2, y - height / 2);
    if (dist > radius * 1.035) return null;
    const pt = land.invert([x, y]);
    if (!pt || !Number.isFinite(pt[0])) return null;
    const [lon, lat] = pt;
    const match = bounds.find(
      ({ box: [[w, s], [e, n]], feature }) =>
        lat >= s &&
        lat <= n &&
        (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e) &&
        d3.geoContains(feature, pt),
    );
    return match ? match.feature.properties.id : dist <= radius ? "" : null;
  }
  function dismiss() {
    tip.hidden = true;
    if (hover) {
      hover = "";
      redraw();
    }
  }
  function move(e) {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const nextLon = wrap(drag.lon - (dx * 78) / radius);
      const nextLat = clamp(drag.lat + (dy * 68) / radius, -82, 82);
      const dt = Math.max(4, e.timeStamp - drag.time);
      const blend = 1 - Math.exp(-dt / 25);
      vx += (clamp(wrap(nextLon - longitude) / dt, -0.35, 0.35) - vx) * blend;
      vy += (clamp((nextLat - latitude) / dt, -0.3, 0.3) - vy) * blend;
      longitude = nextLon;
      latitude = nextLat;
      drag.time = e.timeStamp;
      redraw();
      return;
    }
    if (e.pointerType !== "mouse" || drag) return;
    const box = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
    resumeAt = performance.now() + 320;
    updateHover(pointer.x, pointer.y);
  }
  function updateHover(x, y) {
    const k = hit(x, y);
    if (k === null) {
      dismiss();
      return;
    }
    if (k !== hover) {
      hover = k;
      redraw();
    }
    tip.hidden = false;
    const label = k ? name(k) : "全球资讯";
    if (tip.textContent !== label) tip.textContent = label;
    tip.style.left = clamp(x + 15, 3, width - tip.offsetWidth - 3) + "px";
    tip.style.top = clamp(y + 12, 3, height - tip.offsetHeight - 3) + "px";
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = null;
    dismiss();
    vx = vy = 0;
    drag = {
      time: e.timeStamp,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lon: longitude,
      lat: latitude,
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = move;
  canvas.onpointerleave = () => {
    pointer = null;
    dismiss();
    redraw();
  };
  motionButton.onclick = () => {
    const running = motionButton.dataset.running !== "true";
    motionButton.dataset.running = String(running);
    motionButton.textContent = running ? "暂停自转" : "继续自转";
    vx = vy = 0;
    resumeAt = 0;
    redraw();
  };
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const click = !drag.moved && e.type === "pointerup";
    if (
      click ||
      e.type !== "pointerup" ||
      e.timeStamp - drag.time > 85 ||
      reduced.matches
    )
      vx = vy = 0;
    resumeAt = performance.now() + 850;
    drag = null;
    redraw();
    if (click) {
      const box = canvas.getBoundingClientRect(),
        k = hit(e.clientX - box.left, e.clientY - box.top);
      if (k !== null) {
        dismiss();
        onPick(k);
      }
    }
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      release;
  canvas.onkeydown = (e) => {
    const direction = {
      ArrowUp: [0, 12],
      ArrowDown: [0, -12],
      ArrowLeft: [-15, 0],
      ArrowRight: [15, 0],
    }[e.key];
    if (direction) {
      e.preventDefault();
      vx = vy = 0;
      pointer = null;
      resumeAt = performance.now() + 650;
      longitude = wrap(longitude + direction[0]);
      latitude = clamp(latitude + direction[1], -82, 82);
      dismiss();
      redraw();
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPick(hit(width / 2, height / 2) || "");
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const viewport = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) {
      vx = vy = 0;
      previousFrame = 0;
      pointer = null;
      dismiss();
    }
    redraw();
  });
  viewport.observe(canvas);
  document.addEventListener("visibilitychange", redraw);
  reduced.addEventListener("change", redraw);
  return {
    start(center) {
      [longitude, latitude] = center;
      resumeAt = 0;
      resize();
      redraw();
    },
    highlight(keys) {
      highlights = new Set(keys);
      redraw();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      viewport.disconnect();
      document.removeEventListener("visibilitychange", redraw);
      reduced.removeEventListener("change", redraw);
      cancelAnimationFrame(drawFrame);
      tip.hidden = true;
      motionButton.onclick = null;
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerleave =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onkeydown =
          null;
    },
  };
};
