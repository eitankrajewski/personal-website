(() => {
  const bar = document.getElementById("taskbar"), pill = document.getElementById("pill");
  const links = [...bar.querySelectorAll("a")];
  const sections = [...document.querySelectorAll(".page section")];
  const pages = links.map((a) => a.dataset.page);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // liquid edge on the bar's backdrop (Chromium); other browsers keep the plain blur
  const fx = bar.querySelector(".tb-fx");
  function lens() {
    const { width: w, height: h } = bar.getBoundingClientRect(), r = w / 2;
    const d = `M0,${r}A${r},${r} 0 0 1 ${w},${r}V${h - r}A${r},${r} 0 0 1 0,${h - r}Z`;
    document.getElementById("tb-lg")?.remove();
    const id = liquidFilter(d, w, h, "tb-lg", { blur: 4, scale: 14 });
    if (CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome/.test(navigator.userAgent))
      fx.style.backdropFilter = `url(#${id}) blur(14px) saturate(140%)`;
  }

  // two springs, one per edge: the leading edge is quicker, so the drop stretches, thins, then settles
  let T = 0, B = 0, vT = 0, vB = 0, tT = 0, tB = 0, raf = 0, rest = 0, lean = 0;
  function frame() {
    const down = tT > T;
    const kT = down ? 0.08 : 0.16, kB = down ? 0.16 : 0.08;
    vT = (vT + (tT + lean - T) * kT) * 0.68; vB = (vB + (tB + lean - B) * kB) * 0.68;
    T += vT; B += vB;
    const done = Math.abs(tT + lean - T) + Math.abs(tB + lean - B) + Math.abs(vT) + Math.abs(vB) < 0.05;
    if (done) { T = tT + lean; B = tB + lean; raf = 0; } else raf = requestAnimationFrame(frame);
    // the rim is a wall: an overshooting edge squishes against it instead of leaving the glass
    const pad = 6, max = bar.clientHeight - pad, t = Math.max(pad, T), b = Math.min(max, B);
    const h = Math.max(0, b - t), thin = rest ? Math.min(1, rest / h) ** 0.35 : 1;
    pill.style.transform = `translateY(${t.toFixed(2)}px) scaleX(${thin.toFixed(3)})`;
    pill.style.height = `${h.toFixed(2)}px`;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function moveTo(a, instant) {
    tT = a.offsetTop; tB = a.offsetTop + a.offsetHeight; rest = a.offsetHeight;
    if (instant || still) { T = tT + lean; B = tB + lean; vT = vB = 0; }
    kick();
  }

  // hovering another icon pulls the drop slightly toward it
  links.forEach((a) => {
    a.addEventListener("pointerenter", () => {
      const cur = links[pages.indexOf(current)];
      lean = a === cur ? 0 : Math.sign(a.offsetTop - cur.offsetTop) * 5;
      kick();
    });
  });
  bar.addEventListener("pointerleave", () => { lean = 0; kick(); });

  // a pool of light trails the cursor across the page
  const glow = document.getElementById("glow");
  let gx = innerWidth * 0.7, gy = innerHeight * 0.3, mx = gx, my = gy, graf = 0;
  function drift() {
    gx += (mx - gx) * 0.06; gy += (my - gy) * 0.06;
    glow.style.transform = `translate(${gx.toFixed(1)}px, ${gy.toFixed(1)}px)`;
    graf = Math.abs(mx - gx) + Math.abs(my - gy) > 0.5 ? requestAnimationFrame(drift) : 0;
  }
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; if (!graf && !still) graf = requestAnimationFrame(drift); }, { passive: true });
  drift();

  bar.addEventListener("pointermove", (e) => {
    const b = bar.getBoundingClientRect();
    bar.style.setProperty("--gx", `${e.clientX - b.left}px`);
    bar.style.setProperty("--gy", `${e.clientY - b.top}px`);
  });

  let current = "";
  function show(name, first) {
    if (name === current) return;
    current = name; lean = 0;
    const a = links[pages.indexOf(name)];
    links.forEach((l) => (l === a ? l.setAttribute("aria-current", "page") : l.removeAttribute("aria-current")));
    moveTo(a, first);
    sections.forEach((s) => {
      const on = s.dataset.page === name;
      s.hidden = !on;
      s.classList.remove("in");
      if (on) { s.offsetWidth; s.classList.add("in"); }
    });
    document.title = name === "home" ? "Eitan Krajewski" : `${a.textContent} · Eitan Krajewski`;
  }

  const fromHash = () => (pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home");
  links.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const name = a.dataset.page;
    if (name === current) return;
    history.pushState(null, "", name === "home" ? location.pathname : `#${name}`);
    show(name);
    document.getElementById("page").focus({ preventScroll: true });
  }));
  // arrow keys move between tabs
  bar.addEventListener("keydown", (e) => {
    const i = links.indexOf(document.activeElement);
    if (i < 0 || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    links[(i + (e.key === "ArrowDown" ? 1 : links.length - 1)) % links.length].focus();
  });
  addEventListener("popstate", () => show(fromHash()));
  addEventListener("hashchange", () => show(fromHash()));
  addEventListener("resize", () => { moveTo(links[pages.indexOf(current)], true); lens(); });

  document.fonts.ready.then(() => { lens(); moveTo(links[pages.indexOf(current)], true); });
  show(fromHash(), true);
})();
