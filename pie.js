(() => {
  const TABS = ["Home", "About", "Experience", "Projects", "Resume", "Contact"];
  const N = TABS.length, STEP = 360 / N;
  const S = 300, C = S / 2, RO = 120, RI = 44, MID = (RO + RI) / 2;

  const pie = document.getElementById("pie");
  const fx = pie.querySelector(".pie-fx"), tint = pie.querySelector(".pie-tint");
  const lensG = document.getElementById("pieLensG"), lens = document.getElementById("pieLens");
  const hubLabel = document.getElementById("pieHubLabel");
  const pt = (r, deg) => { const a = (deg * Math.PI) / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const f = (n) => n.toFixed(2);

  // ring
  const circle = (r) => `M${C - r},${C}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
  const ring = circle(RO) + circle(RI);
  pie.querySelectorAll("[data-ring]").forEach((el) => el.setAttribute("d", ring));
  fx.style.clipPath = tint.style.clipPath = `path(evenodd, '${ring}')`;
  fx.style.backdropFilter = fx.style.webkitBackdropFilter =
    `url(#${liquidFilter(ring, S, S, "pie-lg", { rule: "evenodd", scale: 18, blur: 5 })}) saturate(125%) brightness(1.03)`;

  // dividers between wedges
  const div = document.getElementById("pieDividers");
  for (let i = 0; i < N; i++) {
    const a = -90 + STEP * (i + 0.5), [x1, y1] = pt(RI + 6, a), [x2, y2] = pt(RO - 6, a);
    div.insertAdjacentHTML("beforeend",
      `<line class="divider" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>` +
      `<line class="divider-hi" x1="${f(x1 + .8)}" y1="${f(y1 + .8)}" x2="${f(x2 + .8)}" y2="${f(y2 + .8)}"/>`);
  }

  // highlight wedge, drawn at the top and rotated into place; inset by the stroke so corners come out rounded
  const ro = RO - 9, ri = RI + 9, gap = 8;
  const go = (gap / ro) * 180 / Math.PI, gi = (gap / ri) * 180 / Math.PI;
  const [a, b] = pt(ro, -90 - STEP / 2 + go), [c, d] = pt(ro, -90 + STEP / 2 - go);
  const [e, g] = pt(ri, -90 + STEP / 2 - gi), [h, k] = pt(ri, -90 - STEP / 2 + gi);
  lens.setAttribute("d", `M${f(a)},${f(b)}A${ro},${ro} 0 0 1 ${f(c)},${f(d)}L${f(e)},${f(g)}A${ri},${ri} 0 0 0 ${f(h)},${f(k)}Z`);

  // items
  const itemsEl = document.getElementById("pieItems");
  const items = TABS.map((t, i) => {
    const el = document.createElement("div");
    el.className = "pie-item";
    const deg = -90 + STEP * i, [x, y] = pt(MID, deg), [hx, hy] = pt(MID + 5, deg);
    el.style.cssText = `--ix:${f(x)}px;--iy:${f(y)}px;--hx:${f(hx)}px;--hy:${f(hy)}px`;
    el.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[t.toLowerCase()]}</svg><span>${t}</span>`;
    itemsEl.appendChild(el);
    return el;
  });

  // ---------- state ----------
  let open = false, hot = -1, openedAt = 0, cx = 0, cy = 0;
  let ang = 0, target = 0, raf = 0;

  // the highlight glides after the pointer's exact angle rather than jumping between wedges
  function follow() {
    ang += (target - ang) * 0.3;
    if (Math.abs(target - ang) < 0.05) { ang = target; raf = 0; } else raf = requestAnimationFrame(follow);
    lensG.setAttribute("transform", `rotate(${f(ang)} ${C} ${C})`);
  }
  function aim(deg) {
    if (hot < 0) { ang = target = deg; lensG.setAttribute("transform", `rotate(${f(deg)} ${C} ${C})`); return; }
    target += ((((deg - target) % 360) + 540) % 360) - 180;
    if (!raf) raf = requestAnimationFrame(follow);
  }

  function setHot(i) {
    if (i === hot) return;
    hot = i;
    items.forEach((el, j) => el.classList.toggle("hot", j === i));
    pie.classList.toggle("hovering", i >= 0);
    hubLabel.textContent = i >= 0 ? TABS[i] : "EK";
    if (i < 0) return;
    tick();
    navigator.vibrate?.(6);
  }

  function show(x, y) {
    cx = Math.min(innerWidth - C - 8, Math.max(C + 8, x));
    cy = Math.min(innerHeight - C - 8, Math.max(C + 8, y));
    pie.style.setProperty("--x", `${cx - C}px`); pie.style.setProperty("--y", `${cy - C}px`);
    if (!open) { pie.style.transition = "none"; pie.offsetWidth; pie.style.transition = ""; }
    open = true; openedAt = performance.now();
    pie.classList.add("show"); document.body.classList.add("pie-open");
    pie.setAttribute("aria-hidden", "false");
    setHot(-1); track(x, y);
  }
  function hide() {
    open = false; setHot(-1);
    pie.classList.remove("show"); document.body.classList.remove("pie-open");
    pie.setAttribute("aria-hidden", "true");
  }
  function choose(i) {
    const el = items[i];
    el.classList.remove("chosen"); el.offsetWidth; el.classList.add("chosen");
    window.wheelbar?.goTo(TABS[i]);
    tick(true);
    navigator.vibrate?.(12);
    setTimeout(hide, 200);
  }

  // like the Sims menu, the wedge follows the pointer's direction from the center
  function track(x, y) {
    const dx = x - cx, dy = y - cy, dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > RO + 80) return setHot(-1);
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    aim(deg);
    setHot(Math.round(deg / STEP) % N);
  }

  addEventListener("contextmenu", (e) => { e.preventDefault(); show(e.clientX, e.clientY); });
  addEventListener("pointermove", (e) => { if (open) track(e.clientX, e.clientY); });
  addEventListener("pointerdown", (e) => {
    if (!open || e.button !== 0) return;
    if (hot >= 0) choose(hot); else hide();
  }, true);
  addEventListener("pointerup", (e) => {
    if (open && e.button === 2 && hot >= 0 && performance.now() - openedAt > 280) choose(hot);
  });
  addEventListener("wheel", () => open && hide(), { passive: true });
  addEventListener("blur", () => open && hide());
  addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") hide();
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") { const i = (Math.max(hot, 0) + 1) % N; aim(STEP * i); setHot(i); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { const i = (hot - 1 + N) % N; aim(STEP * i); setHot(i); }
    else if (e.key === "Enter" && hot >= 0) choose(hot);
    else return;
    e.preventDefault();
  });
})();
