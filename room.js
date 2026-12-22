import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const host = document.getElementById("room");
const section = host.closest("section");
const label = document.getElementById("roomLabel");
const loader = document.getElementById("loader");
const panel = document.getElementById("panel"), panelBody = document.getElementById("panelBody");
const chips = [...document.querySelectorAll(".chips button")];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
const R = (a, b) => a + rand() * (b - a);

// ---------- renderer, camera, light ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
host.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const BG = "#e6e5e2";
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 11, 20);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);

scene.add(new THREE.HemisphereLight("#ffffff", "#bdb8b0", 0.6));
// low sun outside the faceted wall: it pours through the diamond windows onto the floor
const sun = new THREE.DirectionalLight("#fff6ea", 5);
sun.position.set(-9, 5.2, 1.6);
sun.target.position.set(0, 0, -1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 4;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 24 });
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight("#f3f4f7", 0.75);
fill.position.set(6, 4, 7);
scene.add(fill);

// ---------- procedural surfaces (no downloads: everything is painted on canvases at start) ----------
function canvas(S) { const c = document.createElement("canvas"); c.width = c.height = S; return [c, c.getContext("2d")]; }
function wrapped(S, x, y, r, fn) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
    const X = x + dx, Y = y + dy;
    if (X + r > 0 && X - r < S && Y + r > 0 && Y - r < S) fn(X, Y);
  }
}
function mottle(g, S, n, lo, hi, amin, amax) {
  for (let i = 0; i < n; i++) {
    const x = R(0, S), y = R(0, S), r = S * R(lo, hi), a = R(amin, amax), d = rand() < 0.55;
    wrapped(S, x, y, r, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
      gr.addColorStop(0, d ? `rgba(40,38,36,${a})` : `rgba(255,255,255,${a})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2);
    });
  }
}
function dots(g, S, n, rmin, rmax, color) {
  for (let i = 0; i < n; i++) {
    const x = R(0, S), y = R(0, S), r = R(rmin, rmax);
    g.fillStyle = typeof color === "function" ? color() : color;
    wrapped(S, x, y, r, (X, Y) => { g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); });
  }
}
function grain(g, S, amt) {
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rand() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
}
function texture(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return t;
}

// board-formed concrete: plank seams, tie holes, bug holes, cloudy cure
function boardForm() {
  const S = 1024, [c, g] = canvas(S), boards = 8, ties = 4;
  g.fillStyle = "#b9b6b1"; g.fillRect(0, 0, S, S);
  mottle(g, S, 240, 0.02, 0.2, 0.03, 0.09);
  for (let b = 0; b < boards; b++) {
    const y = (b * S) / boards, h = S / boards;
    g.fillStyle = rand() < 0.5 ? `rgba(30,28,26,${R(0.02, 0.06)})` : `rgba(255,255,255,${R(0.02, 0.06)})`;
    g.fillRect(0, y, S, h);
    for (let k = 0; k < 26; k++) { // faint wood grain printed by the planks
      g.fillStyle = `rgba(${rand() < 0.5 ? "20,20,20" : "255,255,255"},${R(0.015, 0.04)})`;
      g.fillRect(R(-200, S), y + R(2, h - 2), R(120, 600), R(0.6, 1.6));
    }
    g.fillStyle = "rgba(20,18,16,.32)"; g.fillRect(0, y, S, 2);
    g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(0, y + 2, S, 1);
  }
  for (let i = 0; i < ties; i++) for (let j = 0; j < ties; j++) {
    const x = ((i + 0.5) * S) / ties, y = ((j * 2 + 1) * S) / boards - S / boards / 2;
    g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.arc(x, y + 1, 9, 0, 7); g.fill();
    g.fillStyle = "rgba(25,24,22,.7)"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    g.fillStyle = "rgba(0,0,0,.5)"; g.beginPath(); g.arc(x + 1, y + 1, 4, 0, 7); g.fill();
  }
  dots(g, S, 260, 0.5, 1.8, () => `rgba(30,28,26,${R(0.25, 0.55)})`);
  grain(g, S, 16);
  return c;
}
// cast concrete for the faceted wall: smoother, cloudier, with water staining
function castConcrete() {
  const S = 1024, [c, g] = canvas(S);
  g.fillStyle = "#c2bfba"; g.fillRect(0, 0, S, S);
  mottle(g, S, 300, 0.03, 0.25, 0.03, 0.11);
  for (let i = 0; i < 16; i++) { // vertical streaks of weathering
    const x = R(0, S), w = R(20, 90);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, "rgba(40,38,36,0)"); gr.addColorStop(R(0.2, 0.8), `rgba(40,38,36,${R(0.015, 0.04)})`); gr.addColorStop(1, "rgba(40,38,36,0)");
    g.fillStyle = gr; g.fillRect(x, 0, w, S);
  }
  dots(g, S, 500, 0.5, 1.8, () => `rgba(30,28,26,${R(0.25, 0.6)})`);
  grain(g, S, 14);
  return c;
}
// polished concrete floor: exposed aggregate and saw-cut joints
function polished() {
  const S = 1024, [c, g] = canvas(S);
  g.fillStyle = "#cfccc7"; g.fillRect(0, 0, S, S);
  mottle(g, S, 220, 0.03, 0.22, 0.02, 0.06);
  dots(g, S, 5000, 0.4, 1.6, () => { const v = R(90, 235) | 0; return `rgba(${v},${v - 3},${v - 6},${R(0.35, 0.8)})`; });
  g.fillStyle = "rgba(40,38,36,.45)"; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
  g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, 2, S, 1); g.fillRect(2, 0, 1, S);
  grain(g, S, 10);
  return c;
}
// travertine: warm cream with horizontal bedding and elongated pores
function travertine() {
  const S = 512, [c, g] = canvas(S);
  g.fillStyle = "#d9d0c1"; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S;) { const h = R(2, 16); g.fillStyle = `rgba(${rand() < 0.5 ? "150,130,105" : "255,250,240"},${R(0.04, 0.14)})`; g.fillRect(0, y, S, h); y += h; }
  for (let i = 0; i < 260; i++) {
    const x = R(0, S), y = R(0, S), rx = R(1.5, 10), ry = R(0.5, 1.8);
    g.fillStyle = `rgba(130,114,94,${R(0.18, 0.42)})`;
    wrapped(S, x, y, rx, (X, Y) => { g.beginPath(); g.ellipse(X, Y, rx, ry, 0, 0, 7); g.fill(); });
  }
  grain(g, S, 10);
  return c;
}
// white marble with soft grey veining
function marble() {
  const S = 512, [c, g] = canvas(S);
  g.fillStyle = "#f3f2ef"; g.fillRect(0, 0, S, S);
  mottle(g, S, 60, 0.05, 0.3, 0.015, 0.04);
  g.lineCap = "round";
  for (let v = 0; v < 16; v++) {
    let x = R(0, S), y = R(0, S), a = R(0, 6.3);
    g.strokeStyle = `rgba(95,95,100,${v < 3 ? 0.35 : R(0.08, 0.2)})`; g.lineWidth = v < 3 ? R(1.2, 2.4) : R(0.5, 1.2);
    g.filter = "blur(.6px)"; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 60; k++) { a += R(-0.5, 0.5); x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
  g.filter = "none";
  return c;
}

const tBoard = texture(boardForm()), tCast = texture(castConcrete()), tFloor = texture(polished());
const tTrav = texture(travertine()), tMarble = texture(marble()), tWood = texture(wood());

// oiled walnut: long wavy grain with a few lighter streaks
function wood() {
  const S = 512, [c, g] = canvas(S);
  g.fillStyle = "#6a4529"; g.fillRect(0, 0, S, S);
  mottle(g, S, 30, 0.05, 0.2, 0.03, 0.08);
  for (let i = 0; i < 150; i++) {
    const y0 = R(-10, S + 10), amp = R(2, 9), f = R(0.004, 0.011), ph = R(0, 6.3);
    g.strokeStyle = rand() < 0.65 ? `rgba(38,20,8,${R(0.08, 0.32)})` : `rgba(214,160,110,${R(0.05, 0.14)})`;
    g.lineWidth = R(0.6, 3.2); g.beginPath();
    for (let x = -8; x <= S + 8; x += 8) g.lineTo(x, y0 + Math.sin(x * f + ph) * amp + Math.sin(x * 0.03 + i) * 1.4);
    g.stroke();
  }
  grain(g, S, 8);
  return c;
}

// world-space planar UVs, so texture scale stays continuous across separate blocks
function planarUV(geo, size) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / size; uv[i * 2 + 1] = v / size;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const mat = (o) => new THREE.MeshPhysicalMaterial(o);
const std = (o) => new THREE.MeshStandardMaterial(o);
const mesh = (g, m, parent, { cast = true, receive = true } = {}) => {
  const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = receive; parent.add(x); return x;
};

const boardM = std({ map: tBoard, bumpMap: tBoard, bumpScale: 2.2, roughness: 0.92 });
const castM = std({ map: tCast, bumpMap: tCast, bumpScale: 1.2, roughness: 0.85, flatShading: true });
const stairM = std({ map: tCast, bumpMap: tCast, bumpScale: 0.8, roughness: 0.8, color: "#f4f2ee" });
const floorM = mat({ map: tFloor, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 });
const travM = std({ map: tTrav, bumpMap: tTrav, bumpScale: 2.5, roughness: 0.7 });
const steelM = std({ color: "#1c1c1e", metalness: 0.75, roughness: 0.42 });
const recessM = std({ color: "#2a2927", roughness: 0.95 });

// ---------- photos: album covers, book covers, fragrance labels (small local jpgs, fetched in parallel) ----------
// canvas text uses the same faces as the page (see --display / --ui in styles.css)
const css = getComputedStyle(document.documentElement), cv = (n) => css.getPropertyValue(n).trim();
const UI = cv("--ui"), US = cv("--ui-stretch") || "normal", DFONT = (px) => `${cv("--display-style")} ${cv("--display-weight")} ${cv("--display-stretch") || "normal"} ${px}px ${cv("--display")}`;
const loadImg = (n) => new Promise((res) => { const i = new Image(); i.onload = () => res([n, i]); i.onerror = () => res([n, null]); i.src = `assets/${n}.jpg`; });
// Blender-built models (see models/*.py); the room falls back to simple shapes if one fails to load
const gltf = new GLTFLoader(), loadModel = (n) => gltf.loadAsync(`assets/models/${n}.glb`).then((m) => [n, m.scene], () => [n, null]);
const [, IMG, MODELS] = await Promise.all([
  Promise.race([Promise.all([`${DFONT(50)}`, `400 ${US} 16px ${UI}`, `500 ${US} 16px ${UI}`, `400 60px "Bodoni Moda"`].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]),
  Promise.all(["aphex", "ear", "charli", "anarchy", "tbp1", "tbp2", "tbp3", "exnihilo-body", "exnihilo-cap", "dvn-body", "dvn-cap", "vilhelm-body", "byredo-body"].map(loadImg)).then(Object.fromEntries),
  Promise.all(["outcast-blue", "dvn-soie", "vilhelm-mango", "byredo-bal"].map(loadModel)).then(Object.fromEntries),
]);
function photo(n) {
  let src = IMG[n];
  if (!src) { const [c, g] = canvas(8); g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, 8, 8); src = c; }
  const t = new THREE.Texture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
}
const discs = [];
let motes = null, lid = null;
const ALBUMS = [
  { title: "Selected Ambient Works 85–92", artist: "Aphex Twin", img: "aphex" },
  { title: "The Most Dear and The Future", artist: "EAR", img: "ear" },
  { title: "Music Fashion and Film", artist: "Charli XCX", img: "charli" },
  { title: "Anarchy", artist: "Pretty Sick", img: "anarchy" },
];
ALBUMS.forEach((a) => {
  const [c, g] = canvas(512);
  if (IMG[a.img]) g.drawImage(IMG[a.img], 0, 0, 512, 512); else { g.fillStyle = "#222"; g.fillRect(0, 0, 512, 512); }
  a.canvas = c; a.tex = texture(c); a.tex.wrapS = a.tex.wrapT = THREE.ClampToEdgeWrapping; a.url = `assets/${a.img}.jpg`;
});

// ---------- candles: collected everywhere, then built as one wax mesh + instanced flames ----------
const waxParts = [], wicks = [], lamps = [];
function candle(x, y, z, r, h) {
  waxParts.push(new THREE.CylinderGeometry(r, r * 1.03, h, 20).translate(x, y + h / 2, z));
  wicks.push(new THREE.Vector4(x, y + h, z, r));
}
function candles(x, y, z, n, rx, rz = rx, hMax = 0.28, rMax = 0.04) {
  const placed = [];
  for (let tries = 0; placed.length < n && tries < n * 40; tries++) {
    const r = R(0.013, rMax), px = x + R(-rx, rx), pz = z + R(-rz, rz);
    if (placed.some(([qx, qz, qr]) => Math.hypot(px - qx, pz - qz) < r + qr + 0.01)) continue;
    placed.push([px, pz, r]); candle(px, y, pz, r, R(0.035, hMax));
  }
}
function lamp(x, y, z, i = 0.55, d = 1.8) { const l = new THREE.PointLight("#ffb874", i, d, 2); l.position.set(x, y, z); l.userData.base = i; scene.add(l); lamps.push(l); }

// ---------- architecture ----------
const ROOM = { x0: -3, z0: -3, x1: 8, z1: 8 };
// floor
const floorGeo = planarUV(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0).rotateX(-Math.PI / 2).translate((ROOM.x0 + ROOM.x1) / 2, 0, (ROOM.z0 + ROOM.z1) / 2), 3);
mesh(floorGeo, floorM, scene, { cast: false });

// back wall in board-formed concrete, with a tall opening where the stair lands
const OPEN = { x0: -0.05, x1: 1.0, y0: 2.2, y1: 4.5 }, T = 0.3, ZW = ROOM.z0;
const backParts = [
  box(OPEN.x0 - ROOM.x0, 7, T, (ROOM.x0 + OPEN.x0) / 2, 3.5, ZW - T / 2),
  box(ROOM.x1 - OPEN.x1, 7, T, (OPEN.x1 + ROOM.x1) / 2, 3.5, ZW - T / 2),
  box(OPEN.x1 - OPEN.x0, 7 - OPEN.y1, T, (OPEN.x0 + OPEN.x1) / 2, (OPEN.y1 + 7) / 2, ZW - T / 2),
  box(OPEN.x1 - OPEN.x0, OPEN.y0, T, (OPEN.x0 + OPEN.x1) / 2, OPEN.y0 / 2, ZW - T / 2),
];
// the stair dissolves as it climbs: solid blocks at the foot, then cantilevered slabs of uneven reach and depth
const STEPS = 12, RISE = OPEN.y0 / STEPS, RUN = 0.28, xFoot = OPEN.x1 + STEPS * RUN;
const REACH = [1.0, 1.16, 0.9, 1.32, 1.04, 1.46, 0.86, 1.22, 1.52, 0.98, 1.3, 1.12];
const treads = [], stairParts = [], glowParts = [], washes = [];
for (let k = 0; k < STEPS; k++) {
  const x = xFoot - (k + 0.5) * RUN, h = (k + 1) * RISE, d = REACH[k], solid = k < 4;
  const th = solid ? h : 0.14 + (k % 3) * 0.05;
  stairParts.push(box(RUN - 0.008, th, d, x, h - th / 2, ZW + d / 2));
  if (!solid) {
    glowParts.push(box(RUN - 0.03, 0.008, 0.008, x, h - th - 0.004, ZW + 0.006));
    washes.push(new THREE.PlaneGeometry(RUN - 0.01, 0.55).translate(x, h - th - 0.275, ZW + 0.003));
  }
  treads.push({ x, y: h, d });
}
stairParts.push(box(OPEN.x1 - OPEN.x0 + 0.02, 0.32, 1.2, (OPEN.x0 + OPEN.x1) / 2, OPEN.y0 - 0.16, ZW + 0.6)); // floating landing
const merged = (parts, size) => planarUV(mergeGeometries(parts.map((g) => g.toNonIndexed())), size);
mesh(merged(backParts, 2.4), boardM, scene);
mesh(merged(stairParts, 1.8), stairM, scene);
// a line of warm light tucked under each floating slab, washing down the wall
{
  const [c, x] = [document.createElement("canvas"), null]; c.width = 4; c.height = 128;
  const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "rgba(255,240,215,1)"); gr.addColorStop(1, "rgba(255,240,215,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  mesh(mergeGeometries(washes), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), scene, { cast: false, receive: false });
  mesh(mergeGeometries(glowParts), new THREE.MeshBasicMaterial({ color: "#fff6e6" }), scene, { cast: false, receive: false });
}
// things left on the stair
{
  const on = (k, dz) => new THREE.Vector3(treads[k].x, treads[k].y, ZW + Math.min(dz, treads[k].d - 0.14));
  const up = (y) => new THREE.Vector3(0, y, 0);
  const ceramic = mat({ color: "#141414", roughness: 0.45, clearcoat: 0.4 });
  let y = 0;
  [[0.24, 0.035, "#d8d3ca"], [0.22, 0.03, "#262626"], [0.2, 0.04, "#8b8478"]].forEach(([w, hh, c], i) => {
    const b = mesh(new THREE.BoxGeometry(w * 0.72, hh, w), std({ color: c, roughness: 0.8 }), scene);
    b.position.copy(on(1, 0.55)).add(up(y + hh / 2)); b.rotation.y = 0.15 + i * 0.3; y += hh;
  });
  mesh(new THREE.SphereGeometry(0.11, 48, 32), std({ map: tCast, roughness: 0.75 }), scene).position.copy(on(4, 0.8)).add(up(0.11));
  const vase = new THREE.Group(); vase.position.copy(on(6, 0.45)); scene.add(vase);
  const vp = [[0, 0], [0.055, 0], [0.075, 0.08], [0.06, 0.2], [0.03, 0.27], [0.035, 0.3]];
  mesh(new THREE.LatheGeometry(vp.map(([r, h]) => new THREE.Vector2(r, h)), 48), ceramic, vase);
  const twig = std({ color: "#5b4d3f", roughness: 0.9 });
  for (let i = 0; i < 7; i++) {
    const len = R(0.5, 0.9), br = mesh(new THREE.CylinderGeometry(0.003, 0.005, len, 6).translate(0, len / 2, 0), twig, vase);
    br.position.y = 0.26; br.rotation.set(R(-0.4, 0.4), R(0, 6), R(-0.45, 0.45));
  }
  candles(treads[8].x, treads[8].y, ZW + 0.55, 4, 0.09, 0.2, 0.2);
  candles(treads[2].x, treads[2].y, ZW + 0.7, 3, 0.08, 0.15, 0.12);
  candles(treads[5].x, treads[5].y, ZW + 1.05, 2, 0.08, 0.12, 0.3);
  candles(treads[10].x, treads[10].y, ZW + 0.9, 3, 0.08, 0.2, 0.16);
  candles(treads[11].x, treads[11].y, ZW + 0.4, 2, 0.08, 0.1, 0.1);
  candles((OPEN.x0 + OPEN.x1) / 2, OPEN.y0, ZW + 0.85, 6, 0.4, 0.2, 0.34);
  lamp(treads[8].x, treads[8].y + 0.35, ZW + 0.6, 0.6, 1.6);
}
// daylight beyond the opening
const beyond = mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false }), scene, { cast: false, receive: false });
beyond.position.set(0.5, 3.5, ZW - 1.2);
// shadow gap where wall meets floor
mesh(box(ROOM.x1 - ROOM.x0, 0.025, 0.02, (ROOM.x0 + ROOM.x1) / 2, 0.0125, ZW + 0.009), recessM, scene, { cast: false });

// blackened-steel handrail let into a channel cut in the wall, kinking flat at the landing
{
  const z = ZW + 0.055, line = [[xFoot + 0.45, 0.95], [xFoot, 0.95], [OPEN.x1 + RUN, OPEN.y0 + 0.95 - RISE], [OPEN.x1 + 0.08, OPEN.y0 + 0.95 - RISE]];
  const rail = new THREE.Group(); scene.add(rail);
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1], len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
    const bar = mesh(new THREE.BoxGeometry(len + 0.03, 0.055, 0.018), steelM, rail); bar.position.set((ax + bx) / 2, (ay + by) / 2, z); bar.rotation.z = ang;
    const lip = mesh(new THREE.BoxGeometry(len + 0.03, 0.012, 0.05), steelM, rail); lip.position.set((ax + bx) / 2, (ay + by) / 2 + 0.028, z - 0.02); lip.rotation.z = ang;
    const ch = mesh(new THREE.BoxGeometry(len + 0.1, 0.11, 0.004), recessM, rail, { cast: false }); ch.position.set((ax + bx) / 2, (ay + by) / 2, ZW + 0.002); ch.rotation.z = ang;
    const n = Math.max(1, Math.round(len / 0.9));
    for (let s = 0; s <= n; s++) {
      const t = s / n, br = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.05, 10), steelM, rail);
      br.rotation.x = Math.PI / 2; br.position.set(ax + (bx - ax) * t, ay + (by - ay) * t - 0.01, ZW + 0.025);
    }
  }
}

// faceted cast-concrete wall (after the Rick Owens Miami facade), pierced by diamond windows
{
  const W = 0.9, H = 1.3, X = ROOM.x0, pos = [], frames = [], panes = [];
  const windows = new Set(["2,3", "4,3", "3,4", "6,3", "5,4"]);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3(), nrm = new THREE.Vector3();
  const tri = (p, q, r) => {
    a.set(...p); b.set(...q); cc.set(...r);
    nrm.subVectors(b, a).cross(cc.clone().sub(a));
    if (nrm.x < 0) pos.push(...p, ...r, ...q); else pos.push(...p, ...q, ...r);
  };
  for (let j = 0; j < 12; j++) {
    for (let i = -1; i < 14; i++) {
      const cy = (j * H) / 2, cz = ROOM.z0 + i * W + (j % 2 ? W / 2 : 0);
      const top = [X, cy + H / 2, cz], rt = [X, cy, cz + W / 2], bot = [X, cy - H / 2, cz], lf = [X, cy, cz - W / 2];
      if (windows.has(`${i},${j}`)) { frames.push([cy, cz]); continue; }
      const depth = ((i * 7 + j * 3) % 5 === 0 ? -1 : 1) * (0.1 + (((i * 13 + j * 29) % 7) / 7) * 0.1);
      const apex = [X + depth, cy + ((i + j) % 3 - 1) * 0.08, cz];
      tri(top, rt, apex); tri(rt, bot, apex); tri(bot, lf, apex); tri(lf, top, apex);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  planarUV(geo, 2.2);
  mesh(geo, castM, scene);
  // each diamond gets a slim steel frame and a reveal so the opening reads as cut through thick concrete
  const paneM = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false });
  for (const [cy, cz] of frames) {
    const g = new THREE.Group(); g.position.set(X, cy, cz); scene.add(g);
    const corners = [[H / 2, 0], [0, W / 2], [-H / 2, 0], [0, -W / 2]];
    for (let k = 0; k < 4; k++) {
      const [y1, z1] = corners[k], [y2, z2] = corners[(k + 1) % 4], len = Math.hypot(y2 - y1, z2 - z1);
      const ang = Math.atan2(y2 - y1, z2 - z1);
      const rev = mesh(new THREE.BoxGeometry(0.28, 0.05, len), castM, g); rev.position.set(-0.14, (y1 + y2) / 2, (z1 + z2) / 2); rev.rotation.x = -ang;
      const fr = mesh(new THREE.BoxGeometry(0.02, 0.03, len + 0.02), steelM, g, { receive: false }); fr.position.set(-0.2, (y1 + y2) / 2, (z1 + z2) / 2); fr.rotation.x = -ang;
    }
    const pane = mesh(new THREE.PlaneGeometry(W * 1.2, H * 1.2), paneM, g, { cast: false, receive: false });
    pane.position.x = -0.6; pane.rotation.y = Math.PI / 2;
    panes.push(pane);
  }
  // light shafts: each diamond's outline cast along the sun onto the floor, with dust hanging in the beams
  const sunDir = new THREE.Vector3().subVectors(sun.target.position, sun.position).normalize();
  const sp = [], scol = [], mp = [];
  const P3 = (y, z) => new THREE.Vector3(X - 0.2, y, z);
  const land = (p) => p.clone().addScaledVector(sunDir, -(p.y - 0.004) / sunDir.y);
  for (const [cy, cz] of frames) {
    const ring = [[cy + H * 0.45, cz], [cy, cz + W * 0.45], [cy - H * 0.45, cz], [cy, cz - W * 0.45]].map(([y, z]) => P3(y, z));
    const flo = ring.map(land);
    for (let k = 0; k < 4; k++) {
      const a = ring[k], b = ring[(k + 1) % 4], c = flo[(k + 1) % 4], d = flo[k];
      for (const p of [a, b, c, a, c, d]) { sp.push(p.x, p.y, p.z); const s = p.y > 0.05 ? 0.016 : 0.001; scol.push(s, s * 0.97, s * 0.92); }
    }
    for (let m = 0; m < 45; m++) {
      let u = R(-0.5, 0.5), w = R(-0.5, 0.5); if (Math.abs(u) + Math.abs(w) > 0.5) { u *= 0.5; w *= 0.5; }
      const p0 = P3(cy + u * H * 0.9, cz + w * W * 0.9), p = p0.lerp(land(p0), R(0.08, 0.95));
      mp.push(p.x, p.y, p.z);
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute("color", new THREE.Float32BufferAttribute(scol, 3));
  mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), scene, { cast: false, receive: false });
  const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.Float32BufferAttribute(mp, 3));
  const pts = new THREE.Points(mg, new THREE.PointsMaterial({ color: "#ffffff", size: 0.012, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(pts); motes = { pts, base: Float32Array.from(mp) };
}

// ---------- shelves on the wall behind the mannequin: steel and travertine, books and records ----------
{
  const travSlab = std({ map: tTrav, bumpMap: tTrav, bumpScale: 2, roughness: 0.65 });
  const shelf = (x0, x1, y, m, th = 0.035, d = 0.3) => mesh(planarUV(box(x1 - x0, th, d, (x0 + x1) / 2, y - th / 2, ZW + d / 2), 1.4), m, scene);
  shelf(-2.85, -1.35, 0.92, steelM);
  shelf(-2.3, -0.25, 1.46, travSlab, 0.07, 0.34);
  shelf(-2.85, -0.95, 2.04, steelM);

  const vinyl = mat({ color: "#0b0b0c", roughness: 0.25, clearcoat: 1 }), paperM = std({ color: "#e9e6e0", roughness: 0.9 });
  const record = (a, x, y, lean = 0.14, out = 0.07) => {
    const r = new THREE.Group(); r.position.set(x, y, ZW + 0.045 + 0.31 * Math.sin(lean)); r.rotation.x = -lean; scene.add(r);
    mesh(new THREE.BoxGeometry(0.31, 0.31, 0.004).translate(0, 0.155, 0), [paperM, paperM, paperM, paperM, std({ map: a.tex, roughness: 0.55 }), paperM], r);
    const disc = mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.002, 64), vinyl, r); disc.rotation.x = Math.PI / 2; disc.position.set(out, 0.16, -0.005);
  };
  record(ALBUMS[0], -2.6, 0.92); record(ALBUMS[1], -2.3, 0.92, 0.2, -0.06);
  record(ALBUMS[3], -2.6, 2.04, 0.17); record(ALBUMS[2], -1.25, 2.04, 0.12);
  // a short stack of records lying flat
  [["#1b1b1b", 0], ["#d9d4ca", 0.08], ["#6d7d92", -0.05]].forEach(([c, r], i) => {
    const s = mesh(new THREE.BoxGeometry(0.31, 0.006, 0.31), std({ color: c, roughness: 0.7 }), scene);
    s.position.set(-1.72, 0.92 + 0.003 + i * 0.006, ZW + 0.16); s.rotation.y = r;
  });

  const spine = (title, bg, fg) => {
    const c = document.createElement("canvas"); c.width = 96; c.height = 640; const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, 96, 640);
    g.save(); g.translate(48, 320); g.rotate(Math.PI / 2); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = fg;
    g.font = `500 ${US} 32px ${UI}`; g.fillText(title.toUpperCase(), -50, 0);
    g.globalAlpha = 0.75; g.font = `400 ${US} 22px ${UI}`; g.fillText("CIXIN LIU", 240, 0); g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
  };
  const pagesM = std({ color: "#efe9dc", roughness: 0.95 });
  const book = (x, y, w, h, d, spineM, coverM) => {
    const b = mesh(new THREE.BoxGeometry(w, h, d), [coverM, coverM, pagesM, pagesM, spineM, pagesM], scene);
    b.position.set(x, y + h / 2, ZW + 0.05 + d / 2); return b;
  };
  let bx = -2.22;
  mesh(box(0.004, 0.15, 0.12, bx - 0.006, 1.46 + 0.075, ZW + 0.13), steelM, scene);
  const tones = ["#e8e4dc", "#cfcac0", "#3a3a3a", "#8c867c", "#f2f0ea", "#1e1e1e", "#b5aea2"];
  for (let i = 0; i < 7; i++) {
    const w = R(0.022, 0.042), h = R(0.18, 0.25), m = std({ color: tones[i], roughness: 0.75 });
    book(bx + w / 2, 1.46, w, h, R(0.13, 0.17), m, m); bx += w + 0.002;
  }
  const lean = book(bx + 0.06, 1.46, 0.03, 0.22, 0.15, std({ color: "#d6d0c4", roughness: 0.75 }), std({ color: "#d6d0c4", roughness: 0.75 }));
  lean.rotation.z = -0.32; lean.position.x += 0.03;
  // the Three-Body trilogy stands face-out against the wall
  [["tbp1", "The Three-Body Problem", "#0f2f5a", "#d9e65a"], ["tbp2", "The Dark Forest", "#141820", "#f08a24"], ["tbp3", "Death's End", "#1a1212", "#5fd0e8"]].forEach(([n, t, bg, fg], i) => {
    const b = new THREE.Group(); b.position.set(-1.16 + i * 0.185, 1.46, ZW + 0.05); b.rotation.x = -0.1; scene.add(b);
    const w = 0.155, h = 0.235, d = 0.032;
    mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, d / 2),
      [pagesM, std({ map: spine(t, bg, fg), roughness: 0.6 }), pagesM, pagesM, std({ map: photo(n), roughness: 0.45 }), std({ color: bg, roughness: 0.6 })], b);
  });
  // marble cube carrying a chrome sphere
  const cube = mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), mat({ map: tMarble, roughness: 0.15, clearcoat: 1 }), scene); cube.position.set(-0.43, 1.46 + 0.065, ZW + 0.17);
  mesh(new THREE.SphereGeometry(0.055, 48, 32), mat({ color: "#f2f2f4", metalness: 1, roughness: 0.04 }), scene).position.set(-0.43, 1.46 + 0.185, ZW + 0.17);
  candles(-1.52, 0.92, ZW + 0.15, 3, 0.1, 0.07, 0.14, 0.028);
  // top shelf: a black bowl and a pair of books lying flat
  const bowlPts = [[0, 0], [0.05, 0], [0.11, 0.05], [0.13, 0.09], [0.125, 0.092], [0.105, 0.055], [0, 0.012]];
  mesh(new THREE.LatheGeometry(bowlPts.map(([r, h]) => new THREE.Vector2(r, h)), 64), mat({ color: "#121212", roughness: 0.35, clearcoat: 0.6 }), scene).position.set(-1.85, 2.04, ZW + 0.15);
  [["#2a2a2a", 0.05], ["#e6e1d7", -0.12]].forEach(([c, r], i) => {
    const b = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.15), std({ color: c, roughness: 0.75 }), scene);
    b.position.set(-2.15, 2.04 + 0.015 + i * 0.03, ZW + 0.13); b.rotation.y = r;
  });
}

const spots = {};
function spot(key, name, group, view, anchor) {
  group.userData.spot = key;
  spots[key] = { key, name, group, view, anchor: new THREE.Vector3(...anchor) };
  scene.add(group);
}

// ---------- the stair's language carried round the room: cantilevered slabs of uneven reach and depth ----------
{
  const parts = [], glow = [], travParts = [];
  // along the faceted wall, rising and falling toward the front: [z, length, top, reach, thickness (0 = solid to the floor)]
  [[-2.4, 0.6, 0.3, 0.55, 0], [-1.78, 0.5, 0.52, 0.42, 0.14], [-1.12, 0.72, 0.36, 0.66, 0.2], [-0.3, 0.6, 0.8, 0.6, 0.12],
   [0.5, 0.92, 0.56, 0.95, 0.24], [1.45, 0.55, 1.04, 0.58, 0.16], [2.2, 0.8, 0.7, 0.85, 0], [3.1, 0.6, 1.16, 0.5, 0.14]].forEach(([z, len, top, reach, t], i) => {
    const th = t || top, x0 = ROOM.x0 - 0.2, x1 = ROOM.x0 + reach;
    parts.push(box(x1 - x0, th, len, (x0 + x1) / 2, top - th / 2, z));
    if (t) glow.push(box(0.008, 0.008, len - 0.04, x1 - 0.03, top - th - 0.004, z));
    if (i % 2 === 0 || i === 5) candles(x1 - reach * 0.4, top, z, 3 + (i % 3) * 2, reach * 0.25, len * 0.33, 0.32);
  });
  // a stepped terrace of blocks on the floor by the speaker, in concrete and travertine
  [[3.75, 0.2, 0.5, 0.6, 0.44, 1], [4.27, -0.2, 0.46, 0.5, 0.18, 0], [4.32, 0.47, 0.56, 0.46, 0.3, 0], [3.86, 0.86, 0.36, 0.36, 0.1, 1], [4.78, 0.1, 0.36, 0.82, 0.62, 0]].map(([x, z, ...r]) => [x - 0.35, z - 0.55, ...r]).forEach(([x, z, w, d, h, tr]) => {
    (tr ? travParts : parts).push(box(w, h, d, x, h / 2, z));
    candles(x, h, z, Math.round(w * d * 22), w * 0.36, d * 0.36, 0.3);
  });
  mesh(merged(parts, 1.8), stairM, scene);
  mesh(merged(travParts, 1.4), travM, scene);
  mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ color: "#fff6e6" }), scene, { cast: false, receive: false });
  // candles on the floor wherever the walls meet it
  candles(-0.45, 0, ZW + 0.3, 9, 0.32, 0.18, 0.5, 0.05);
  candles(-2.55, 0, 1.4, 7, 0.18, 0.4, 0.42, 0.05);
  candles(1.45, 0, ZW + 1.35, 5, 0.18, 0.14, 0.36, 0.045);
  lamp(-2.55, 0.9, 0.5, 0.55, 2); lamp(3.95, 0.85, -0.25, 0.55, 1.8); lamp(-0.45, 0.5, ZW + 0.5, 0.45, 1.6);
}

// the whole shelf wall is one hover target
{
  const g = new THREE.Group(); g.position.set(-1.55, 0, ZW + 0.2);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.45, 0.42), new THREE.MeshBasicMaterial());
  hit.visible = false; hit.position.y = 1.55; g.add(hit);
  spot("shelf", "Shelf", g, { pos: [-0.75, 1.7, -0.25], target: [-1.6, 1.5, -3] }, [-1.55, 2.38, ZW + 0.2]);
}

// ---------- posters hung salon-style ----------
const POSTERS = [
  // [x, y, w, h, src]; y is the centre, or "lean" to stand it on the floor against the wall. src: an image in assets/, or null for a blank sheet
  [1.52, 3.05, 0.48, 0.68, null], [2.2, 2.98, 0.56, 0.8, null], [2.25, 3.62, 0.36, 0.36, null],
  [-2.5, 2.78, 0.52, 0.74, null], [-1.62, 3.02, 0.68, 0.96, null], [-1.0, 3.32, 0.34, 0.34, null],
];
{
  const frameM = std({ color: "#121213", metalness: 0.4, roughness: 0.45 });
  const blank = (w, h, i) => {
    const [c, g] = canvas(256); c.height = Math.round((256 * h) / w);
    g.fillStyle = "#ebe8e2"; g.fillRect(0, 0, 256, c.height); grain(g, 256, 6);
    g.fillStyle = "rgba(0,0,0,.28)"; g.font = `500 ${US} 13px ${UI}`; g.textAlign = "center"; g.fillText(`POSTER ${i + 1}`, 128, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  POSTERS.forEach(([x, y, w, h, src], i) => {
    const p = new THREE.Group(), f = 0.016;
    if (y === "lean") { p.position.set(x, 0, ZW + 0.025 + h * 0.12); p.rotation.x = -0.12; } else p.position.set(x, y - h / 2, ZW + 0.012);
    scene.add(p);
    mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.006), std({ map: src ? photo(src) : blank(w, h, i), roughness: 0.6 }), p, { cast: false });
    for (const [bw, bh, bx, by] of [[w + f * 2, f, 0, h + f / 2], [w + f * 2, f, 0, -f / 2], [f, h, -w / 2 - f / 2, h / 2], [f, h, w / 2 + f / 2, h / 2]]) mesh(box(bw, bh, 0.022, bx, by, 0.004), frameM, p);
  });
}

// ---------- mannequin: a tall Ann Demeulemeester-style look on a steel disc ----------
{
  const g = new THREE.Group(); g.position.set(-1.6, 0, 0.2); g.rotation.y = 0.75; g.scale.setScalar(1.15);
  mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 72), steelM, g).position.y = 0.025;
  const M = new THREE.Group(); M.position.y = 0.05; M.scale.set(1, 1.22, 1); g.add(M);
  const lathe = (pts, m, sx = 1, sz = 1, p0 = 0, pl = Math.PI * 2) => {
    const o = mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 64, p0, pl), m, M); o.scale.set(sx, 1, sz); return o;
  };
  const knitTex = (() => {
    const [c, x] = canvas(256), bands = [0, 30, 52, 88, 108, 146, 166, 204, 222, 256];
    for (let i = 0; i < bands.length - 1; i++) { x.fillStyle = i % 2 ? "#0e0c0c" : "#7a1411"; x.fillRect(0, bands[i], 256, bands[i + 1] - bands[i] + 1); }
    for (let i = 0; i < 2600; i++) {
      const px = R(0, 256), py = R(0, 256);
      x.strokeStyle = rand() < 0.5 ? "rgba(200,60,50,.2)" : "rgba(0,0,0,.3)"; x.lineWidth = R(0.5, 1.2);
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + R(-6, 6), py + R(-4, 4)); x.stroke();
    }
    const t = texture(c); t.repeat.set(4, 1); return t;
  })();
  const cuffTex = knitTex.clone(); cuffTex.repeat.set(3, 0.45);
  const denimTex = (() => {
    const [c, x] = canvas(256);
    x.fillStyle = "#1c2e47"; x.fillRect(0, 0, 256, 256);
    mottle(x, 256, 40, 0.05, 0.2, 0.04, 0.1);
    const gr = x.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "rgba(128,116,62,.42)"); gr.addColorStop(0.45, "rgba(110,120,92,.22)"); gr.addColorStop(1, "rgba(40,50,70,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = "rgba(255,255,255,.05)"; x.lineWidth = 1;
    for (let i = -256; i < 256; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.stroke(); }
    grain(x, 256, 18);
    const t = texture(c); t.repeat.set(2, 1); return t;
  })();
  const grainTex = (() => { const [c, x] = canvas(256); x.fillStyle = "#808080"; x.fillRect(0, 0, 256, 256); grain(x, 256, 70); const t = texture(c); t.repeat.set(5, 5); return t; })();

  const form = mat({ color: "#efece7", roughness: 0.5, clearcoat: 0.3 });
  const gloss = mat({ color: "#0d0d0e", roughness: 0.2, clearcoat: 1 });
  const leather = mat({ color: "#0b0a0a", roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35, bumpMap: grainTex, bumpScale: 0.4, side: THREE.DoubleSide });
  const oxblood = mat({ color: "#4a2420", roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  const chrome = mat({ color: "#e4e4e8", metalness: 1, roughness: 0.18 });
  const knit = mat({ map: knitTex, roughness: 1, sheen: 1, sheenColor: "#b8332a", sheenRoughness: 0.9 });
  const cuffKnit = mat({ map: cuffTex, roughness: 1, sheen: 1, sheenColor: "#b8332a", sheenRoughness: 0.9 });
  const denim = std({ map: denimTex, roughness: 0.92, side: THREE.DoubleSide });

  // wide washed denim pooling at the floor
  const leg = [[0.15, 0], [0.152, 0.03], [0.142, 0.3], [0.128, 0.6], [0.118, 0.82], [0.12, 0.95]];
  for (const s of [-1, 1]) {
    lathe(leg, denim, 1, 0.92).position.x = 0.092 * s;
    const hem = mesh(new THREE.TorusGeometry(0.15, 0.013, 10, 48), denim, M); hem.rotation.x = Math.PI / 2; hem.position.set(0.092 * s, 0.014, 0); hem.scale.set(1, 0.92, 1);
  }
  lathe([[0.2, 0.86], [0.215, 0.95], [0.205, 1.02], [0.12, 1.04], [0, 1.04]], denim, 1.12, 0.85);
  // red/black striped mohair, longer than the jacket so it shows at the hem
  lathe([[0.215, 0.9], [0.21, 1.0], [0.198, 1.12], [0.205, 1.3], [0.215, 1.45], [0.19, 1.53], [0.12, 1.585], [0.06, 1.61]], knit, 1.22, 0.84);
  // open biker jacket in black leather
  const GAP = 0.42, jk = [[0.235, 1.0], [0.228, 1.06], [0.214, 1.15], [0.218, 1.3], [0.232, 1.44], [0.215, 1.53], [0.15, 1.585], [0.085, 1.62]];
  lathe(jk, leather, 1.3, 0.9, GAP, Math.PI * 2 - GAP * 2);
  lathe([[0.241, 1.0], [0.241, 1.045]], leather, 1.3, 0.9, GAP + 0.04, Math.PI * 2 - GAP * 2 - 0.08); // waist belt
  // silver zips down both front edges
  for (const s of [-1, 1]) {
    const pts = jk.slice(0, 6).map(([r, y]) => new THREE.Vector3(Math.sin(GAP) * r * 1.3 * s, y, Math.cos(GAP) * r * 0.9 + 0.003));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0035, 6), chrome, M);
  }
  // oxblood lapels and collar with silver piping
  for (const s of [-1, 1]) {
    const lap = new THREE.Group(); lap.position.set(0.15 * s, 1.47, 0.178); lap.rotation.set(-0.12, 0.55 * s, -0.38 * s); M.add(lap);
    mesh(new THREE.BoxGeometry(0.095, 0.25, 0.008), oxblood, lap);
    mesh(new THREE.BoxGeometry(0.004, 0.25, 0.011), chrome, lap).position.x = 0.047 * s;
  }
  const col = new THREE.TorusGeometry(0.1, 0.024, 12, 48, Math.PI * 1.3); col.rotateZ(-Math.PI / 2 - 0.65 * Math.PI); col.rotateX(Math.PI / 2);
  const collar = mesh(col, oxblood, M); collar.position.y = 1.6; collar.scale.set(1.3, 1.6, 0.9);
  // chest zip pocket, belt strap and buckle
  const pz = mesh(new THREE.BoxGeometry(0.004, 0.12, 0.004), chrome, M); pz.position.set(-0.17, 1.33, 0.165); pz.rotation.set(0, -0.6, 0.35);
  const strap = mesh(new THREE.BoxGeometry(0.04, 0.18, 0.01), leather, M); strap.position.set(-0.13, 0.95, 0.195); strap.rotation.z = 0.18;
  const buckle = mesh(new THREE.TorusGeometry(0.028, 0.0045, 6, 4), chrome, M); buckle.position.set(0.17, 1.022, 0.19); buckle.rotation.set(0, 0.45, Math.PI / 4);
  // sleeves with the knit cuffs spilling out
  for (const s of [-1, 1]) {
    const sh = mesh(new THREE.SphereGeometry(0.078, 32, 16), leather, M); sh.position.set(0.3 * s, 1.49, 0); sh.scale.set(1, 0.8, 1);
    const arm = mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 32), leather, M); arm.position.set(0.33 * s, 1.18, -0.01); arm.rotation.z = 0.06 * s;
    const cuff = mesh(new THREE.CylinderGeometry(0.055, 0.064, 0.14, 32, 1, true), cuffKnit, M); cuff.position.set(0.35 * s, 0.82, -0.01); cuff.rotation.z = 0.06 * s;
  }
  // neck form and black finial
  mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.14, 32), form, M).position.y = 1.67;
  mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.025, 32), gloss, M).position.y = 1.75;
  mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.06, 24), gloss, M).position.y = 1.79;
  const fin = mesh(new THREE.SphereGeometry(0.03, 24, 12), gloss, M); fin.position.y = 1.82; fin.scale.y = 0.55;
  spot("wardrobe", "Wardrobe", g, { pos: [0.2, 1.85, 2.9], target: [-1.6, 1.35, 0.2] }, [-1.6, 2.7, 0.2]);
}

// ---------- walnut table with the laptop and the tray of fragrances ----------
{
  const g = new THREE.Group(); g.position.set(0.3, 0, -0.35);
  const woodM = mat({ map: tWood, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22 });
  const pedPts = [[.26, 0], [.26, .025], [.07, .06], [.045, .38], [.065, .7], [.2, .72]];
  mesh(new THREE.LatheGeometry(pedPts.map(([r, y]) => new THREE.Vector2(r, y)), 64), steelM, g);
  mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.045, 96), woodM, g).position.y = 0.7425;
  mesh(new RoundedBoxGeometry(0.66, 0.026, 0.4, 4, 0.012), mat({ color: "#e2e2e5", metalness: 1, roughness: 0.22 }), g).position.y = 0.778;
  mesh(new RoundedBoxGeometry(0.62, 0.02, 0.36, 4, 0.01), mat({ color: "#c9c9cd", metalness: 1, roughness: 0.32 }), g).position.y = 0.784;

  // each bottle wears its own photograph on the front and back faces
  const top = 0.794, face = (n, o = {}) => mat({ map: photo(n), roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, ...o });
  const bottle = (x, z, ry) => { const b = new THREE.Group(); b.position.set(x, top, z); b.rotation.y = ry; g.add(b); return b; };
  const body = (b, w, h, d, front, side, y = 0) => mesh(new THREE.BoxGeometry(w, h, d).translate(0, y + h / 2, 0), [side, side, side, side, front, front], b);
  const gold = mat({ color: "#dcc28c", metalness: 1, roughness: 0.26 }), silver = mat({ color: "#d8d8dc", metalness: 1, roughness: 0.2 });
  const black = mat({ color: "#0a0a0b", roughness: 0.12, clearcoat: 1 });
  const clear = mat({ color: "#f6f6f2", roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.55 });

  // Ex Nihilo, Outcast Blue Extrait: tall midnight-blue slab, gold framed label, faceted gold cap
  { const b = bottle(-0.215, 0.07, 0.5), h = 0.118;
    if (MODELS["outcast-blue"]) outcastBlue(b, MODELS["outcast-blue"]); else {
    body(b, 0.07, h, 0.042, face("exnihilo-body"), mat({ color: "#0f1533", roughness: 0.08, clearcoat: 1 }));
    mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 32), gold, b).position.y = h + 0.004;
    const capM = face("exnihilo-cap", { metalness: 0.85, roughness: 0.3 });
    body(b, 0.041, 0.043, 0.032, capM, capM, h + 0.008);
    mesh(new THREE.BoxGeometry(0.041, 0.002, 0.032), gold, b).position.y = h + 0.052; } }
  // Dries Van Noten, Soie Malaquais: oxblood glass over a blue-and-white porcelain base, silver cap
  { const b = bottle(-0.075, -0.065, 0.5), h = 0.112, f = face("dvn-body");
    if (MODELS["dvn-soie"]) dvnSoie(b, MODELS["dvn-soie"]); else {
    body(b, 0.058, h, 0.04, f, f);
    const capM = face("dvn-cap", { metalness: 0.8, roughness: 0.28 });
    body(b, 0.03, 0.036, 0.03, capM, capM, h); } }
  // Vilhelm Parfumerie, Mango Skin: low, wide, wave-cut glass with a saffron cap
  { const b = bottle(0.085, -0.06, 0.5), h = 0.045;
    if (MODELS["vilhelm-mango"]) vilhelmMango(b, MODELS["vilhelm-mango"]); else {
    body(b, 0.112, h, 0.046, face("vilhelm-body"), mat({ color: "#efe3c4", roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8 }));
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 32), silver, b).position.y = h + 0.003;
    mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.044, 48), mat({ color: "#f0a516", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }), b).position.y = h + 0.028; } }
  // Byredo, Bal d'Afrique: squat clear glass, white label, black dome cap
  { const b = bottle(0.215, 0.07, 0.5), h = 0.052;
    if (MODELS["byredo-bal"]) byredoBal(b, MODELS["byredo-bal"]); else {
    body(b, 0.062, h, 0.05, face("byredo-body"), clear);
    mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.01, 32), clear, b).position.y = h + 0.005;
    mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.016, 48), black, b).position.y = h + 0.018;
    const dome = mesh(new THREE.SphereGeometry(0.021, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), black, b); dome.position.y = h + 0.026; dome.scale.y = 1.05; } }
  spot("fragrances", "Fragrances", g, { pos: [1.12, 1.22, 0.3], target: [0.28, 0.84, -0.36] }, [0.3, 1.12, -0.35]);
  candles(0.78, 0.765, -0.6, 3, 0.06, 0.05, 0.12, 0.026);
}

// ---------- Outcast Blue: Blender model, dressed here with navy glass, polished and engraved gold, and a printed label ----------
function outcastBlue(parent, model) {
  const goldC = "#dcc08a";
  // label: gold double frame and Didone lettering, as an alpha mask
  const [lc, lx] = canvas(512); lc.height = 683;
  lx.fillStyle = "#000"; lx.fillRect(0, 0, 512, 683); lx.fillStyle = lx.strokeStyle = "#fff"; lx.textAlign = "center"; lx.textBaseline = "middle";
  const frame = (x, y, w, h, a, b) => { lx.lineWidth = a; lx.strokeRect(x, y, w, h); lx.lineWidth = b; lx.strokeRect(x + 14, y + 14, w - 28, h - 28); };
  frame(8, 8, 496, 667, 7, 4);
  frame(66, 100, 380, 112, 5, 3);
  const txt = (t, y, px, sp) => { lx.font = `400 ${px}px "Bodoni Moda", serif`; lx.letterSpacing = `${sp}px`; lx.lineWidth = px / 22; lx.fillText(t, 256 + sp / 2, y); lx.strokeText(t, 256 + sp / 2, y); };
  txt("EX NIHILO", 157, 56, 3); txt("PARIS", 268, 24, 6); txt("OUTCAST", 400, 54, 3); txt("BLUE", 468, 54, 3); txt("EXTRAIT DE PARFUM", 548, 20, 4);
  const labelA = new THREE.CanvasTexture(lc); labelA.anisotropy = maxAniso; labelA.flipY = false;
  // engraved chevrons round the cap, as a bump map; the bottom fifth stays plain
  const [bc, bx] = canvas(1024); bc.height = 256;
  bx.fillStyle = "#fff"; bx.fillRect(0, 0, 1024, 256); bx.strokeStyle = "#000"; bx.lineWidth = 5; bx.lineJoin = "miter";
  const rows = 4, top = 0, bot = 256 * 0.78, rh = (bot - top) / rows, per = 1024 / 26;
  for (let r = 0; r < rows; r++) {
    const y0 = 256 - (top + r * rh), y1 = y0 - rh;
    bx.beginPath(); for (let x = 0; x <= 1024 + per; x += per) { bx.lineTo(x, y0); bx.lineTo(x + per / 2, y1); } bx.stroke();
    bx.beginPath(); bx.moveTo(0, y1); bx.lineTo(1024, y1); bx.stroke();
  }
  const capBump = new THREE.CanvasTexture(bc); capBump.anisotropy = maxAniso; capBump.wrapS = THREE.RepeatWrapping;
  const M = {
    glass: mat({ color: "#33449e", transmission: 1, thickness: 0.035, attenuationColor: "#141f6e", attenuationDistance: 0.03, ior: 1.52, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }),
    gold: mat({ color: goldC, metalness: 1, roughness: 0.14, envMapIntensity: 1.4 }),
    "gold-cap": mat({ color: goldC, metalness: 1, roughness: 0.24, bumpMap: capBump, bumpScale: 2.2, envMapIntensity: 1.4 }),
    label: mat({ color: "#e6cd96", metalness: 0.55, roughness: 0.3, emissive: "#4a3814", alphaMap: labelA, alphaTest: 0.4 }),
  };
  dress(parent, model, M);
}

// swap a Blender model's placeholder materials for the ones named in M; printed labels don't cast shadows
function dress(parent, model, M) {
  const m = model.clone();
  m.traverse((o) => { if (!o.isMesh) return; const n = o.material.name; o.material = M[n] || o.material; o.castShadow = !/label|paper/.test(n); o.receiveShadow = true; });
  parent.add(m);
}
// a canvas texture read top-down, matching the UVs the Blender scripts write
function flatTex(c, color = true) {
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = maxAniso; t.wrapS = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function labelFont(w, px, track = 0) { return [`${w} ${US} ${px}px ${UI}`, `${track}px`]; }
function letter(x, t, X, Y, font, fill) { x.font = font[0]; x.letterSpacing = font[1]; x.fillStyle = fill; x.fillText(t, X + parseFloat(font[1]) / 2, Y); }

// ---------- Soie Malaquais: porcelain sleeve from the photo, oxblood glass, engraved silver ----------
function dvnSoie(parent, model) {
  const src = IMG["dvn-body"];
  const [pc, px] = canvas(512);
  if (src) px.drawImage(src, 0, src.height * 0.52, src.width, src.height * 0.48, 0, 0, 512, 512); else { px.fillStyle = "#e9eef5"; px.fillRect(0, 0, 512, 512); }
  const [ec, ex] = canvas(1024); ec.height = 128;
  ex.fillStyle = "#fff"; ex.fillRect(0, 0, 1024, 128); ex.textAlign = "center"; ex.textBaseline = "middle";
  for (const u of [0, 256, 512, 768, 1024]) letter(ex, "DRIES VAN NOTEN", u, 92, labelFont(500, 26, 5), "#000");
  const silver = { color: "#dadade", metalness: 1, envMapIntensity: 1.3 };
  dress(parent, model, {
    porcelain: mat({ map: flatTex(pc), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04 }),
    "red-glass": mat({ color: "#e0485e", transmission: 1, thickness: 0.03, attenuationColor: "#8a1024", attenuationDistance: 0.06, ior: 1.5, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }),
    "silver-engraved": mat({ ...silver, roughness: 0.16, bumpMap: flatTex(ec, false), bumpScale: 1.6 }),
    silver: mat({ ...silver, roughness: 0.2 }),
    "silver-cap": mat({ ...silver, roughness: 0.34 }),
  });
}

// ---------- Mango Skin: wave-cut champagne glass, saffron cap and label ----------
function vilhelmMango(parent, model) {
  const [wc, wx] = canvas(1024); wc.height = 256;
  wx.fillStyle = "#666"; wx.fillRect(0, 0, 1024, 256); wx.lineCap = "round";
  for (let k = -12; k < 80; k++) for (const [lw, a] of [[9, 0.12], [5, 0.2], [2, 0.35]]) {
    wx.strokeStyle = `rgba(255,255,255,${a})`; wx.lineWidth = lw; wx.beginPath();
    for (let y = 0; y <= 256; y += 8) wx.lineTo(k * 14 + y * 0.55 + Math.sin(y / 18 + k) * 5, y);
    wx.stroke();
  }
  const [lc, lx] = canvas(512); lc.height = 190;
  const gr = lx.createLinearGradient(0, 0, 512, 190); gr.addColorStop(0, "#f4bb47"); gr.addColorStop(0.55, "#eea52a"); gr.addColorStop(1, "#de8f19");
  lx.fillStyle = gr; lx.fillRect(0, 0, 512, 190); lx.textAlign = "center"; lx.textBaseline = "middle";
  letter(lx, "MANGO SKIN", 256, 74, labelFont(500, 46, 7), "#3d2a10");
  letter(lx, "VILHELM PARFUMERIE", 256, 124, labelFont(400, 19, 4), "#3d2a10");
  letter(lx, "NEW YORK", 256, 150, labelFont(400, 12, 3), "#3d2a10");
  dress(parent, model, {
    "wave-glass": mat({ color: "#ffffff", transmission: 1, thickness: 0.04, attenuationColor: "#f8eed2", attenuationDistance: 0.2, ior: 1.5, roughness: 0.05, clearcoat: 1, bumpMap: flatTex(wc, false), bumpScale: 1.2, envMapIntensity: 1.4 }),
    silver: mat({ color: "#dadade", metalness: 1, roughness: 0.18 }),
    saffron: mat({ color: "#f2a51c", roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, emissive: "#3a1d00" }),
    label: mat({ map: flatTex(lc), roughness: 0.5 }),
  });
}

// ---------- Bal d'Afrique: clear glass with a pale liquid tint, paper label, black dome ----------
function byredoBal(parent, model) {
  const [lc, lx] = canvas(512); lc.height = 408;
  lx.fillStyle = "#f8f8f5"; lx.fillRect(0, 0, 512, 408); lx.textAlign = "center"; lx.textBaseline = "middle";
  letter(lx, "BYREDO", 256, 74, labelFont(400, 30, 7), "#111");
  letter(lx, "BAL D’AFRIQUE", 256, 196, labelFont(400, 40, 5), "#111");
  letter(lx, "EAU DE PARFUM", 256, 350, labelFont(400, 16, 4), "#111");
  dress(parent, model, {
    "clear-glass": mat({ color: "#ffffff", transmission: 1, thickness: 0.06, attenuationColor: "#efe3ae", attenuationDistance: 0.12, ior: 1.5, roughness: 0.02, clearcoat: 1, envMapIntensity: 1.4 }),
    "black-cap": mat({ color: "#060606", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
    paper: mat({ map: flatTex(lc), roughness: 0.6 }),
  });
}

// ---------- laptop on the table: Experience, Projects and Contact live on its screen ----------
const LAP = { w: 0.3, d: 0.205, sw: 0.272, sh: 0.17 };
let lapScreen = null;
{
  const g = new THREE.Group(); g.position.set(0.2, 0.765, 0.06); g.rotation.y = 0.72;
  const alu = std({ color: "#c7c8cb", metalness: 0.9, roughness: 0.34 });
  mesh(new RoundedBoxGeometry(LAP.w, 0.011, LAP.d, 3, 0.004), alu, g).position.y = 0.0055;
  // keyboard and trackpad
  const [kc, kx] = canvas(512); kc.height = 200;
  kx.fillStyle = "#b9babd"; kx.fillRect(0, 0, 512, 200);
  kx.fillStyle = "#1a1a1c";
  for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) { kx.beginPath(); kx.roundRect(8 + k * 35.5, 8 + r * 37, 31, 32, 4); kx.fill(); }
  const kt = new THREE.CanvasTexture(kc); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = maxAniso;
  mesh(new THREE.PlaneGeometry(0.262, 0.102).rotateX(-Math.PI / 2), std({ map: kt, metalness: 0.5, roughness: 0.5 }), g, { cast: false }).position.set(0, 0.0112, -0.042);
  mesh(new THREE.PlaneGeometry(0.115, 0.068).rotateX(-Math.PI / 2), std({ color: "#bdbec1", metalness: 0.8, roughness: 0.22 }), g, { cast: false }).position.set(0, 0.0112, 0.058);
  // lid, hinged at the back and leaning slightly away
  const lidG = new THREE.Group(); lidG.position.set(0, 0.011, -LAP.d / 2 + 0.004); lidG.rotation.x = -0.24; g.add(lidG);
  mesh(new RoundedBoxGeometry(LAP.w, LAP.d, 0.006, 3, 0.0028), alu, lidG).position.set(0, LAP.d / 2, -0.003);
  mesh(new THREE.PlaneGeometry(LAP.w - 0.008, LAP.d - 0.008), std({ color: "#08080a", roughness: 0.18 }), lidG, { cast: false }).position.set(0, LAP.d / 2, 0.0002);
  // what the screen shows from across the room; the real, scrollable version takes over once the camera arrives
  const [sc, sx] = canvas(1024); sc.height = 640;
  const bg = sx.createLinearGradient(0, 0, 0, 640); bg.addColorStop(0, "#f6f6f5"); bg.addColorStop(1, "#e4e4e3");
  sx.fillStyle = bg; sx.fillRect(0, 0, 1024, 640);
  sx.fillStyle = "rgba(0,0,0,.05)"; sx.beginPath(); sx.roundRect(302, 34, 420, 56, 28); sx.fill();
  sx.fillStyle = "#fff"; sx.beginPath(); sx.roundRect(308, 40, 150, 44, 22); sx.fill();
  sx.font = `500 ${US} 22px ${UI}`; sx.textAlign = "center";
  [["Experience", 383, "#111"], ["Projects", 520, "#77777c"], ["Contact", 646, "#77777c"]].forEach(([t, X, c]) => { sx.fillStyle = c; sx.fillText(t, X, 70); });
  sx.textAlign = "left"; sx.fillStyle = "#111"; sx.font = DFONT(64); sx.fillText("Experience", 90, 210);
  for (let i = 0; i < 2; i++) {
    const Y = 260 + i * 170;
    sx.fillStyle = "rgba(255,255,255,.85)"; sx.beginPath(); sx.roundRect(90, Y, 844, 146, 22); sx.fill();
    sx.fillStyle = "#111"; sx.font = `500 ${US} 28px ${UI}`; sx.fillText(["Lab Intern", "Programmer, Captain"][i], 124, Y + 50);
    sx.fillStyle = "#77777c"; sx.font = `400 ${US} 21px ${UI}`; sx.fillText(["City of Coral Gables", "FIRST Robotics Team 5557"][i], 124, Y + 86);
    sx.fillStyle = "rgba(0,0,0,.1)"; sx.fillRect(124, Y + 108, 620, 6); sx.fillRect(124, Y + 122, 480, 6);
  }
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = maxAniso;
  lapScreen = mesh(new THREE.PlaneGeometry(LAP.sw, LAP.sh), new THREE.MeshBasicMaterial({ map: st, toneMapped: false }), lidG, { cast: false, receive: false });
  lapScreen.position.set(0, LAP.d / 2 + 0.004, 0.0006);
  spot("computer", "Experience · Projects · Contact", g, null, [0.2, 1.05, 0.06]);
}

// ---------- clear speaker on a travertine plinth ----------
const cones = [];
const TUBE = { r: 0.072, y0: 0.25, y1: 0.72 }, CR_X = -0.17, DOCK_Y = 0.048, slotY = (i) => 0.32 + i * 0.1;
let screenTex, screenCtx;
{
  const g = new THREE.Group(); g.position.set(2.55, 0, -0.8); g.rotation.y = 0.3;
  mesh(planarUV(new THREE.BoxGeometry(1.15, 0.42, 0.56).translate(0, 0.21, 0), 1.6), travM, g);
  const S = new THREE.Group(); S.position.y = 0.42 + 0.012; S.scale.setScalar(1.25); g.add(S);
  const Wd = 0.64, Ht = 0.48, D = 0.24, t = 0.018, cy = Ht / 2 + 0.012;
  const frameM = std({ color: "#161617", metalness: 0.6, roughness: 0.5 });
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.BoxGeometry(Wd + t, t, t), frameM, S).position.set(0, cy + (sy * Ht) / 2, (sz * D) / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.BoxGeometry(t, Ht, t), frameM, S).position.set((sx * Wd) / 2, cy, (sz * D) / 2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) mesh(new THREE.BoxGeometry(t, t, D), frameM, S).position.set((sx * Wd) / 2, cy + (sy * Ht) / 2, 0);
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.05, 0.012, D - 0.02), frameM, S).position.set(sx * (Wd / 2 - 0.03), -0.006, 0);
  // glass skin all round
  const glassM = mat({ color: "#ffffff", transmission: 1, roughness: 0.02, thickness: 0.012, ior: 1.5, metalness: 0, specularIntensity: 1 });
  const pane = (w, h, x, y, z, ry = 0, rx = 0) => { const p = mesh(new THREE.BoxGeometry(w, h, 0.005), glassM, S, { cast: false }); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); };
  pane(Wd, Ht, 0, cy, D / 2); pane(Wd, Ht, 0, cy, -D / 2);
  pane(D, Ht, -Wd / 2, cy, 0, Math.PI / 2); pane(D, Ht, Wd / 2, cy, 0, Math.PI / 2);
  pane(Wd, D, 0, cy + Ht / 2, 0, 0, Math.PI / 2);

  // drivers mounted to the front glass, then wired back to the amp
  const coneM = std({ color: "#3b3b3e", roughness: 0.7, side: THREE.DoubleSide }), rubberM = std({ color: "#1d1d1f", roughness: 0.35 }), capM = std({ color: "#2a2a2c", roughness: 0.2, metalness: 0.4 }), trimM = std({ color: "#8a8a90", metalness: 1, roughness: 0.3 }), ringM = std({ color: "#141415", roughness: 0.32, metalness: 0.6 }), screwM = std({ color: "#3a3a3c", metalness: 1, roughness: 0.35 });
  const zf = D / 2 - 0.006;
  function driver(r, x, y) {
    const d = new THREE.Group(); d.position.set(x, cy + y, zf); S.add(d);
    mesh(new THREE.RingGeometry(r * 0.8, r, 72), ringM, d);
    const edge = mesh(new THREE.CylinderGeometry(r, r, 0.014, 72, 1, true), ringM, d); edge.rotation.x = Math.PI / 2; edge.position.z = -0.007;
    const surround = mesh(new THREE.TorusGeometry(r * 0.76, r * 0.07, 12, 64), rubberM, d);
    mesh(new THREE.TorusGeometry(r * 0.985, r * 0.022, 8, 72), trimM, d).position.z = -0.001; surround.position.z = -0.003;
    const cone = mesh(new THREE.LatheGeometry([new THREE.Vector2(r * 0.72, 0), new THREE.Vector2(r * 0.5, -0.012), new THREE.Vector2(r * 0.24, -0.032)], 48), coneM, d);
    cone.rotation.x = Math.PI / 2; cone.position.z = -0.004; cone.material = coneM; cone.geometry.computeVertexNormals();
    const cap = mesh(new THREE.SphereGeometry(r * 0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), capM, d); cap.rotation.x = Math.PI / 2; cap.position.z = -0.03; cap.scale.y = 0.7;
    const mag = mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.05, 40), ringM, d); mag.rotation.x = Math.PI / 2; mag.position.z = -0.07;
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2, s = mesh(new THREE.CylinderGeometry(r * 0.05, r * 0.05, 0.004, 12), screwM, d); s.rotation.x = Math.PI / 2; s.position.set(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, 0.001); }
    cones.push({ cone, cap, r });
    return d;
  }
  driver(0.068, -0.205, 0.13); driver(0.068, 0.205, 0.13); driver(0.13, 0.12, -0.085);
  // amp module with silk-screened controls
  const c = document.createElement("canvas"); c.width = 256; c.height = 300; const x = c.getContext("2d");
  x.fillStyle = "#121213"; x.fillRect(0, 0, 256, 300);
  x.fillStyle = "#d8d8d8"; x.textAlign = "center"; x.font = `500 ${US} 22px ${UI}`; x.fillText("E K", 128, 120);
  x.font = `500 ${US} 11px ${UI}`; ["VOLUME", "BASS", "TREBLE"].forEach((s, i) => x.fillText(s, 52 + i * 76, 214));
  const ampTex = new THREE.CanvasTexture(c); ampTex.colorSpace = THREE.SRGBColorSpace; ampTex.anisotropy = maxAniso;
  const amp = mesh(new THREE.BoxGeometry(0.17, 0.2, 0.06), [ringM, ringM, ringM, ringM, std({ map: ampTex, roughness: 0.6 }), ringM], S);
  amp.position.set(-0.19, cy - 0.1, zf - 0.03);
  for (let i = 0; i < 3; i++) {
    const kx = -0.19 - 0.085 + 0.0345 + i * 0.0505;
    const kn = mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.014, 24), screwM, S); kn.rotation.x = Math.PI / 2; kn.position.set(kx, cy - 0.155, zf + 0.007);
    const jk = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 16), screwM, S); jk.rotation.x = Math.PI / 2; jk.position.set(kx, cy - 0.18, zf + 0.003);
  }
  const cableM = std({ color: "#111", roughness: 0.6 });
  const cable = (a, b, sag) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2 + sag[0], (a[1] + b[1]) / 2 + sag[1], (a[2] + b[2]) / 2), new THREE.Vector3(...b));
    mesh(new THREE.TubeGeometry(curve, 24, 0.0025, 6), cableM, S, { cast: false });
  };
  const zc = zf - 0.07;
  cable([-0.205, cy + 0.08, zc], [-0.11, cy - 0.04, zc], [0.06, 0.02]);
  cable([0.205, cy + 0.08, zc], [-0.105, cy - 0.06, zc], [-0.02, -0.05]);
  cable([0.02, cy - 0.085, zc], [-0.105, cy - 0.09, zc], [0, -0.02]);

  // CD changer on a steel block, wired into the amp: discs rest in a mast of cradles and ride a clear tube down into the player
  mesh(box(0.62, 0.34, 0.42, -1.05, 0.17, 0.02), steelM, g);
  const P = new THREE.Group(); P.position.set(-0.95, 0.34, 0.02); P.rotation.y = -0.25; P.scale.setScalar(1.7); g.add(P);
  const alu = mat({ color: "#d4d4d8", metalness: 1, roughness: 0.32 });
  mesh(new RoundedBoxGeometry(0.22, 0.045, 0.22, 4, 0.008).translate(0, 0.0225, 0), alu, P);
  mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.004, 64), std({ color: "#0c0c0d", roughness: 0.6 }), P).position.y = 0.044;
  mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 16), alu, P).position.y = 0.05;
  mesh(new THREE.BoxGeometry(0.07, 0.003, 0.002), new THREE.MeshBasicMaterial({ color: "#ffffff" }), P).position.set(0, 0.024, 0.111);
  for (const dx of [-0.075, 0.075]) { const b = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 20), screwM, P); b.position.set(dx, 0.046, 0.085); }
  lid = new THREE.Group(); lid.position.set(0, 0.046, -0.1); P.add(lid);
  mesh(new RoundedBoxGeometry(0.2, 0.006, 0.2, 2, 0.003).translate(0, 0.003, 0.1), mat({ color: "#c8ccd2", transmission: 1, roughness: 0.06, thickness: 0.01 }), lid, { cast: false });
  const acrylic = mat({ color: "#ffffff", transparent: true, opacity: 0.16, roughness: 0.03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const ty = (TUBE.y0 + TUBE.y1) / 2, th = TUBE.y1 - TUBE.y0, MZ = -0.088;
  mesh(new THREE.CylinderGeometry(TUBE.r, TUBE.r, th, 48, 1, true, Math.PI * 1.5 + 0.62, Math.PI * 2 - 1.24).translate(0, ty, 0), acrylic, P, { cast: false, receive: false });
  for (const y of [TUBE.y0, TUBE.y1]) {
    const ring = mesh(new THREE.TorusGeometry(TUBE.r, 0.0035, 8, 64), alu, P); ring.rotation.x = Math.PI / 2; ring.position.y = y;
    mesh(box(-CR_X + 0.01, 0.012, 0.012, CR_X / 2, y, MZ), alu, P);
    mesh(box(0.012, 0.012, -MZ - TUBE.r, 0, y, (MZ - TUBE.r) / 2), alu, P);
  }
  mesh(box(0.018, TUBE.y1 + 0.03, 0.018, CR_X, (TUBE.y1 + 0.03) / 2, MZ), alu, P);
  for (let i = 0; i < ALBUMS.length; i++) for (const sx of [-1, 1]) mesh(box(0.007, 0.004, 0.1, CR_X + sx * 0.032, slotY(i) - 0.003, MZ + 0.05), alu, P, { cast: false });
  const discM = mat({ color: "#e8e8ec", metalness: 1, roughness: 0.12, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 600] });
  ALBUMS.forEach((a) => {
    const d = new THREE.Group(), spin = new THREE.Group(); d.add(spin); P.add(d);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.0012, 64), discM, spin, { receive: false });
    const art = new THREE.Mesh(new THREE.RingGeometry(0.0075, 0.057, 64), std({ map: a.tex, roughness: 0.5 })); art.rotation.x = -Math.PI / 2; art.position.y = 0.0008; spin.add(art);
    discs.push({ d, spin });
  });
  const cd = new THREE.CatmullRomCurve3([[-0.99, 0.36, -0.15], [-0.86, 0.345, -0.215], [-0.68, 0.24, -0.24], [-0.56, 0.425, -0.22], [-0.34, 0.428, -0.2], [-0.3, 0.5, -0.16]].map((p) => new THREE.Vector3(...p)));
  mesh(new THREE.TubeGeometry(cd, 64, 0.006, 8), cableM, g);

  // now-playing glass card floating above the speaker
  const sc = document.createElement("canvas"); sc.width = 512; sc.height = 300;
  screenCtx = sc.getContext("2d");
  screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = maxAniso;
  const scr = new THREE.Group(); scr.position.set(0, 1.42, 0); scr.rotation.x = -0.08; g.add(scr);
  mesh(new RoundedBoxGeometry(0.5, 0.3, 0.012, 4, 0.006), mat({ color: "#fff", transmission: 1, roughness: 0.12, thickness: 0.1, ior: 1.4 }), scr, { receive: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, toneMapped: false }));
  face.position.z = 0.0065; scr.add(face);
  spot("music", "Now playing", g, { pos: [3.35, 1.65, 2.2], target: [1.95, 0.72, -0.6] }, [2.55, 1.72, -0.8]);
}

// the changer: every 15 s the playing disc rides up the tube to its cradle and the next one slides in and drops onto the platter
let playing = 0, leaving = -1, swapAt = 0, nowT = 0;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp01 = (u) => Math.min(1, Math.max(0, u));
function changeTo(i) {
  i = ((i % ALBUMS.length) + ALBUMS.length) % ALBUMS.length;
  if (i === playing) return;
  leaving = playing; playing = i; swapAt = nowT;
  if (focused === "music") { panel.setAttribute("aria-live", "off"); panelBody.innerHTML = musicHTML(); setTimeout(() => panel.setAttribute("aria-live", "polite"), 50); }
}
window.room = { changeTo, albums: ALBUMS, get camera() { return camera; }, view: (pos, target) => setGoal({ pos, target }) };
function updateDiscs(t, dt, k) {
  nowT = t;
  if (t - swapAt > 15) changeTo(playing + 1);
  const e = still ? 99 : t - swapAt, busy = leaving >= 0 && e < 3.5;
  lid.rotation.x += ((busy ? -1.4 : 0) - lid.rotation.x) * Math.min(1, k * 0.6);
  discs.forEach((o, i) => {
    const s = i === playing ? (leaving < 0 ? 1 : clamp01((e - 2.0) / 1.5)) : i === leaving ? 1 - clamp01((e - 0.5) / 1.5) : 0;
    const y = slotY(i);
    if (s < 0.3) o.d.position.set(CR_X * (1 - ease(s / 0.3)), y, 0);
    else o.d.position.set(0, y + (DOCK_Y - y) * ease((s - 0.3) / 0.7), 0);
    if (!still) o.spin.rotation.y += dt * (s === 1 ? 14 : s > 0 ? 1.5 : 0);
  });
}
function musicHTML() {
  const a = ALBUMS[playing], next = [1, 2, 3].map((j) => ALBUMS[(playing + j) % ALBUMS.length]);
  return `<h2>Now playing</h2>
    <div class="np"><span class="cover" aria-hidden="true" style="background-image:url(${a.url})"></span>
      <div><b>${a.title}</b><small>${a.artist}</small><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></div></div>
    <p class="kicker sub2">Up next</p>
    <ul class="items">${next.map((r) => `<li><b>${r.title}</b><small>${r.artist}</small></li>`).join("")}</ul>`;
}

function drawScreen(t) {
  const x = screenCtx, W = 512, H = 300, a = ALBUMS[playing], changing = leaving >= 0 && t - swapAt < 3.5;
  x.clearRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.roundRect(0, 0, W, H, 22); x.fill();
  x.save(); x.beginPath(); x.roundRect(28, 40, 120, 120, 14); x.clip();
  x.globalAlpha = changing ? 0.35 : 1; x.drawImage(a.canvas, 28, 40, 120, 120); x.restore();
  x.fillStyle = "#6b6b70"; x.font = `500 ${US} 17px ${UI}`; x.fillText(changing ? "CHANGING DISC" : `NOW PLAYING · DISC ${playing + 1}`, 172, 62);
  let fs = 32; x.font = `500 ${US} ${fs}px ${UI}`;
  while (x.measureText(a.title).width > 312 && fs > 18) x.font = `500 ${US} ${--fs}px ${UI}`;
  x.fillStyle = "#111113"; x.fillText(a.title, 172, 108);
  x.fillStyle = "#6b6b70"; x.font = `400 ${US} 24px ${UI}`; x.fillText(a.artist, 172, 142);
  const amp = changing ? 0.12 : 1;
  for (let i = 0; i < 24; i++) {
    const h = 6 + (Math.sin(t * 3.1 + i * 0.7) * 0.5 + 0.5) * (Math.sin(t * 1.3 + i * 1.9) * 0.5 + 0.5) * 46 * amp;
    x.fillStyle = "#111113"; x.beginPath(); x.roundRect(28 + i * 19.5, 252 - h, 8, h, 4); x.fill();
  }
  const p = changing ? 0 : Math.min(1, (t - swapAt) / 15);
  x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(28, 270, 456, 4);
  x.fillStyle = "#111113"; x.fillRect(28, 270, 456 * p, 4);
  screenTex.needsUpdate = true;
}

// all the candles in the room as one wax mesh, instanced flames and a halo of glow around each
const flameIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffdcaa" }), wicks.length);
{
  mesh(mergeGeometries(waxParts), std({ color: "#f2ede3", roughness: 0.5, emissive: "#3a2a18", emissiveIntensity: 0.25 }), scene);
  mesh(mergeGeometries(wicks.map((w) => new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 5).translate(w.x, w.y + 0.006, w.z))), std({ color: "#1a1714" }), scene, { cast: false });
  scene.add(flameIM);
  const [c, x] = canvas(64), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,220,170,1)"); gr.addColorStop(0.25, "rgba(255,180,110,.35)"); gr.addColorStop(1, "rgba(255,160,90,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wicks.flatMap((w) => [w.x, w.y + 0.025, w.z]), 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.11, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })));
}
const fM = new THREE.Matrix4(), fQ = new THREE.Quaternion(), fS = new THREE.Vector3(), fP = new THREE.Vector3();
function updateFlames(t) {
  wicks.forEach((w, i) => {
    const r = 0.005 + w.w * 0.1, f = still ? 1 : 1 + Math.sin(t * 13 + i * 2.3) * 0.12 + Math.sin(t * 29 + i) * 0.06;
    fP.set(w.x + (still ? 0 : Math.sin(t * 7 + i) * 0.0008), w.y + 0.012 + r * 2.2 * f, w.z); fS.set(r, r * 2.6 * f, r);
    flameIM.setMatrixAt(i, fM.compose(fP, fQ, fS));
  });
  flameIM.instanceMatrix.needsUpdate = true;
  lamps.forEach((l, i) => { l.intensity = l.userData.base * (still ? 1 : 1 + Math.sin(t * 17 + i * 3) * 0.06 + Math.sin(t * 31 + i) * 0.03); });
}

// floor halo under whatever you're pointing at
const halo = mesh(new THREE.RingGeometry(0.5, 0.56, 96), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false }), scene, { cast: false, receive: false });
halo.rotation.x = -Math.PI / 2; halo.position.y = 0.006;

// ---------- camera moves ----------
const HOME = { pos: [5.6, 2.7, 5.2], target: [0.35, 1.05, -1.1] };
const camPos = new THREE.Vector3(...HOME.pos).add(new THREE.Vector3(1.0, 0.5, 1.2)), camTgt = new THREE.Vector3(...HOME.target);
const goalPos = new THREE.Vector3(...HOME.pos), goalTgt = new THREE.Vector3(...HOME.target);
let focused = null, hot = null;
const pointer = new THREE.Vector2(9, 9), sway = new THREE.Vector2(), swayGoal = new THREE.Vector2();

function setGoal(v) { goalPos.set(...v.pos); goalTgt.set(...v.target); if (still) { camPos.copy(goalPos); camTgt.copy(goalTgt); } }

// Experience, Projects and Contact are tabs on the laptop screen
const TABS = ["experience", "projects", "contact"];
const spotOf = (k) => (TABS.includes(k) ? "computer" : k);
const scr = document.getElementById("screen"), scrBody = document.getElementById("scrBody"), tabPill = document.getElementById("tabPill");
const tabBtns = [...scr.querySelectorAll("[role=tab]")], panes = [...scr.querySelectorAll(".pane")];
let tab = "experience", scrOn = false;

function laptopView() {
  lapScreen.updateWorldMatrix(true, false);
  const c = lapScreen.localToWorld(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).transformDirection(lapScreen.matrixWorld);
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), fill = innerWidth < 700 ? 1 : 0.84;
  const d = Math.max(LAP.sh / 2 / tan, LAP.sw / 2 / (tan * camera.aspect)) / fill;
  return { pos: c.clone().addScaledVector(n, d).toArray(), target: c.toArray() };
}
function setTab(t, entry, instant) {
  const prev = TABS.indexOf(tab), next = TABS.indexOf(t);
  tab = t;
  tabBtns.forEach((b) => { const on = b.dataset.tab === t; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
  panes.forEach((p) => {
    const on = p.dataset.tab === t;
    if (on && p.hidden) { p.style.setProperty("--dx", `${(next < prev ? -1 : 1) * 28}px`); p.hidden = false; scrBody.scrollTop = 0; }
    else if (!on) p.hidden = true;
  });
  movePill(instant);
  if (entry) {
    const card = scr.querySelectorAll(`#pane-${t} .card`)[entry - 1];
    if (card) setTimeout(() => { card.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); card.classList.remove("flash"); card.offsetWidth; card.classList.add("flash"); }, scrOn ? 0 : 900);
  }
  if (focused === "computer") {
    history.replaceState(null, "", `#${t}`);
    dispatchEvent(new CustomEvent("roomfocus", { detail: t }));
  }
}
// the tab marker stretches: its leading edge moves first, the trailing edge catches up
let pillL = 0;
function movePill(instant) {
  const b = tabBtns.find((x) => x.dataset.tab === tab), L = b.offsetLeft, Rt = b.offsetLeft + b.offsetWidth;
  const right = L > pillL, fast = ".32s cubic-bezier(.3,.7,.2,1)", slow = ".62s cubic-bezier(.22,1,.36,1)";
  tabPill.style.transition = instant || still ? "none" : `left ${right ? slow : fast}, right ${right ? fast : slow}`;
  tabPill.style.left = `${L}px`; tabPill.style.right = `${b.parentElement.clientWidth - Rt}px`;
  pillL = L;
}
tabBtns.forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
scr.querySelector("[role=tablist]").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault();
  const i = (TABS.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
  setTab(TABS[i]); tabBtns[i].focus();
});
scr.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { b.textContent = "Press ⌘C"; }
  setTimeout(() => (b.textContent = "Copy"), 1600);
}));
document.getElementById("screenClose").addEventListener("click", () => unfocus());

