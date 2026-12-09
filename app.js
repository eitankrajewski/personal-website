(() => {
  const ICON = {
    home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    about: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    experience: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    projects: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
    skills: '<path d="M12 3 2 8l10 5 10-5z"/><path d="M2 13l10 5 10-5M2 17l10 5 10-5"/>',
    education: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
    resume: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/>',
    writing: '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    contact: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  };
  const TABS = ["Home", "About", "Experience", "Projects", "Skills", "Education", "Resume", "Writing", "Contact"];
  const N = TABS.length;

  const bar = document.getElementById("bar");
  const fx = bar.querySelector(".wb-fx"), tint = bar.querySelector(".wb-tint");
  const shapes = [...bar.querySelectorAll("[data-shape]")];
  const hit = document.getElementById("hit");
  const lens = document.getElementById("lens"), start = document.getElementById("start"), clock = document.getElementById("clock");
  const itemsEl = document.getElementById("items");
  const defs = document.querySelector("svg.defs defs");

  const items = TABS.map((t, i) => {
    const b = document.createElement("button");
    b.className = "wb-item"; b.setAttribute("role", "tab"); b.dataset.i = i;
    b.innerHTML = `<svg viewBox="0 0 24 24">${ICON[t.toLowerCase()]}</svg><span>${t}</span>`;
    itemsEl.appendChild(b);
    return b;
  });

  // ---------- geometry ----------
  const L = 520;          // arc length of the bar's centerline
  const R = 430;          // radius of the wheel when fully curved
  const H0 = 44, H1 = 58; // band thickness resting / open
  const SPACING = 62;     // arc length between tabs
  const LIMIT = L / 2 - 64; // tabs fade out before reaching the end caps
  const BW = L + H1 + 8;
  const maxDrop = R * (1 - Math.cos(L / 2 / R));
  const BH = Math.ceil(H1 + maxDrop + 12);
  bar.style.width = `${BW}px`; bar.style.height = `${BH}px`;
  const cx = BW / 2;

  // centerline point, unit normal (outward/up) and angle at arc position s for openness p
  function frame(p) {
    const k = p / R, h = H0 + (H1 - H0) * p;
    const drop = k ? (1 - Math.cos(k * L / 2)) / k : 0;
    const baseY = BH - 4 - h / 2;
    const at = (s) => {
      const a = k * s;
      return {
        x: cx + (k ? Math.sin(a) / k : s),
        y: baseY - drop + (k ? (1 - Math.cos(a)) / k : 0),
        nx: Math.sin(a), ny: -Math.cos(a), tx: Math.cos(a), ty: Math.sin(a), a,
      };
    };
    return { at, h };
  }

  function shape(p) {
    const { at, h } = frame(p), r = h / 2, pts = [], SEG = 48, CAP = 14;
    for (let i = 0; i <= SEG; i++) { const q = at(-L / 2 + (L * i) / SEG); pts.push([q.x + q.nx * r, q.y + q.ny * r]); }
    let q = at(L / 2);
    for (let i = 1; i < CAP; i++) { const t = (Math.PI * i) / CAP, c = Math.cos(t), s = Math.sin(t); pts.push([q.x + (q.nx * c + q.tx * s) * r, q.y + (q.ny * c + q.ty * s) * r]); }
    for (let i = SEG; i >= 0; i--) { const q2 = at(-L / 2 + (L * i) / SEG); pts.push([q2.x - q2.nx * r, q2.y - q2.ny * r]); }
    q = at(-L / 2);
    for (let i = 1; i < CAP; i++) { const t = (Math.PI * i) / CAP, c = Math.cos(t), s = Math.sin(t); pts.push([q.x - (q.nx * c + q.tx * s) * r, q.y - (q.ny * c + q.ty * s) * r]); }
    return "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L") + "Z";
  }

  // ---------- liquid refraction (displacement = gradient of blurred shape mask) ----------
  const KEYS = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const filters = KEYS.map((p, n) => {
    const W = Math.ceil(BW), H = BH;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.fillStyle = "#fff"; g.fill(new Path2D(shape(p)));
    const mask = g.getImageData(0, 0, W, H).data;
    const b = document.createElement("canvas"); b.width = W; b.height = H;
    const bg = b.getContext("2d");
    bg.fillStyle = "#000"; bg.fillRect(0, 0, W, H); bg.filter = "blur(7px)"; bg.drawImage(c, 0, 0);
    const v = bg.getImageData(0, 0, W, H).data;
    const at = (x, y) => v[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4];
    const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
    let max = 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!mask[i * 4]) continue;
      gx[i] = at(x + 1, y) - at(x - 1, y); gy[i] = at(x, y + 1) - at(x, y - 1);
      max = Math.max(max, Math.abs(gx[i]), Math.abs(gy[i]));
    }
    const out = g.createImageData(W, H), o = out.data;
    for (let i = 0; i < W * H; i++) { o[i * 4] = 128 + (gx[i] / max) * 127; o[i * 4 + 1] = 128 + (gy[i] / max) * 127; o[i * 4 + 2] = 128; o[i * 4 + 3] = 255; }
    g.putImageData(out, 0, 0);
    const f = document.createElementNS("http://www.w3.org/2000/svg", "filter");
    f.id = `wb-lg-${n}`;
    for (const [k, val] of Object.entries({ x: 0, y: 0, width: W, height: H, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, val);
    f.innerHTML = `<feImage href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="map"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="soft"/>
      <feDisplacementMap in="soft" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/>`;
    defs.appendChild(f);
    return f.id;
  });

  // ---------- state ----------
  let p = 0, pTarget = 0;          // openness
  let pos = 0, posTarget = 0;      // wheel rotation, in tabs
  let activeFilter = "", lastKey = "";
  const wrap = (d) => ((((d + N / 2) % N) + N) % N) - N / 2;
  const place = (el, q, w, h, extra = "") =>
    (el.style.transform = `translate(${(q.x - w / 2).toFixed(2)}px, ${(q.y - h / 2).toFixed(2)}px) rotate(${q.a.toFixed(4)}rad) ${extra}`);

  function draw() {
    const key = `${p.toFixed(4)}|${pos.toFixed(4)}`;
    if (key === lastKey) return;
    lastKey = key;
    const d = shape(p), { at, h } = frame(p);
    shapes.forEach((el) => el.setAttribute("d", d));
    fx.style.clipPath = tint.style.clipPath = `path('${d}')`;
    const f = filters[Math.round(p * (KEYS.length - 1))];
    if (f !== activeFilter) { activeFilter = f; fx.style.backdropFilter = fx.style.webkitBackdropFilter = `url(#${f}) saturate(125%) brightness(1.03)`; }
    bar.style.setProperty("--p", p.toFixed(4));

    place(lens, at(0), 56, 34 + p * 14);
    place(start, at(-L / 2 + 6), 30, 30);
    place(clock, at(L / 2 - 22), clock.offsetWidth, 16);

    const sel = ((Math.round(pos) % N) + N) % N;
    items.forEach((el, i) => {
      const s = wrap(i - pos) * SPACING;
      const vis = Math.max(0, Math.min(1, (LIMIT - Math.abs(s)) / 36));
      el.style.opacity = vis.toFixed(3);
      el.style.visibility = vis > 0 ? "visible" : "hidden";
      el.tabIndex = vis > 0.5 ? 0 : -1;
      place(el, at(s), 56, 40);
      el.classList.toggle("active", i === sel);
      el.setAttribute("aria-selected", i === sel);
    });
  }

  function loop() {
    p += (pTarget - p) * 0.14; if (Math.abs(pTarget - p) < 0.001) p = pTarget;
    if (!dragging) { pos += (posTarget - pos) * 0.16; if (Math.abs(posTarget - pos) < 0.001) pos = posTarget; }
    draw();
    requestAnimationFrame(loop);
  }

  // ---------- open on hover over the shape ----------
  let closeT;
  const setOpen = (o) => { pTarget = o ? 1 : 0; bar.classList.toggle("open", o); };
  addEventListener("pointermove", (e) => {
    if (dragging) return;
    const r = bar.getBoundingClientRect();
    const pt = new DOMPoint(e.clientX - r.left, e.clientY - r.top);
    const inside = hit.isPointInFill(pt) || (pTarget === 1 && pt.x > 0 && pt.x < r.width && pt.y > 0 && pt.y < r.height && hit.isPointInFill(new DOMPoint(pt.x, pt.y + 14)));
    if (inside) { clearTimeout(closeT); if (!pTarget) setOpen(true); }
    else if (pTarget && !closeT) closeT = setTimeout(() => { closeT = 0; setOpen(false); }, 180);
  });
  bar.addEventListener("focusin", () => setOpen(true));
  bar.addEventListener("focusout", (e) => { if (!bar.contains(e.relatedTarget)) setOpen(false); });

  // ---------- wheel: scroll, drag, click, keys ----------
  const snap = () => (posTarget = Math.round(posTarget));
  let wheelT;
  addEventListener("wheel", (e) => {
    if (!pTarget) return;
    e.preventDefault();
    posTarget += ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 100);
    clearTimeout(wheelT); wheelT = setTimeout(snap, 140);
  }, { passive: false });

  let dragging = false, dragX = 0, dragPos = 0, moved = 0, vel = 0, lastX = 0, lastT = 0;
  bar.addEventListener("pointerdown", (e) => {
    if (!pTarget || e.target === start) return;
    dragging = true; moved = 0; dragX = lastX = e.clientX; lastT = performance.now(); dragPos = pos; vel = 0;
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now();
    vel = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
    moved = Math.max(moved, Math.abs(e.clientX - dragX));
    if (moved > 4) bar.classList.add("dragging");
    pos = posTarget = dragPos - (e.clientX - dragX) / SPACING;
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false; bar.classList.remove("dragging");
    if (moved > 4) { posTarget = Math.round(pos - (vel * 180) / SPACING); }
    else {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest(".wb-item");
      if (el) goTo(+el.dataset.i);
    }
  };
  bar.addEventListener("pointerup", endDrag);
  bar.addEventListener("pointercancel", endDrag);
  items.forEach((el) => el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTo(+el.dataset.i); } }));

  function goTo(i) { posTarget = Math.round(pos) + wrap(i - Math.round(pos)); }
  addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") posTarget = Math.round(posTarget) + 1;
    if (e.key === "ArrowLeft") posTarget = Math.round(posTarget) - 1;
  });

  const tick = () => (clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  tick(); setInterval(tick, 10_000);
  document.fonts.ready.then(() => { lastKey = ""; draw(); });
  loop();
})();
