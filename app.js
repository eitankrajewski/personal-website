(() => {
  const nav = document.getElementById("taskbar");
  const row = document.getElementById("row");
  const fx = nav.querySelector(".tb-fx");
  const tint = nav.querySelector(".tb-tint");
  const indicator = document.getElementById("indicator");
  const apps = [...document.querySelectorAll(".tb-app")];
  const sides = [...row.children].filter((el) => !el.classList.contains("tb-apps"));
  const paths = ["shadowPath", "maskPath", "clipPath", "glowPath", "rimPath"].map((id) => document.getElementById(id));
  const defs = document.querySelector("svg.defs defs");

  // ---------- geometry ----------
  const H0 = 44;   // resting height
  const H1 = 84;   // open height at the sides
  const ARCH = 16; // extra rise at the center when open
  const R = H0 / 2;
  let W = 0, H = 0;

  function shape(p) {
    const h = H0 + (H1 - H0) * p, a = ARCH * p, top = H - h;
    return `M${R},${H} L${W - R},${H} A${R},${R} 0 0 0 ${W},${H - R} L${W},${top + R} ` +
      `A${R},${R} 0 0 0 ${W - R},${top} Q${W / 2},${top - 2 * a} ${R},${top} ` +
      `A${R},${R} 0 0 0 0,${top + R} L0,${H - R} A${R},${R} 0 0 0 ${R},${H} Z`;
  }

  // ---------- liquid refraction ----------
  // Displacement map = gradient of a blurred mask of the shape: pixels near the rim
  // sample the backdrop from further inside, like light bending through thick glass.
  const KEYS = [0, 0.25, 0.5, 0.75, 1];
  let filters = [];
  function buildFilters() {
    filters.forEach((id) => document.getElementById(id)?.remove());
    filters = KEYS.map((p, n) => {
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d");
      g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#fff"; g.fill(new Path2D(shape(p)));
      const mask = g.getImageData(0, 0, W, H).data;
      const b = document.createElement("canvas"); b.width = W; b.height = H;
      const bg = b.getContext("2d");
      bg.fillStyle = "#000"; bg.fillRect(0, 0, W, H);
      bg.filter = "blur(7px)"; bg.drawImage(c, 0, 0);
      const v = bg.getImageData(0, 0, W, H).data;
      const out = g.createImageData(W, H), o = out.data;
      const at = (x, y) => v[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4];
      let max = 1;
      const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!mask[i * 4]) continue;
        gx[i] = at(x + 1, y) - at(x - 1, y); gy[i] = at(x, y + 1) - at(x, y - 1);
        max = Math.max(max, Math.abs(gx[i]), Math.abs(gy[i]));
      }
      for (let i = 0; i < W * H; i++) {
        o[i * 4] = 128 + (gx[i] / max) * 127; o[i * 4 + 1] = 128 + (gy[i] / max) * 127; o[i * 4 + 2] = 128; o[i * 4 + 3] = 255;
      }
      g.putImageData(out, 0, 0);
      const id = `lg-${n}`;
      const f = document.createElementNS("http://www.w3.org/2000/svg", "filter");
      f.id = id;
      for (const [k, val] of Object.entries({ x: 0, y: 0, width: W, height: H, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, val);
      f.innerHTML = `<feImage href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="map"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="soft"/>
        <feDisplacementMap in="soft" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/>`;
      defs.appendChild(f);
      return id;
    });
  }

  // ---------- render a frame for openness p ----------
  let p = 0, target = 0, raf = 0, activeFilter = "";
  function draw() {
    const d = shape(p);
    paths.forEach((el) => el.setAttribute("d", d));
    fx.style.clipPath = tint.style.clipPath = `path('${d}')`;
    const f = filters[Math.round(p * (KEYS.length - 1))];
    if (f && f !== activeFilter) {
      activeFilter = f;
      fx.style.backdropFilter = fx.style.webkitBackdropFilter = `url(#${f}) saturate(125%) brightness(1.03)`;
    }
    nav.style.setProperty("--p", p.toFixed(4));
    const sideLift = ((H1 - H0) / 2) * p;
    sides.forEach((el) => el.style.setProperty("--lift", sideLift));
    apps.forEach((el) => {
      const cx = el.offsetLeft + el.parentElement.offsetLeft + el.offsetWidth / 2;
      const u = (cx - W / 2) / (W / 2);
      const lift = p * (18 + ARCH * (1 - u * u));
      el.style.setProperty("--lift", lift);
      if (el.classList.contains("active")) indicator.style.setProperty("--ilift", lift);
    });
  }
  function animate() {
    p += (target - p) * 0.16;
    if (Math.abs(target - p) < 0.002) p = target;
    draw();
    raf = p === target ? 0 : requestAnimationFrame(animate);
  }
  function setOpen(open) {
    target = open ? 1 : 0;
    nav.classList.toggle("open", open);
    if (!raf) raf = requestAnimationFrame(animate);
  }

  let closeT;
  row.addEventListener("mouseenter", () => { clearTimeout(closeT); setOpen(true); });
  nav.addEventListener("mouseenter", () => clearTimeout(closeT));
  nav.addEventListener("mouseleave", () => { closeT = setTimeout(() => setOpen(false), 140); });
  nav.addEventListener("focusin", () => setOpen(true));
  nav.addEventListener("focusout", (e) => { if (!nav.contains(e.relatedTarget)) setOpen(false); });

  // ---------- tabs ----------
  function select(btn) {
    apps.forEach((b) => b.classList.toggle("active", b === btn));
    indicator.style.left = `${btn.offsetLeft + 2}px`;
    draw();
  }
  apps.forEach((b) => b.addEventListener("click", () => select(b)));
  document.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const i = apps.findIndex((b) => b.classList.contains("active"));
    const next = apps[(i + (e.key === "ArrowRight" ? 1 : -1) + apps.length) % apps.length];
    select(next); next.focus();
  });

  const clock = document.getElementById("clock");
  const tick = () => (clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  tick(); setInterval(tick, 10_000);

  function layout() {
    W = Math.ceil(row.offsetWidth); H = nav.offsetHeight;
    nav.style.width = `${W}px`;
    indicator.style.transition = "none";
    indicator.style.left = `${document.querySelector(".tb-app.active").offsetLeft + 2}px`;
    requestAnimationFrame(() => (indicator.style.transition = ""));
    buildFilters(); activeFilter = ""; draw();
  }
  document.fonts.ready.then(layout);
  addEventListener("resize", layout);
})();
