(() => {
  const apps = [...document.querySelectorAll(".tb-app")];
  const indicator = document.getElementById("indicator");
  const tooltip = document.getElementById("tooltip");
  const ttText = tooltip.querySelector(".tt-text");

  // sliding liquid indicator: stretches toward the target, then settles
  function moveIndicator(btn, animate = true) {
    const x = btn.offsetLeft;
    const from = parseFloat(indicator.dataset.x || x);
    const w = btn.offsetWidth;
    if (!animate) { indicator.style.transition = "none"; }
    if (animate && from !== x) {
      indicator.classList.add("stretch");
      indicator.style.width = `${w + Math.abs(x - from) * 0.35}px`;
      indicator.style.transform = `translateX(${Math.min(x, from) + (x > from ? Math.abs(x - from) * 0.65 : 0)}px)`;
      setTimeout(() => {
        indicator.classList.remove("stretch");
        indicator.style.width = `${w}px`;
        indicator.style.transform = `translateX(${x}px)`;
      }, 160);
    } else {
      indicator.style.width = `${w}px`;
      indicator.style.transform = `translateX(${x}px)`;
    }
    indicator.dataset.x = x;
    if (!animate) requestAnimationFrame(() => (indicator.style.transition = ""));
  }

  apps.forEach((btn) => {
    btn.addEventListener("click", () => {
      apps.forEach((b) => b.classList.toggle("active", b === btn));
      moveIndicator(btn);
    });
    btn.addEventListener("mouseenter", () => {
      const r = btn.getBoundingClientRect();
      ttText.textContent = btn.dataset.label;
      tooltip.style.left = `${r.left + r.width / 2}px`;
      tooltip.style.top = `${r.top - 46}px`;
      tooltip.classList.add("show");
    });
    btn.addEventListener("mouseleave", () => tooltip.classList.remove("show"));
  });

  // dock-style magnification
  const bar = document.getElementById("apps");
  bar.addEventListener("mousemove", (e) => {
    apps.forEach((b) => {
      const r = b.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      const s = 1 + Math.max(0, 1 - d / 110) * 0.28;
      b.style.transform = `scale(${s}) translateY(${-(s - 1) * 14}px)`;
    });
  });
  bar.addEventListener("mouseleave", () => apps.forEach((b) => (b.style.transform = "")));

  // keyboard: arrow keys move between apps
  document.addEventListener("keydown", (e) => {
    const i = apps.findIndex((b) => b.classList.contains("active"));
    if (e.key === "ArrowRight") apps[(i + 1) % apps.length].click();
    if (e.key === "ArrowLeft") apps[(i - 1 + apps.length) % apps.length].click();
  });

  const clock = document.getElementById("clock");
  const tick = () => (clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  tick(); setInterval(tick, 10_000);

  // ---------- liquid glass refraction ----------
  // Builds a displacement map shaped like the element (rounded rect) so the
  // backdrop bends along the rim like a thick glass lens.
  const defs = document.querySelector("svg.defs");
  const NS = "http://www.w3.org/2000/svg";
  let fid = 0;
  function liquify(fx, { bezel = 0.42, strength = 80 } = {}) {
    const host = fx.parentElement;
    const w = Math.round(host.offsetWidth), h = Math.round(host.offsetHeight);
    if (!w || !h) return;
    const r = Math.min(parseFloat(getComputedStyle(host).borderRadius) || 0, h / 2, w / 2);
    const band = Math.max(6, Math.min(w, h) * bezel);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d"), img = ctx.createImageData(w, h), d = img.data;
    const hx = w / 2 - r, hy = h / 2 - r;
    const sdf = (x, y) => {
      const qx = Math.abs(x - w / 2) - hx, qy = Math.abs(y - h / 2) - hy;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + 0.5, py = y + 0.5, dist = -sdf(px, py);
      let dx = 0, dy = 0;
      if (dist > 0 && dist < band) {
        const nx = sdf(px + 1, py) - sdf(px - 1, py), ny = sdf(px, py + 1) - sdf(px, py - 1);
        const len = Math.hypot(nx, ny) || 1;
        const t = 1 - dist / band, mag = t * t * (3 - 2 * t); // smoothstep falloff toward the center
        dx = (-nx / len) * mag; dy = (-ny / len) * mag;
      }
      const i = (y * w + x) * 4;
      d[i] = 128 + dx * 127; d[i + 1] = 128 + dy * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const id = fx.dataset.fid || `lg-${fid++}`; fx.dataset.fid = id;
    defs.querySelector(`#${id}`)?.remove();
    const f = document.createElementNS(NS, "filter");
    f.setAttribute("id", id); f.setAttribute("x", "0"); f.setAttribute("y", "0");
    f.setAttribute("width", w); f.setAttribute("height", h); f.setAttribute("filterUnits", "userSpaceOnUse");
    f.setAttribute("color-interpolation-filters", "sRGB");
    f.innerHTML = `
      <feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="map" preserveAspectRatio="none"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="blur"/>
      <feDisplacementMap in="blur" in2="map" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/>`;
    defs.appendChild(f);
    fx.style.backdropFilter = `url(#${id}) saturate(130%) brightness(1.04)`;
  }
  const taskbarFx = document.querySelector(".taskbar > .glass-fx");
  const ttFx = tooltip.querySelector(".glass-fx");
  apps.forEach((b) => b.addEventListener("mouseenter", () => requestAnimationFrame(() => liquify(ttFx, { bezel: 0.5, strength: 18 }))));

  const layout = () => { moveIndicator(document.querySelector(".tb-app.active"), false); liquify(taskbarFx); };
  addEventListener("load", layout);
  addEventListener("resize", layout);
})();
