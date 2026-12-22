(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ROUTES = ["home", "work", "about"];
  const TITLES = { home: "Eitan Krajewski", work: "Work · Eitan Krajewski", about: "About · Eitan Krajewski" };

  /* ---------- sliding indicators ---------- */
  function slide(ind, el) {
    if (!ind || !el) return;
    ind.style.width = el.offsetWidth + "px";
    ind.style.transform = `translateX(${el.offsetLeft}px)`;
  }
  const nav = $("#nav"), navInd = $(".nav-ind", nav);

  /* ---------- router ---------- */
  let current = null;
  function parse() {
    const [r, sub] = location.hash.slice(1).split("/");
    return { route: ROUTES.includes(r) ? r : "home", sub };
  }
  function render(first) {
    const { route, sub } = parse();
    const change = route !== current;
    const swap = () => {
      $$(".view").forEach((v) => {
        const on = v.dataset.view === route;
        v.hidden = !on;
        v.classList.toggle("enter", on && change && !first);
      });
      $$("a[data-route]", nav).forEach((a) => a.dataset.route === route ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
      slide(navInd, $(`a[data-route="${route}"]`, nav));
      document.title = TITLES[route];
      if (route === "work") requestAnimationFrame(() => slide($(".seg-ind"), $(".seg [aria-pressed=true]")));
    };
    if (change && !first && document.startViewTransition && !reduce) document.startViewTransition(swap);
    else swap();
    $$(".view:not([hidden]) .bento > *, .view:not([hidden]) .entries > *").forEach((el, i) => el.style.setProperty("--i", i));
    current = route;
    if (sub) {
      const el = document.getElementById(sub);
      if (el) {
        if (el.tagName === "DETAILS") { setFilter("all"); el.open = true; }
        requestAnimationFrame(() => setTimeout(() => {
          el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
          el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
        }, change ? 120 : 0));
      }
    } else if (change && !first) scrollTo({ top: 0, behavior: "instant" });
  }
  addEventListener("hashchange", () => render(false));
  addEventListener("resize", () => {
    slide(navInd, $("a[aria-current]", nav));
    slide($(".seg-ind"), $(".seg [aria-pressed=true]"));
  });
  document.fonts?.ready.then(() => slide(navInd, $("a[aria-current]", nav)));
  new ResizeObserver(() => slide(navInd, $("a[aria-current]", nav))).observe(nav);

  /* ---------- work filter ---------- */
  const segBtns = $$(".seg button");
  function setFilter(f) {
    segBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === f)));
    slide($(".seg-ind"), segBtns.find((b) => b.dataset.filter === f));
    $$(".entry").forEach((e, i) => {
      const show = f === "all" || e.dataset.kind === f;
      e.classList.toggle("out", !show);
      if (show && !reduce) { e.style.animation = "none"; void e.offsetWidth; e.style.animation = `rise .55s var(--ease) both ${i * 30}ms`; }
    });
  }
  segBtns.forEach((b) => b.addEventListener("click", () => setFilter(b.dataset.filter)));

  /* ---------- copy ---------- */
  const toast = $("#toast");
  let tt;
  function say(text) {
    toast.textContent = text; toast.classList.add("show");
    clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 1800);
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); say("Email copied"); }
    catch { location.href = "mailto:" + b.dataset.copy; }
  });

  /* ---------- card cursor light ---------- */
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest?.(".card");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", e.clientX - r.left + "px");
    c.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });

  /* ---------- prefetch the room on intent ---------- */
  let prefetched = false;
  const prefetch = () => {
    if (prefetched) return; prefetched = true;
    ["room.html", "room.js", "styles.css", "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js"].forEach((href) => {
      const l = document.createElement("link"); l.rel = "prefetch"; l.href = href; document.head.appendChild(l);
    });
  };
  $$("[data-prefetch-room]").forEach((a) => { a.addEventListener("pointerenter", prefetch); a.addEventListener("focus", prefetch); a.addEventListener("touchstart", prefetch, { passive: true }); });

  /* ---------- albums ---------- */
  const ALBUMS = [
    { img: "assets/aphex.jpg", title: "Selected Ambient Works 85–92", artist: "Aphex Twin" },
    { img: "assets/ear.jpg", title: "The Most Dear and The Future", artist: "EAR" },
    { img: "assets/charli.jpg", title: "Music Fashion and Film", artist: "Charli XCX" },
    { img: "assets/anarchy.jpg", title: "Anarchy", artist: "Pretty Sick" },
  ];
  const now = $("#nowCard"), cover = $("#nowCover"), bg = $("#nowBg"), meta = $(".now-meta", now);
  const waveEl = $("#nowWave"), svg = $("svg", waveEl), done = $("#nowDone"), rest = $("#nowRest"), knob = $("#nowKnob");
  const elT = $("#nowEl"), remT = $("#nowRem"), shuf = $("#nowShuf");
  const DUR = 30000;
  let idx = 0, playing = !reduce, t0 = performance.now(), elapsed = 0, lastSec = -1;
  const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function show(i) {
    idx = (i + ALBUMS.length) % ALBUMS.length;
    const a = ALBUMS[idx];
    [cover, bg, meta].forEach((el) => el.classList.add("swap"));
    setTimeout(() => {
      cover.src = bg.src = a.img; $("#nowTitle").textContent = a.title; $("#nowArtist").textContent = a.artist;
      [cover, bg, meta].forEach((el) => el.classList.remove("swap"));
    }, reduce ? 0 : 260);
    t0 = performance.now(); elapsed = 0;
  }
  const step = (d) => {
    if (d > 0 && shuf.getAttribute("aria-pressed") === "true") show(idx + 1 + Math.floor(Math.random() * (ALBUMS.length - 1)));
    else show(idx + d);
  };
  function setPlaying(p) {
    playing = p; now.classList.toggle("paused", !p);
    $("#nowPlay").setAttribute("aria-label", p ? "Pause" : "Play");
    if (p) t0 = performance.now() - elapsed;
  }
  $("#nowPrev").onclick = () => show(idx - 1);
  $("#nowNext").onclick = () => step(1);
  $("#nowPlay").onclick = () => setPlaying(!playing);
  shuf.onclick = () => shuf.setAttribute("aria-pressed", shuf.getAttribute("aria-pressed") !== "true");
  setPlaying(playing);

  /* liquid scrubber: the line swells into a crest under the playhead */
  let sw = 0, sh = 0, crest = 1;
  function draw(p) {
    const w = waveEl.clientWidth, h = waveEl.clientHeight;
    if (!w) return;
    if (w !== sw || h !== sh) { sw = w; sh = h; svg.setAttribute("viewBox", `0 0 ${w} ${h}`); }
    const pad = 8, kx = pad + (w - pad * 2) * p, base = h - 8, amp = (h - 18) * crest, sig = Math.max(26, w * .09);
    const y = (x) => base - amp * Math.exp(-((x - kx) ** 2) / (2 * sig * sig));
    const seg = (x0, x1) => {
      if (x1 - x0 < .5) return "";
      const n = Math.max(2, Math.ceil((x1 - x0) / 4));
      let d = `M${x0.toFixed(1)} ${y(x0).toFixed(1)}`;
      for (let k = 1; k <= n; k++) { const x = x0 + (x1 - x0) * k / n; d += `L${x.toFixed(1)} ${y(x).toFixed(1)}`; }
      return d;
    };
    done.setAttribute("d", seg(pad, kx)); rest.setAttribute("d", seg(kx, w - pad));
    knob.style.transform = `translate(${kx}px, ${y(kx)}px)`;
    const sec = Math.floor(p * DUR / 1000);
    if (sec !== lastSec) { lastSec = sec; elT.textContent = fmt(p * DUR); remT.textContent = "-" + fmt(DUR - p * DUR); waveEl.setAttribute("aria-valuenow", Math.round(p * 100)); }
  }
  const seek = (e) => { const r = waveEl.getBoundingClientRect(); elapsed = Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)) * DUR; t0 = performance.now() - elapsed; draw(elapsed / DUR); };
  waveEl.addEventListener("pointerdown", (e) => { waveEl.setPointerCapture(e.pointerId); waveEl.classList.add("drag"); seek(e); });
  waveEl.addEventListener("pointermove", (e) => { if (waveEl.classList.contains("drag")) seek(e); });
  waveEl.addEventListener("pointerup", () => waveEl.classList.remove("drag"));
  waveEl.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
    e.preventDefault(); elapsed = Math.min(DUR - 1, Math.max(0, elapsed + d * 2000)); t0 = performance.now() - elapsed; draw(elapsed / DUR);
  });
  (function tick(t) {
    const visible = !now.closest("[hidden]");
    if (playing && visible) {
      elapsed = t - t0;
      if (elapsed >= DUR) { step(1); elapsed = 0; }
    } else if (playing) t0 = t - elapsed;
    const target = playing ? 1 : .35;
    crest += (target - crest) * .08;
    if (visible) draw(Math.min(1, elapsed / DUR));
    requestAnimationFrame(tick);
  })(performance.now());

  const covers = $("#covers");
  covers.innerHTML = ALBUMS.map((a, i) => `<li><button type="button" data-album="${i}"><img src="${a.img}" alt="" width="512" height="512" loading="lazy" /><b>${a.title}</b><small>${a.artist}</small></button></li>`).join("");
  covers.addEventListener("click", (e) => {
    const b = e.target.closest("[data-album]"); if (!b) return;
    show(+b.dataset.album); setPlaying(true); location.hash = "home";
    say(`Now playing: ${ALBUMS[+b.dataset.album].title}`);
  });

  /* ---------- robot field: respect reduced motion ---------- */
  if (reduce) $$(".field svg").forEach((s) => s.pauseAnimations?.());

  /* ---------- theme ---------- */
  const root = document.documentElement, themeBtn = $("#themeBtn");
  const syncThemeUI = () => {
    const dark = root.dataset.theme === "dark";
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    $('meta[name="theme-color"]').content = dark ? "#0a0a0b" : "#ffffff";
  };
  const applyTheme = (t, from) => {
    const set = () => { root.dataset.theme = t; syncThemeUI(); };
    if (!document.startViewTransition || reduce || !from) return set();
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty("--vx", x + "px"); root.style.setProperty("--vy", y + "px");
    root.style.setProperty("--vr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
    root.classList.add("theme-vt");
    document.startViewTransition(set).finished.finally(() => root.classList.remove("theme-vt"));
  };
  themeBtn.addEventListener("click", () => {
    const t = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", t); } catch (e) {}
    applyTheme(t, themeBtn);
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    let saved = null; try { saved = localStorage.getItem("theme"); } catch (_) {}
    if (!saved) applyTheme(e.matches ? "dark" : "light");
  });
  syncThemeUI();

  document.documentElement.classList.add("no-anim");
  render(true);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove("no-anim")));
})();

{
  const top = document.querySelector(".top");
  const onScroll = () => top.classList.toggle("stuck", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
