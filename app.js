(() => {
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const ICONS = {
    cube: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
    layers: '<path d="M12 3 2 8l10 5 10-5z"/><path d="M2 13l10 5 10-5M2 17l10 5 10-5"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    doc: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24">${ICONS[k] || ICONS.sparkle}</svg>`;
  const byId = Object.fromEntries(S.items.map((i) => [i.id, i]));
  const state = { cat: "All", q: "", sort: "new", order: S.items.map((i) => i.id), bag: JSON.parse(localStorage.getItem("bag") || "[]") };

  // ---------- static text ----------
  $("#wordmark").textContent = S.name;
  $("#tagline").textContent = S.tagline;
  $("#footName").textContent = `© ${new Date().getFullYear()} ${S.name}`;
  $("#fabInitials").textContent = $("#pieInitials").textContent = S.initials;

  // ---------- grid ----------
  const grid = $("#grid");
  function render() {
    let items = state.order.map((id) => byId[id]);
    if (state.sort === "new") items.sort((a, b) => b.year - a.year);
    if (state.sort === "old") items.sort((a, b) => a.year - b.year);
    if (state.sort === "az") items.sort((a, b) => a.title.localeCompare(b.title));
    grid.innerHTML = items.map((it, n) => `
      <article class="card" data-id="${it.id}" style="--h:${it.hue};animation-delay:${n * 45}ms" tabindex="0">
        <div class="shot"><span class="tag">${it.cat}</span><div class="orb">${svg(it.icon)}</div></div>
        <div class="meta"><div class="t">${it.title}</div><div class="p"><span>${it.price}</span>${it.was ? `<s>${it.was}</s>` : ""}</div></div>
      </article>`).join("");
    filter();
  }
  const matches = (it, q) => !q || [it.title, it.cat, it.blurb, ...it.tags].join(" ").toLowerCase().includes(q.toLowerCase());
  function filter() {
    let shown = 0;
    grid.querySelectorAll(".card").forEach((c) => {
      const it = byId[c.dataset.id];
      const ok = (state.cat === "All" || it.cat === state.cat) && matches(it, state.q);
      c.classList.toggle("hide", !ok);
      shown += ok;
    });
    $("#empty").hidden = shown > 0;
  }
  grid.addEventListener("click", (e) => { const c = e.target.closest(".card"); if (c) openItem(c.dataset.id); });
  grid.addEventListener("keydown", (e) => { const c = e.target.closest(".card"); if (c && e.key === "Enter") openItem(c.dataset.id); });
  grid.addEventListener("pointermove", (e) => {
    const c = e.target.closest(".card"); if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  });

  // ---------- categories / sort / shuffle / density ----------
  const cats = ["All", ...new Set(S.items.map((i) => i.cat))];
  const catMenu = $("#catMenu");
  catMenu.innerHTML = cats.map((c) => `<button data-cat="${c}">${c === "All" ? "All Items" : c}</button>`).join("");
  function setCat(c) {
    state.cat = c;
    $("#catBtn").textContent = c === "All" ? "All Items" : c;
    catMenu.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.cat === c));
    filter();
  }
  catMenu.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { setCat(b.dataset.cat); closeMenus(); } });
  $("#sortMenu").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { state.sort = b.dataset.sort; $("#sortBtn").textContent = `Sort: ${b.textContent}`; closeMenus(); render(); } });
  const toggleMenu = (m) => (e) => { e.stopPropagation(); const open = m.classList.contains("open"); closeMenus(); m.classList.toggle("open", !open); };
  $("#catBtn").addEventListener("click", toggleMenu(catMenu));
  $("#sortBtn").addEventListener("click", toggleMenu($("#sortMenu")));
  const closeMenus = () => document.querySelectorAll(".menu.open").forEach((m) => m.classList.remove("open"));
  document.addEventListener("click", closeMenus);

  $("#shuffle").addEventListener("click", () => {
    state.order.sort(() => Math.random() - 0.5);
    state.sort = "none"; $("#sortBtn").textContent = "Sort";
    render();
  });
  const density = $("#density");
  density.addEventListener("input", () => {
    document.documentElement.style.setProperty("--cols", density.value);
    $("#densityVal").textContent = density.value;
  });

  // ---------- expanding search with blur ----------
  const search = $("#search"), q = $("#q"), results = $("#results"), veil = $("#veil");
  let sel = 0;
  function openSearch() {
    search.classList.add("open"); document.body.classList.add("searching"); veil.classList.add("on");
    setTimeout(() => q.focus(), 60); renderResults();
  }
  function closeSearch() {
    search.classList.remove("open"); document.body.classList.remove("searching");
    results.classList.remove("open");
    if (!$(".drawer.open") && !$("#pie.open")) veil.classList.remove("on");
    q.blur();
  }
  function renderResults() {
    const r = q.value.trim(); const list = S.items.filter((it) => matches(it, r)).slice(0, 8);
    sel = Math.min(sel, Math.max(0, list.length - 1));
    results.innerHTML = list.length ? list.map((it, n) => `
      <button data-id="${it.id}" class="${n === sel ? "sel" : ""}" style="--h:${it.hue}"><span class="mini"></span><span>${it.title}<small>${it.cat} · ${it.price}</small></span></button>`).join("")
      : `<div class="none">No results for “${r}”</div>`;
    results.classList.add("open");
  }
  search.addEventListener("click", (e) => { e.stopPropagation(); if (!search.classList.contains("open")) openSearch(); });
  search.addEventListener("submit", (e) => { e.preventDefault(); const b = results.querySelector("button.sel"); if (b) { closeSearch(); openItem(b.dataset.id); } });
  q.addEventListener("input", () => { sel = 0; if (state.cat !== "All") setCat("All"); state.q = q.value.trim(); filter(); renderResults(); });
  q.addEventListener("keydown", (e) => {
    const n = results.querySelectorAll("button").length;
    if (e.key === "ArrowDown") { sel = (sel + 1) % n; renderResults(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = (sel - 1 + n) % n; renderResults(); e.preventDefault(); }
  });
  results.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { closeSearch(); openItem(b.dataset.id); } });

  // ---------- drawers ----------
  const drawer = $("#drawer"), bag = $("#bag");
  const closeBtn = '<button class="pill icon close" data-close title="Close">✕</button>';
  function openDrawer(el, html) {
    closeDrawers(true);
    el.innerHTML = closeBtn + html; el.classList.add("open"); el.setAttribute("aria-hidden", "false"); veil.classList.add("on");
  }
  function closeDrawers(keepVeil) {
    document.querySelectorAll(".drawer.open").forEach((d) => { d.classList.remove("open"); d.setAttribute("aria-hidden", "true"); });
    if (!keepVeil && !search.classList.contains("open")) veil.classList.remove("on");
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeDrawers(); });

  function openItem(id) {
    const it = byId[id];
    const inBag = state.bag.includes(id);
    openDrawer(drawer, `
      <div class="cat">${it.cat} · ${it.year}</div>
      <h2>${it.title}</h2>
      <div class="price"><span>${it.price}</span>${it.was ? `<s>${it.was}</s>` : ""}</div>
      <div class="shot" style="--h:${it.hue}"><div class="orb">${svg(it.icon)}</div></div>
      <p>${it.blurb}</p>
      <ul>${it.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
      <div class="chips">${it.tags.map((t) => `<span>${t}</span>`).join("")}</div>
      <button class="cta" data-add="${id}">${inBag ? "In your bag ✓" : "Add to bag"}</button>
      ${it.link ? `<a href="${it.link}" target="_blank" rel="noopener"><button class="cta ghost">View live ↗</button></a>` : ""}`);
  }
  drawer.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]"); if (!b) return;
    const id = b.dataset.add;
    if (!state.bag.includes(id)) { state.bag.push(id); saveBag(); toast(`Added “${byId[id].title}” to your bag`); }
    b.textContent = "In your bag ✓";
  });
  function saveBag() {
    localStorage.setItem("bag", JSON.stringify(state.bag));
    const c = $("#bagCount"); c.textContent = state.bag.length;
    c.classList.add("bump"); setTimeout(() => c.classList.remove("bump"), 250);
  }
  function openBag() {
    const rows = state.bag.map((id) => byId[id]).filter(Boolean);
    const body = rows.map((it) => `<div class="bag-row" style="--h:${it.hue}"><span class="mini"></span><span>${it.title}<br><small style="color:var(--muted)">${it.cat}</small></span><button data-rm="${it.id}">Remove</button></div>`).join("");
    const subject = encodeURIComponent("Let's work together");
    const mailBody = encodeURIComponent(`Hi ${S.name.split(" ")[0]},\n\nI'd like to check out:\n${rows.map((r) => "• " + r.title).join("\n")}\n`);
    openDrawer(bag, `
      <div class="cat">Your bag</div><h2>${rows.length} item${rows.length === 1 ? "" : "s"}</h2>
      ${body || '<p style="color:var(--muted)">Your bag is empty. Browse the catalog and add what you like.</p>'}
      ${rows.length ? `<a href="mailto:${S.email}?subject=${subject}&body=${mailBody}"><button class="cta">Checkout → Get in touch</button></a>` : ""}`);
  }
  bag.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rm]"); if (!b) return;
    state.bag = state.bag.filter((x) => x !== b.dataset.rm); saveBag(); openBag();
  });
  $("#bagBtn").addEventListener("click", openBag);
  $("#bagCount").textContent = state.bag.length;

  function openAbout() {
    openDrawer(drawer, `
      <div class="cat">About</div><h2>${S.name}</h2>
      <div class="shot" style="--h:150"><div class="orb" style="font-weight:800;font-size:28px;color:#fff">${S.initials}</div></div>
      <p>${S.tagline}. This site is a shop — every project, role and skill is a product. Browse, add what you like to your bag, and check out to get in touch.</p>`);
  }
  function openContact() {
    openDrawer(drawer, `
      <div class="cat">Contact</div><h2>Say hello</h2>
      <p>The fastest way to reach me is email.</p>
      <a href="mailto:${S.email}"><button class="cta">${S.email}</button></a>
      ${S.links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener"><button class="cta ghost">${l.label} ↗</button></a>`).join("")}`);
  }

  // ---------- Sims-style pie menu ----------
  const pie = $("#pie");
  const PIE = [
    { label: "About", run: openAbout },
    { label: "Experience", run: () => { setCat("Experience"); scrollToGrid(); } },
    { label: "Projects", run: () => { setCat("Projects"); scrollToGrid(); } },
    { label: "Skills", run: () => { setCat("Skills"); scrollToGrid(); } },
    { label: "Resume", run: () => openItem("resume") },
    { label: "Contact", run: openContact },
    { label: "View Bag", run: openBag },
    { label: "Browse All", run: () => { setCat("All"); scrollToGrid(); } },
  ];
  const R = 128;
  PIE.forEach((p, i) => {
    const a = (i / PIE.length) * Math.PI * 2 - Math.PI / 2;
    const b = document.createElement("button");
    b.className = "pie-item"; b.textContent = p.label;
    b.style.setProperty("--x", `${Math.cos(a) * R * 1.25}px`);
    b.style.setProperty("--y", `${Math.sin(a) * R}px`);
    b.style.setProperty("--i", i);
    b.addEventListener("click", (e) => { e.stopPropagation(); closePie(); p.run(); });
    pie.appendChild(b);
  });
  function openPie(x, y) {
    closeSearch(); closeMenus();
    const mx = 210, my = 170;
    x = Math.min(Math.max(x, mx), innerWidth - mx); y = Math.min(Math.max(y, my), innerHeight - my);
    pie.style.left = `${x}px`; pie.style.top = `${y}px`;
    pie.classList.add("open"); pie.setAttribute("aria-hidden", "false"); veil.classList.add("on");
    setTimeout(() => pie.querySelector(".pie-item").focus({ preventScroll: true }), 200);
  }
  function closePie() {
    pie.classList.remove("open"); pie.setAttribute("aria-hidden", "true");
    if (!$(".drawer.open")) veil.classList.remove("on");
  }
  const scrollToGrid = () => grid.scrollIntoView({ behavior: "smooth", block: "start" });
  document.addEventListener("contextmenu", (e) => { if (e.target.closest("input,a")) return; e.preventDefault(); openPie(e.clientX, e.clientY); });
  $("#fab").addEventListener("click", (e) => { e.stopPropagation(); pie.classList.contains("open") ? closePie() : openPie(innerWidth / 2, innerHeight / 2); });
  veil.addEventListener("click", () => { closePie(); closeSearch(); closeDrawers(); });

  // ---------- keyboard ----------
  document.addEventListener("keydown", (e) => {
    const typing = e.target.matches("input, textarea");
    if (e.key === "Escape") { closePie(); closeSearch(); closeDrawers(); closeMenus(); }
    if (typing) return;
    if (e.key === "/" ) { e.preventDefault(); openSearch(); }
    if (e.key.toLowerCase() === "m") pie.classList.contains("open") ? closePie() : openPie(innerWidth / 2, innerHeight / 2);
  });

  let tt;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2200); }

  render();
})();