const corner = new THREE.Vector3();
function placeScreen() {
  if (innerWidth < 700) { scr.removeAttribute("style"); return; }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    lapScreen.localToWorld(corner.set((sx * LAP.sw) / 2, (sy * LAP.sh) / 2, 0)).project(camera);
    const X = ((corner.x + 1) / 2) * innerWidth, Y = ((1 - corner.y) / 2) * innerHeight;
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
  }
  scr.style.cssText = `left:${x0.toFixed(1)}px;top:${y0.toFixed(1)}px;width:${(x1 - x0).toFixed(1)}px;height:${(y1 - y0).toFixed(1)}px`;
}

function focus(key, from, entry) {
  const t = TABS.includes(key) ? key : null;
  key = spotOf(key);
  focused = key;
  section.classList.add("focused");
  setHot(null);
  if (key === "computer") {
    setGoal(laptopView());
    panel.classList.remove("on"); panel.hidden = true;
    const wasHidden = scr.hidden;
    scr.hidden = false;
    setTab(t || tab, entry, wasHidden);
    if (wasHidden) requestAnimationFrame(() => movePill(true));
    if (from !== "init") history.replaceState(null, "", `#${tab}`);
    dispatchEvent(new CustomEvent("roomfocus", { detail: tab }));
    return;
  }
  hideScreen();
  setGoal(spots[key].view);
  panelBody.innerHTML = key === "music" ? musicHTML() : section.querySelector(`template[data-spot="${key}"]`).innerHTML;
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add("on"));
  if (from !== "init") history.replaceState(null, "", `#${key}`);
  dispatchEvent(new CustomEvent("roomfocus", { detail: key }));
  document.getElementById("panelClose").focus({ preventScroll: true });
}
function hideScreen() {
  scrOn = false; scr.classList.remove("on");
  setTimeout(() => { if (focused !== "computer") scr.hidden = true; }, 500);
}
function unfocus() {
  if (!focused) return;
  const key = focused;
  focused = null;
  setGoal(HOME);
  section.classList.remove("focused");
  panel.classList.remove("on");
  hideScreen();
  setTimeout(() => { if (!focused || focused === "computer") panel.hidden = true; }, 500);
  if (spots[spotOf(location.hash.slice(1).split("-")[0])]) history.replaceState(null, "", location.pathname);
  dispatchEvent(new CustomEvent("roomfocus", { detail: null }));
  chips.find((c) => c.dataset.spot === (key === "computer" ? tab : key))?.focus({ preventScroll: true });
}
document.getElementById("panelClose").addEventListener("click", unfocus);
const fromNav = () => {
  const [k, n] = location.hash.slice(1).split("-"), s = spotOf(k);
  if (spots[s]) { if (s !== focused) focus(k, "nav", +n || 0); else if (s === "computer") setTab(k, +n || 0); }
  else if (focused) unfocus();
};
addEventListener("hashchange", fromNav); addEventListener("popstate", fromNav);
addEventListener("keydown", (e) => { if (e.key === "Escape" && focused) unfocus(); });
chips.forEach((c) => {
  c.addEventListener("click", () => focus(c.dataset.spot));
  c.addEventListener("pointerenter", () => setHot(spotOf(c.dataset.spot)));
  c.addEventListener("pointerleave", () => setHot(null));
});

