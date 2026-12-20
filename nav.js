(() => {
  const bar = document.getElementById("taskbar"), pill = document.getElementById("pill");
  const links = [...bar.querySelectorAll("a")];
  const sections = [...document.querySelectorAll(".page section")];
  const pages = links.map((a) => a.dataset.page);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // liquid edge on the bar's backdrop (Chromium); other browsers keep the plain blur
  const fx = bar.querySelector(".tb-fx");
  function lens() {
    const { width: w, height: h } = bar.getBoundingClientRect(), r = h / 2;
    const d = `M${r},0H${w - r}A${r},${r} 0 0 1 ${w - r},${h}H${r}A${r},${r} 0 0 1 ${r},0Z`;
    document.getElementById("tb-lg")?.remove();
    const id = liquidFilter(d, w, h, "tb-lg", { blur: 4, scale: 14 });
    if (CSS.supports("backdrop-filter", `url(#${id})`) && /Chrome/.test(navigator.userAgent))
      fx.style.backdropFilter = `url(#${id}) blur(14px) saturate(140%)`;
  }

  // two springs, one per edge: the leading edge is quicker, so the pill stretches then settles like a drop
  let L = 0, R = 0, vL = 0, vR = 0, tL = 0, tR = 0, raf = 0;
  function frame() {
    const right = tL > L;
    const kL = right ? 0.08 : 0.16, kR = right ? 0.16 : 0.08;
    vL = (vL + (tL - L) * kL) * 0.68; vR = (vR + (tR - R) * kR) * 0.68;
    L += vL; R += vR;
    const done = Math.abs(tL - L) + Math.abs(tR - R) + Math.abs(vL) + Math.abs(vR) < 0.05;
    if (done) { L = tL; R = tR; raf = 0; } else raf = requestAnimationFrame(frame);
    // the bar's rim is a wall: an overshooting edge squishes against it instead of leaving the glass
    const pad = 5, max = bar.clientWidth - pad, l = Math.max(pad, L), r = Math.min(max, R);
    pill.style.transform = `translateX(${l.toFixed(2)}px)`;
    pill.style.width = `${Math.max(0, r - l).toFixed(2)}px`;
  }
  function moveTo(a, instant) {
    tL = a.offsetLeft; tR = a.offsetLeft + a.offsetWidth;
    if (instant || still) { L = tL; R = tR; vL = vR = 0; }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  bar.addEventListener("pointermove", (e) => {
    const b = bar.getBoundingClientRect();
    bar.style.setProperty("--gx", `${e.clientX - b.left}px`);
    bar.style.setProperty("--gy", `${e.clientY - b.top}px`);
  });

  let current = "";
  function show(name, first) {
    if (name === current) return;
    current = name;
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
    if (i < 0 || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    links[(i + (e.key === "ArrowRight" ? 1 : links.length - 1)) % links.length].focus();
  });
  addEventListener("popstate", () => show(fromHash()));
  addEventListener("hashchange", () => show(fromHash()));
  addEventListener("resize", () => { moveTo(links[pages.indexOf(current)], true); lens(); });

  document.fonts.ready.then(() => { lens(); moveTo(links[pages.indexOf(current)], true); });
  show(fromHash(), true);
})();
