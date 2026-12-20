// Builds an SVG displacement filter that bends the backdrop near a shape's edges, like thick glass.
// The map is the gradient of a blurred mask of the shape, so it works for any outline.
window.liquidFilter = (d, W, H, id, { blur = 7, scale = 46, rule = "nonzero" } = {}) => {
  W = Math.ceil(W); H = Math.ceil(H);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.fillStyle = "#fff"; g.fill(new Path2D(d), rule);
  const mask = g.getImageData(0, 0, W, H).data;
  const b = document.createElement("canvas"); b.width = W; b.height = H;
  const bg = b.getContext("2d");
  bg.fillStyle = "#000"; bg.fillRect(0, 0, W, H); bg.filter = `blur(${blur}px)`; bg.drawImage(c, 0, 0);
  const v = bg.getImageData(0, 0, W, H).data;
  const at = (x, y) => v[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4];
  const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
  let max = 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!mask[i * 4]) continue;
    gx[i] = at(x + 1, y) - at(x - 1, y); gy[i] = at(x, y + 1) - at(x, y - 1);
    max = Math.max(max, Math.abs(gx[i]), Math.abs(gy[i]));
  }
  const out = g.createImageData(W, H), o = out.data;
  for (let i = 0; i < W * H; i++) { o[i * 4] = 128 + (gx[i] / max) * 127; o[i * 4 + 1] = 128 + (gy[i] / max) * 127; o[i * 4 + 2] = 128; o[i * 4 + 3] = 255; }
  g.putImageData(out, 0, 0);
  const f = document.createElementNS("http://www.w3.org/2000/svg", "filter");
  f.id = id;
  for (const [k, val] of Object.entries({ x: 0, y: 0, width: W, height: H, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, val);
  f.innerHTML = `<feImage href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="map"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="soft"/>
    <feDisplacementMap in="soft" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>`;
  document.querySelector("svg.defs defs").appendChild(f);
  return id;
};