function setHot(key) {
  if (key === hot) return;
  hot = key;
  host.classList.toggle("hot", !!key);
  chips.forEach((c) => c.classList.toggle("hot", spotOf(c.dataset.spot) === key));
  if (key) {
    label.textContent = spots[key].name;
    const p = spots[key].group.position; halo.position.x = p.x; halo.position.z = p.z;
  }
  label.classList.toggle("on", !!key);
}

// ---------- picking ----------
const ray = new THREE.Raycaster();
const groups = Object.values(spots).map((s) => s.group);
function pick() {
  ray.setFromCamera(pointer, camera);
  for (const hit of ray.intersectObjects(groups, true)) {
    let o = hit.object;
    while (o && !o.userData.spot) o = o.parent;
    if (o) return o.userData.spot;
  }
  return null;
}
renderer.domElement.addEventListener("pointermove", (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (!focused) setHot(pick());
});
renderer.domElement.addEventListener("pointerleave", () => { pointer.set(9, 9); setHot(null); });
renderer.domElement.addEventListener("click", () => {
  const k = pick();
  if (k && k !== focused) focus(k); else if (!k && focused) unfocus();
});

// ---------- loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < 700 ? 50 : 34;
  camera.updateProjectionMatrix();
  if (focused === "computer") { setGoal(laptopView()); movePill(true); }
}
addEventListener("resize", resize); resize();

