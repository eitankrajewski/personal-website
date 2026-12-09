// Quiet mechanical tick for crossing tabs; a lower "thock" for choosing one.
(() => {
  let ctx, noise, last = 0;
  const unlock = () => {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.03, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.0025));
    }
  };
  ["pointerdown", "keydown", "contextmenu", "touchstart"].forEach((t) => addEventListener(t, unlock, { capture: true, passive: true }));

  window.tick = (strong = false) => {
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (!strong && now - last < 0.025) return;
    last = now;
    const src = ctx.createBufferSource(); src.buffer = noise;
    const band = ctx.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = strong ? 1600 : 3800; band.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.value = strong ? 0.22 : 0.12;
    src.connect(band).connect(g).connect(ctx.destination);
    src.start(now);
    const osc = ctx.createOscillator(), og = ctx.createGain();
    osc.frequency.setValueAtTime(strong ? 420 : 1900, now);
    osc.frequency.exponentialRampToValueAtTime(strong ? 180 : 1200, now + 0.03);
    og.gain.setValueAtTime(strong ? 0.08 : 0.025, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + (strong ? 0.06 : 0.025));
    osc.connect(og).connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.07);
  };
})();
