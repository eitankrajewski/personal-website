(() => {
  const bar = document.getElementById("sidebar"), pill = document.getElementById("pill");
  const menu = document.getElementById("expMenu");
  const links = [...bar.querySelectorAll(":scope > a")];
  const [home, exp] = links;
  const sections = [...document.querySelectorAll(".page section")];
  const pages = links.map((a) => a.dataset.page);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;

  // ---------- opening: hover (or focus) pours the sidebar down; leaving tucks it back ----------
  let closeT = 0, menuT = 0;
  function setOpen(on) {
    clearTimeout(closeT);
    bar.classList.toggle("open", on);
    if (!on) setMenu(false);
    syncPill();
  }
  function setMenu(on) {
    clearTimeout(menuT);
    menu.classList.toggle("show", on);
    exp.setAttribute("aria-expanded", on);
  }
  bar.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") setOpen(true); });
  bar.addEventListener("pointerleave", () => { closeT = setTimeout(() => setOpen(false), 260); });
  bar.addEventListener("focusin", () => setOpen(true));
  bar.addEventListener("focusout", (e) => { if (!bar.contains(e.relatedTarget)) setOpen(false); });

  // the experience list opens beside the Experience icon and stays while the pointer is on either
  const overMenu = (on) => () => { if (on) setMenu(true); else menuT = setTimeout(() => setMenu(false), 200); };
  [exp, menu].forEach((el) => { el.addEventListener("pointerenter", overMenu(true)); el.addEventListener("pointerleave", overMenu(false)); });
  links.forEach((a) => a !== exp && a.addEventListener("pointerenter", () => setMenu(false)));
  exp.addEventListener("focus", () => setMenu(true));
  bar.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { setOpen(false); home.focus(); return; }
    const i = links.indexOf(document.activeElement);
    if (e.key === "ArrowRight" && document.activeElement === exp) { e.preventDefault(); menu.querySelector("a").focus(); return; }
    if (e.key === "ArrowLeft" && menu.contains(document.activeElement)) { e.preventDefault(); exp.focus(); return; }
    const sub = [...menu.children], j = sub.indexOf(document.activeElement);
    if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const d = e.key === "ArrowDown" ? 1 : -1;
    if (i >= 0) links[(i + d + links.length) % links.length].focus();
    else if (j >= 0) sub[(j + d + sub.length) % sub.length].focus();
  });
  // on touch screens the first tap on Home opens the menu instead of navigating
  if (touch) document.addEventListener("click", (e) => { if (!bar.contains(e.target)) setOpen(false); });

  bar.addEventListener("pointermove", (e) => {
    const b = bar.getBoundingClientRect();
    bar.style.setProperty("--gx", `${e.clientX - b.left}px`);
    bar.style.setProperty("--gy", `${e.clientY - b.top}px`);
  });

  // ---------- marker: two springs, one per edge; the leading edge is quicker, so the drop stretches then settles ----------
  let T = 0, B = 0, vT = 0, vB = 0, tT = 0, tB = 0, raf = 0, rest = 0;
  function frame() {
    const down = tT > T, kT = down ? 0.08 : 0.16, kB = down ? 0.16 : 0.08;
    vT = (vT + (tT - T) * kT) * 0.68; vB = (vB + (tB - B) * kB) * 0.68;
    T += vT; B += vB;
    if (Math.abs(tT - T) + Math.abs(tB - B) + Math.abs(vT) + Math.abs(vB) < 0.05) { T = tT; B = tB; raf = 0; }
    else raf = requestAnimationFrame(frame);
    const h = Math.max(0, B - T), thin = rest && h > rest ? (rest / h) ** 0.35 : 1;
    pill.style.transform = `translateY(${T.toFixed(2)}px) scaleX(${thin.toFixed(3)})`;
    pill.style.height = `${h.toFixed(2)}px`;
  }
  function moveTo(a, instant) {
    tT = a.offsetTop; tB = a.offsetTop + a.offsetHeight; rest = a.offsetHeight;
    if (instant || still) { T = tT; B = tB; vT = vB = 0; }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  // while closed only Home shows, so the marker hides when you're on another page
  const syncPill = () => pill.classList.toggle("away", !bar.classList.contains("open") && current !== "home");

  // ---------- pages ----------
  // Experience, Projects and Contact live on the computer in the room, so they share the home section
  const inRoom = ["experience", "projects", "contact"], sectionFor = (n) => (inRoom.includes(n) ? "home" : n);
  let current = "";
  function show(name, first) {
    if (name !== current) {
      const prev = sectionFor(current);
      current = name;
      document.body.dataset.page = sectionFor(name);
      const a = links[pages.indexOf(name)];
      links.forEach((l) => (l === a ? l.setAttribute("aria-current", "page") : l.removeAttribute("aria-current")));
      moveTo(a, first);
      if (prev !== sectionFor(name)) sections.forEach((s) => {
        const on = s.dataset.page === sectionFor(name);
        s.hidden = !on;
        s.classList.remove("in");
        if (on) { s.offsetWidth; s.classList.add("in"); }
      });
      document.title = name === "home" ? "Eitan Krajewski" : `${a.getAttribute("aria-label")} · Eitan Krajewski`;
      scrollTo({ top: 0, behavior: "instant" });
    }
    syncPill();
  }
  const hash = () => location.hash.slice(1);
  const fromHash = () => { const p = hash().split("-")[0]; return pages.includes(p) ? p : "home"; };
  function go(href) {
    history.pushState(null, "", href === "#" ? location.pathname : href);
    dispatchEvent(new HashChangeEvent("hashchange"));
  }

  links.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    if (touch && a === home && !bar.classList.contains("open")) { setOpen(true); return; }
    go(a.getAttribute("href"));
    if (touch) setOpen(false);
    document.getElementById("page").focus({ preventScroll: true });
  }));
  menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    go(a.getAttribute("href"));
    setOpen(false);
  }));
  addEventListener("popstate", () => show(fromHash()));
  addEventListener("roomfocus", (e) => show(inRoom.includes(e.detail) ? e.detail : "home"));
  addEventListener("hashchange", () => show(fromHash()));
  addEventListener("resize", () => moveTo(links[pages.indexOf(current)], true));

  // ---------- light that trails the cursor ----------
  const glow = document.getElementById("glow");
  let gx = innerWidth * 0.3, gy = innerHeight * 0.3, mx = gx, my = gy, graf = 0;
  function drift() {
    gx += (mx - gx) * 0.06; gy += (my - gy) * 0.06;
    glow.style.transform = `translate(${gx.toFixed(1)}px, ${gy.toFixed(1)}px)`;
    graf = Math.abs(mx - gx) + Math.abs(my - gy) > 0.5 ? requestAnimationFrame(drift) : 0;
  }
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; if (!graf && !still) graf = requestAnimationFrame(drift); }, { passive: true });
  drift();

  document.fonts.ready.then(() => moveTo(links[pages.indexOf(current)], true));
  show(fromHash(), true);
})();