const clock = new THREE.Clock();
let lastScreen = -1, viewOff = 0;
const v = new THREE.Vector3();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const k = 1 - Math.pow(0.0025, dt);
  const px = Math.abs(pointer.x) > 1 ? 0 : pointer.x, py = Math.abs(pointer.y) > 1 ? 0 : pointer.y;
  swayGoal.set(focused || still ? 0 : px, focused || still ? 0 : py);
  sway.lerp(swayGoal, k * 0.5);
  camPos.lerp(goalPos, k); camTgt.lerp(goalTgt, k);
  camera.position.copy(camPos).add(v.set(sway.x * 0.45, sway.y * 0.22, -sway.x * 0.3));
  camera.lookAt(camTgt);
  // slide the framing left so the focused object sits beside the panel, not under it
  const W = innerWidth, wantOff = focused && focused !== "computer" && W > 900 ? Math.min(W * 0.2, 260) : 0;
  viewOff += (wantOff - viewOff) * k;
  if (Math.abs(viewOff) > 0.5) camera.setViewOffset(W, innerHeight, viewOff, 0, W, innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();

  // woofer and tweeters breathe with the (pretend) beat
  const beat = still ? 0 : Math.pow(Math.max(0, Math.sin(t * 7.2)), 6) * 0.5 + Math.sin(t * 21) * 0.08;
  cones.forEach(({ cone, cap, r }) => { const z = 1 + beat * (r > 0.1 ? 0.25 : 0.1); cone.scale.y = z; cap.position.z = -0.03 * z; });
  updateDiscs(t, dt, k);
  updateFlames(t);
  if (motes && !still) {
    const p = motes.pts.geometry.attributes.position, b = motes.base;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, b[i * 3] + Math.sin(t * 0.21 + i) * 0.04, b[i * 3 + 1] + Math.sin(t * 0.13 + i * 1.7) * 0.06, b[i * 3 + 2] + Math.cos(t * 0.17 + i * 0.9) * 0.04);
    p.needsUpdate = true;
  }
  halo.material.opacity += ((hot && !focused ? 0.75 : 0) - halo.material.opacity) * 0.12;
  if (t - lastScreen > 0.08) { drawScreen(t); lastScreen = t; }

  if (hot) {
    v.copy(spots[hot].anchor).project(camera);
    label.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`;
  }
  if (focused === "computer") {
    placeScreen();
    if (!scrOn && camPos.distanceTo(goalPos) < 0.04 && Math.abs(viewOff) < 1) {
      scrOn = true; scr.classList.add("on");
      tabBtns.find((b) => b.dataset.tab === tab).focus({ preventScroll: true, focusVisible: false });
    }
  }
  renderer.render(scene, camera);
}
function loop() { requestAnimationFrame(loop); if (!section.hidden) frame(); }

// compile shaders and paint one frame before revealing, so the first thing you see is interactive
const [initial, initialEntry] = location.hash.slice(1).split("-");
camera.position.copy(camPos); camera.lookAt(camTgt);
(renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(() => {
  frame();
  host.classList.add("ready");
  loader?.classList.add("done");
  setTimeout(() => loader?.remove(), 900);
  if (spots[spotOf(initial)]) { document.body.dataset.page = "home"; focus(initial, "init", +initialEntry || 0); }
  loop();
});
