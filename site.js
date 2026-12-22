(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ROUTES = ["home", "work", "about", "contact"];
  const TITLES = { home: "Eitan Krajewski", work: "Work · Eitan Krajewski", about: "About · Eitan Krajewski", contact: "Contact · Eitan Krajewski" };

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
    if (route === "contact" && change) chat.start();
  }
  addEventListener("hashchange", () => render(false));
  addEventListener("resize", () => {
    slide(navInd, $("a[aria-current]", nav));
    slide($(".seg-ind"), $(".seg [aria-pressed=true]"));
  });
  document.fonts?.ready.then(() => slide(navInd, $("a[aria-current]", nav)));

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
  const now = $("#nowCard"), cover = $("#nowCover"), prog = $("#nowProg");
  const DUR = 7000;
  let idx = 0, playing = !reduce, t0 = performance.now(), elapsed = 0;
  function show(i) {
    idx = (i + ALBUMS.length) % ALBUMS.length;
    const a = ALBUMS[idx];
    cover.classList.add("swap");
    setTimeout(() => {
      cover.src = a.img; $("#nowTitle").textContent = a.title; $("#nowArtist").textContent = a.artist;
      cover.classList.remove("swap");
    }, reduce ? 0 : 220);
    t0 = performance.now(); elapsed = 0;
  }
  function setPlaying(p) {
    playing = p; now.classList.toggle("paused", !p);
    $("#nowPlay").setAttribute("aria-label", p ? "Pause" : "Play");
    if (p) t0 = performance.now() - elapsed;
  }
  $("#nowPrev").onclick = () => show(idx - 1);
  $("#nowNext").onclick = () => show(idx + 1);
  $("#nowPlay").onclick = () => setPlaying(!playing);
  setPlaying(playing);
  (function tick(t) {
    if (playing && !now.closest("[hidden]")) {
      elapsed = t - t0;
      if (elapsed >= DUR) show(idx + 1);
      prog.style.transform = `scaleX(${Math.min(1, elapsed / DUR)})`;
    } else if (playing) t0 = t - elapsed;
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

  /* ---------- contact chat ---------- */
  const EMAIL = "ekrajews@andrew.cmu.edu";
  const thread = $("#thread"), form = $("#composer"), input = $("#chatInput"), label = $("#chatLabel");
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  const down = () => thread.scrollTo({ top: thread.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  let lastWho = null;
  function bubble(html, me) {
    if (!me && lastWho !== "e") thread.insertAdjacentHTML("beforeend", `<div class="who">Eitan</div>`);
    const cont = !me && lastWho === "e";
    thread.insertAdjacentHTML("beforeend", `<div class="msg ${me ? "me" : ""} ${cont ? "cont" : ""}">${me ? "" : '<span class="av" aria-hidden="true">ek</span>'}<div class="bubble">${html}</div></div>`);
    lastWho = me ? "m" : "e"; down();
  }
  async function eitan(...lines) {
    input.disabled = true;
    for (const l of lines) {
      thread.insertAdjacentHTML("beforeend", `<div class="msg typing ${lastWho === "e" ? "cont" : ""}"><span class="av" aria-hidden="true">ek</span><div class="bubble" aria-label="typing"><i></i><i></i><i></i></div></div>`);
      down();
      await wait(520 + Math.min(900, l.length * 12));
      thread.querySelector(".typing")?.remove();
      bubble(l, false);
      await wait(160);
    }
    input.disabled = false;
    if (matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true });
  }
  const STEPS = [
    { key: "name", label: "Your name", type: "text", ac: "name" },
    { key: "msg", label: "Your message", type: "text", ac: "off" },
  ];
  const data = {};
  let step = 0, started = false;
  function ask(i) {
    step = i; const s = STEPS[i];
    input.value = ""; input.type = s.type; input.placeholder = s.label; input.autocomplete = s.ac; label.textContent = s.label;
    sync();
  }
  const sync = () => { form.querySelector(".send").disabled = !input.value.trim(); };
  input.addEventListener("input", sync);
  const chat = {
    async start() {
      if (started) return; started = true;
      ask(0); form.classList.remove("done");
      await eitan("want to work together, or just want to say hi?", "send me a message right here 👋 what's your name?");
    },
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = input.value.trim(); if (!v || input.disabled) return;
    data[STEPS[step].key] = v; bubble(esc(v), true); input.value = ""; sync();
    if (step === 0) {
      ask(1);
      await eitan(`nice to meet you, ${esc(v.split(" ")[0])} 🙌`, "what's on your mind?");
    } else {
      thread.insertAdjacentHTML("beforeend", `<span class="receipt">Delivered</span>`);
      form.classList.add("done");
      await eitan("got it. hit send and it opens in your email app, ready to go ✉️");
      const href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Hi from ${data.name}`)}&body=${encodeURIComponent(`${data.msg}\n\n${data.name}`)}`;
      thread.insertAdjacentHTML("beforeend", `<div class="choice"><button type="button" class="btn" id="chatAgain">Start over</button><a class="btn solid" href="${href}">Send email <span aria-hidden="true">↗</span></a></div>`);
      down();
      $("#chatAgain").onclick = () => { thread.innerHTML = ""; lastWho = null; started = false; chat.start(); };
    }
  });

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
