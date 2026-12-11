/* One horizontal coordinate system for publication dates, document samples,
   the cumulative step curve and scrubbing. Dates are UTC calendar dates. */
window.createChronology = function ({
  records,
  name,
  points,
  isEuMember,
  onPick,
  onInspect,
}) {
  const canvas = document.querySelector("#chron-canvas"),
    ctx = canvas.getContext("2d");
  const plates = document.querySelector("#chron-plates"),
    caption = document.querySelector("#chron-caption");
  const entries = records
    .slice()
    .reverse()
    .map((record) => ({
      record,
      time: Date.parse(record.date + "T00:00:00Z"),
    }));
  const dates = entries.map((e) => e.time),
    first = dates[0],
    last = dates.at(-1);
  const span = Math.max(86400000 * 30, last - first);
  const lo = first - span * 0.075,
    hi = last + span * 0.075;
  let w = 0,
    h = 0,
    left = 0,
    right = 0,
    bottom = 0,
    top = 0,
    chosen = -1,
    preview = -1,
    pointer = null;
  const positions = [],
    tiles = [];
  const neutral = "rgba(232,236,229,.64)",
    teal = "#63ffdb";
  // Align labels to calendar boundaries rather than arbitrary fractions of the date range.
  function calendarTicks(maxLabels) {
    const d = new Date(lo);
    const months = (hi - lo) / (86400000 * 30.44);
    const step =
      [1, 2, 3, 6, 12, 24, 60, 120, 240].find((n) => months / n <= maxLabels) ||
      600;
    const start = d.getUTCFullYear() * 12 + d.getUTCMonth();
    const ticks = [];
    for (let m = Math.ceil(start / step) * step; ; m += step) {
      const at = Date.UTC(Math.floor(m / 12), m % 12, 1);
      if (at > hi) break;
      if (at >= lo)
        ticks.push({
          at,
          label:
            step >= 12
              ? String(Math.floor(m / 12))
              : new Date(at).toISOString().slice(0, 7).replace("-", "."),
        });
    }
    return ticks;
  }
  function x(time) {
    return left + ((time - lo) / (hi - lo)) * (right - left);
  }
  function y(count) {
    return bottom - ((bottom - top) * count) / entries.length;
  }
  function descriptor(i) {
    const r = entries[i]?.record;
    return r ? r.date + " · " + name(r.jur) + " · " + r.title : "";
  }
  function updateStatus() {
    const i = preview >= 0 ? preview : chosen,
      current = i < 0 ? 0 : i;
    caption.textContent =
      i >= 0
        ? descriptor(i)
        : entries[0].record.date.slice(0, 4) +
          " — " +
          entries.at(-1).record.date.slice(0, 4) +
          "  /  累计 " +
          entries.length +
          " 条";
    canvas.setAttribute("aria-valuenow", String(current + 1));
    canvas.setAttribute("aria-valuetext", descriptor(current));
  }
  function paint() {
    if (!w || !entries.length) return;
    const ratio = canvas.width / w;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const n = entries.length;
    ctx.font = "italic 11px Menlo, PingFang SC, monospace";
    ctx.lineWidth = 0.65;
    const levels = [...new Set([0, Math.round(n / 2), n])];
    for (const count of levels) {
      const yy = y(count);
      ctx.strokeStyle = "rgba(230,233,225,.26)";
      ctx.beginPath();
      ctx.moveTo(left - 7, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.fillStyle = neutral;
      ctx.textAlign = "right";
      ctx.fillText(count + " 条", left - 10, yy + 3);
    }
    const ticks = calendarTicks(Math.max(3, Math.floor((right - left) / 78)));
    for (const { at, label } of ticks) {
      const xx = x(at);
      ctx.strokeStyle = "#d3d8cc5a";
      ctx.beginPath();
      ctx.moveTo(xx, bottom + 5);
      ctx.lineTo(xx, top - 4);
      ctx.moveTo(xx - 3, top);
      ctx.lineTo(xx + 3, top);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = "#dddcd5";
      ctx.fillText(label, xx, bottom + 17);
    }
    for (const { index, anchor } of tiles) {
      const xx = positions[index],
        yy = y(index + 1);
      ctx.strokeStyle = "rgba(229,236,224,.52)";
      ctx.lineWidth = 0.7;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(anchor, h * 0.37);
      ctx.lineTo(anchor, h * 0.44);
      ctx.lineTo(xx, yy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = "#43debb";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    entries.forEach((entry, i) => {
      ctx.lineTo(positions[i], y(i));
      ctx.lineTo(positions[i], y(i + 1));
    });
    ctx.lineTo(right, y(n));
    ctx.stroke();
    entries.forEach((entry, i) => {
      const strong = i === chosen || i === preview;
      ctx.beginPath();
      ctx.arc(positions[i], y(i + 1), strong ? 5 : 2.7, 0, 2 * Math.PI);
      ctx.fillStyle = strong ? teal : "#d5ece2";
      ctx.fill();
      if (strong) {
        ctx.strokeStyle = teal;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(positions[i], y(i + 1), 8, 0, 2 * Math.PI);
        ctx.stroke();
      }
    });
    if (preview >= 0 || chosen >= 0) {
      const px = positions[preview >= 0 ? preview : chosen];
      ctx.strokeStyle = "#78f0d1a8";
      ctx.lineWidth = 0.9;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, bottom + 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const tile of tiles)
      tile.button.classList.toggle(
        "marked",
        tile.index === chosen || tile.index === preview,
      );
  }
  function inspect(i) {
    if (i === preview) return;
    preview = i;
    onInspect(i >= 0 ? entries[i].record : null);
    updateStatus();
    paint();
  }
  function commit(i) {
    if (i < 0 || !entries[i]) return;
    preview = -1;
    onInspect(null);
    onPick(entries[i].record);
  }
  function sampleCanvas(r) {
    const c = document.createElement("canvas");
    c.width = 136;
    c.height = 90;
    const mini = c.getContext("2d"),
      at = points[r.jur] || [20, 20];
    const proj = d3
      .geoOrthographic()
      .rotate([-at[0], -at[1]])
      .translate([68, 45])
      .scale(168)
      .clipExtent([
        [0, 0],
        [136, 90],
      ]);
    const path = d3.geoPath(proj, mini);
    mini.fillStyle = "#202120";
    mini.fillRect(0, 0, 136, 90);
    for (const f of window.globeFeatures) {
      mini.beginPath();
      path(f);
      mini.fillStyle =
        f.properties.id === r.jur ||
        (r.jur === "eu" && isEuMember(f.properties.id))
          ? "#e1e2d9"
          : "#767973";
      mini.fill();
      mini.strokeStyle = "#353934";
      mini.lineWidth = 0.65;
      mini.stroke();
    }
    mini.beginPath();
    path(d3.geoGraticule().step([10, 10])());
    mini.strokeStyle = "#dedfd87a";
    mini.lineWidth = 0.6;
    mini.stroke();
    return c;
  }
  function makeSamples() {
    plates.replaceChildren();
    tiles.length = 0;
    const max = Math.max(2, Math.min(6, Math.floor((right - left) / 125)));
    // Prefer genuine source facsimiles, while retaining first and last dates.
    const available = entries
      .map((e, i) => i)
      .filter(
        (i) =>
          i === 0 ||
          i === entries.length - 1 ||
          window.lexSourceThumbs?.[entries[i].record.id],
      );
    const pool =
      available.length >= Math.min(entries.length, max)
        ? available
        : entries.map((e, i) => i);
    const count = Math.min(pool.length, max);
    const indices = Array.from(
      { length: count },
      (_, i) =>
        pool[
          count === 1 ? 0 : Math.round((i * (pool.length - 1)) / (count - 1))
        ],
    );
    indices.forEach((index, j) => {
      const r = entries[index].record,
        button = document.createElement("button"),
        label = document.createElement("span");
      const anchor = left + ((right - left) * (j + 0.5)) / indices.length;
      button.style.left = anchor + "px";
      button.type = "button";
      button.className = "source-specimen";
      button.dataset.index = index;
      button.setAttribute("aria-label", "定位 " + descriptor(index));
      button.title = descriptor(index);
      const src = window.lexSourceThumbs?.[r.id];
      if (src) {
        const img = new Image();
        img.alt = "";
        img.src = src;
        button.append(img);
      } else button.append(sampleCanvas(r));
      label.textContent = name(r.jur) + " / " + r.date.slice(0, 4);
      button.append(label);
      button.onclick = () => commit(index);
      button.onpointerenter = button.onfocus = () => inspect(index);
      button.onpointerleave = button.onblur = () => inspect(-1);
      plates.append(button);
      tiles.push({ button, index, anchor });
    });
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    w = rect.width;
    h = rect.height;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    left = w < 580 ? 35 : 42;
    right = w - (w < 580 ? 6 : 13);
    bottom = h - 23;
    top = Math.min(h * 0.49, h - 43);
    positions.splice(0, positions.length, ...entries.map((e) => x(e.time)));
    makeSamples();
    updateStatus();
    paint();
  }
  function nearest(e) {
    const v = e.clientX - canvas.getBoundingClientRect().left;
    return positions.reduce(
      (best, xx, i) =>
        Math.abs(xx - v) < Math.abs(positions[best] - v) ? i : best,
      0,
    );
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    inspect(nearest(e));
  };
  canvas.onpointermove = (e) => {
    if (e.pointerType === "mouse" || e.pointerId === pointer)
      inspect(nearest(e));
  };
  canvas.onpointerup = (e) => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    commit(nearest(e));
  };
  canvas.onpointercancel = () => {
    pointer = null;
    inspect(-1);
  };
  canvas.onpointerleave = () => {
    if (pointer === null) inspect(-1);
  };
  canvas.onkeydown = (e) => {
    const i = preview >= 0 ? preview : Math.max(0, chosen);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      commit(i);
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    inspect(
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? entries.length - 1
          : Math.max(
              0,
              Math.min(
                entries.length - 1,
                i + (e.key === "ArrowRight" ? 1 : -1),
              ),
            ),
    );
  };
  canvas.onblur = () => inspect(-1);
  canvas.setAttribute("aria-valuemax", String(entries.length));
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    mark(id) {
      chosen = entries.findIndex((e) => e.record.id === id);
      preview = -1;
      updateStatus();
      paint();
    },
    dispose() {
      observer.disconnect();
      plates.replaceChildren();
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onpointerleave =
        canvas.onkeydown =
        canvas.onblur =
          null;
    },
  };
};
