(() => {
  const NAME = "Eitan Krajewski";
  const FINAL = { family: "Fraunces", scale: 1 };
  // display faces the letters flicker through while being typed; scale evens out their visual size
  const WILD = [
    { family: "Bungee Shade", scale: 0.78 },
    { family: "Monoton", scale: 0.82 },
    { family: "Rubik Glitch", scale: 0.86 },
    { family: "Press Start 2P", scale: 0.6 },
    { family: "UnifrakturMaguntia", scale: 1.02 },
    { family: "Major Mono Display", scale: 0.86 },
    { family: "Bodoni Moda", scale: 1, style: "italic" },
    { family: "Syne", scale: 0.92, weight: 800 },
    { family: "Silkscreen", scale: 0.84 },
    { family: "Libre Barcode 39 Text", scale: 1.25 },
    { family: "Rubik Mono One", scale: 0.8 },
    { family: "Instrument Serif", scale: 1.08, style: "italic" },
    { family: "IBM Plex Mono", scale: 0.9, weight: 500 },
    { family: "Space Grotesk", scale: 0.92, weight: 600 },
  ];
  const TYPE_MS = 120, DELETE_MS = 55, FLICKERS = 6, FLICKER_MS = 42, HOLD_MS = 2400, GAP_MS = 650;

  const title = document.getElementById("secTitle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const setFace = (el, f) => {
    el.style.fontFamily = `"${f.family}", ${f === FINAL ? "Georgia, serif" : "var(--display)"}`;
    el.style.fontSize = `${f.scale}em`;
    el.style.fontStyle = f.style || "normal";
    el.style.fontWeight = f.weight || "";
    el.classList.toggle("wild", f !== FINAL);
  };
  const fontsReady = Promise.race([
    Promise.all([FINAL, ...WILD].map((f) => document.fonts.load(`${f.style || ""} ${f.weight || 400} 40px "${f.family}"`, NAME))),
    sleep(1500),
  ]);

  let run = 0;
  async function typewriter(id) {
    title.innerHTML = '<span class="tw" aria-hidden="true"></span><span class="caret" aria-hidden="true"></span>';
    const tw = title.firstChild;
    if (reduced) { tw.textContent = NAME; return; }
    await fontsReady;
    let last = -1;
    const pick = () => { let i; do i = Math.floor(Math.random() * WILD.length); while (i === last); last = i; return WILD[i]; };
    while (id === run) {
      title.classList.add("typing");
      for (const ch of NAME) {
        if (id !== run) return;
        const span = document.createElement("span");
        span.className = "tw-ch"; span.textContent = ch;
        setFace(span, FINAL);
        tw.appendChild(span);
        span.style.width = `${span.getBoundingClientRect().width}px`;
        if (ch !== " ") {
          for (let n = 0; n < FLICKERS; n++) setTimeout(() => setFace(span, pick()), n * FLICKER_MS);
          setTimeout(() => setFace(span, FINAL), FLICKERS * FLICKER_MS);
        }
        await sleep(TYPE_MS);
      }
      title.classList.remove("typing");
      await sleep(HOLD_MS);
      title.classList.add("typing");
      while (tw.lastChild) {
        if (id !== run) return;
        tw.lastChild.remove();
        await sleep(DELETE_MS);
      }
      title.classList.remove("typing");
      await sleep(GAP_MS);
    }
  }

  const TABS = window.TABS, LANDING = TABS[0];
  const stage = title.parentElement, body = document.getElementById("secBody");
  document.querySelector("a.mark").dataset.tab = LANDING;
  document.querySelectorAll(".quicknav a").forEach((a) => { if (!TABS.includes(a.dataset.tab)) a.remove(); });
  const navLinks = [...document.querySelectorAll(".quicknav a, a.mark")];
  function swap(el) { el.classList.remove("swap"); el.offsetWidth; el.classList.add("swap"); }
  function show(name) {
    title.setAttribute("aria-label", name === "Home" ? NAME : name);
    document.title = name === "Home" ? NAME : `${name} · ${NAME}`;
    stage.classList.toggle("home", name === "Home");
    navLinks.forEach((a) => a.toggleAttribute("aria-current", a.dataset.tab === name));
    const id = ++run;
    title.classList.remove("typing");
    if (name === "Home") typewriter(id);
    else { title.textContent = name; swap(title); }
    body.innerHTML = SECTIONS[name] || "";
    swap(body);
    scrollTo(0, 0);
  }

  // each tab has its own address (#about, ...) so back, bookmarks and sharing work
  const fromHash = () => TABS.find((t) => t.toLowerCase() === location.hash.slice(1).toLowerCase()) || LANDING;
  let current = "";
  function route(name, push = true) {
    if (name === current) return;
    current = name;
    if (push) history.pushState(null, "", name === LANDING ? location.pathname + location.search : `#${name.toLowerCase()}`);
    show(name);
  }
  addEventListener("tabchange", (e) => route(e.detail.name));
  addEventListener("popstate", () => route(fromHash(), false));
  addEventListener("hashchange", () => route(fromHash(), false));
  navLinks.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); route(a.dataset.tab); }));
  route(fromHash(), false);
  addEventListener("scroll", () => document.body.classList.toggle("scrolled", scrollY > 8), { passive: true });
})();
