(() => {
  // typefaces to try; tracking and weight are tuned per face so each looks its best at display size
  const FONTS = [
    { name: "Inter", stack: 'Inter, "Helvetica Neue", Arial, sans-serif', track: "-.035em", weight: 500 },
    { name: "Geist", stack: 'Geist, "Helvetica Neue", Arial, sans-serif', track: "-.045em", weight: 400 },
    { name: "Instrument Serif", stack: '"Instrument Serif", Georgia, serif', track: "-.015em", weight: 400 },
    { name: "Fraunces", stack: 'Fraunces, Georgia, serif', track: "-.03em", weight: 300 },
    { name: "Space Grotesk", stack: '"Space Grotesk", Arial, sans-serif', track: "-.04em", weight: 500 },
    { name: "IBM Plex Mono", stack: '"IBM Plex Mono", ui-monospace, monospace', track: "-.06em", weight: 400 },
  ];
  const root = document.documentElement, nameEl = document.getElementById("fontName");
  let fi = Math.max(0, FONTS.findIndex((f) => f.name === localStorage.getItem("font")));

  function apply() {
    const f = FONTS[fi];
    root.style.setProperty("--font", f.stack);
    root.style.setProperty("--track", f.track);
    root.style.setProperty("--display-weight", f.weight);
    nameEl.textContent = f.name;
    localStorage.setItem("font", f.name);
    dispatchEvent(new Event("fontchange"));
  }
  const next = () => { fi = (fi + 1) % FONTS.length; apply(); swapTitle(); };
  document.getElementById("fontSwitch").addEventListener("click", next);
  addEventListener("keydown", (e) => {
    if ((e.key === "f" || e.key === "F") && !e.metaKey && !e.ctrlKey && !e.altKey && !document.body.classList.contains("pie-open")) next();
  });
  apply();

  // the page title follows the selected tab
  const title = document.getElementById("secTitle"), index = document.getElementById("secIndex");
  function swapTitle() { title.classList.remove("swap"); title.offsetWidth; title.classList.add("swap"); }
  addEventListener("tabchange", (e) => {
    if (title.textContent === e.detail.name) return;
    title.textContent = e.detail.name;
    index.textContent = String(e.detail.index + 1).padStart(2, "0");
    swapTitle();
  });
})();
