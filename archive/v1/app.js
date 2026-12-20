(() => {
  const TABS = ["Home", "About", "Experience", "Projects", "Skills", "Education", "Resume", "Writing", "Contact"];
  const N = TABS.length;

  const bar = document.getElementById("bar");
  const fx = bar.querySelector(".wb-fx"), tint = bar.querySelector(".wb-tint");
  const shapes = [...bar.querySelectorAll("[data-shape]")];
  const hit = document.getElementById("hit");
  const lens = document.getElementById("lens"), start = document.getElementById("start"), clock = document.getElementById("clock");
  const itemsEl = document.getElementById("items");

  const items = TABS.map((t, i) => {
    const b = document.createElement("button");
    b.className = "wb-item"; b.setAttribute("role", "tab"); b.dataset.i = i;
    b.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[t.toLowerCase()]}</svg><span>${t}</span>`;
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
  const filters = KEYS.map((p, n) => liquidFilter(shape(p), BW, BH, `wb-lg-${n}`));

  // ---------- state ----------
  let p = 0, pTarget = 0;          // openness
  let pos = 0, posTarget = 0;      // wheel rotation, in tabs
  let activeFilter = "", lastKey = "", lastSel = -1;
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
    if (sel !== lastSel) {
      if (lastSel >= 0) tick();
      lastSel = sel;
      dispatchEvent(new CustomEvent("tabchange", { detail: { name: TABS[sel], index: sel } }));
    }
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
  window.wheelbar = { goTo: (name) => { const i = TABS.indexOf(name); if (i >= 0) goTo(i); } };
  addEventListener("keydown", (e) => {
    if (document.body.classList.contains("pie-open")) return;
    if (e.key === "ArrowRight") posTarget = Math.round(posTarget) + 1;
    if (e.key === "ArrowLeft") posTarget = Math.round(posTarget) - 1;
  });

  const updateClock = () => (clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  updateClock(); setInterval(updateClock, 10_000);
  document.fonts.ready.then(() => { lastKey = ""; draw(); });
  addEventListener("fontchange", () => document.fonts.ready.then(() => { lastKey = ""; draw(); }));
  loop();
})();
