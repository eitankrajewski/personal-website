import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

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
const tTrav = texture(travertine()), tMarble = texture(marble());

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
// cantilevered mass stair rising toward the opening: each tread a solid concrete block
const STEPS = 12, RISE = OPEN.y0 / STEPS, RUN = 0.28, SW = 1.0, xFoot = OPEN.x1 + STEPS * RUN;
const stairParts = [];
for (let k = 0; k < STEPS; k++) {
  const xa = xFoot - (k + 1) * RUN, h = (k + 1) * RISE;
  stairParts.push(box(RUN, h, SW, xa + RUN / 2, h / 2, ZW + SW / 2));
  stairParts.push(box(RUN + 0.012, 0.012, SW + 0.012, xa + RUN / 2 - 0.006, h - 0.006, ZW + SW / 2)); // crisp nosing
}
stairParts.push(box(OPEN.x1 - OPEN.x0 + 0.02, OPEN.y0, SW, (OPEN.x0 + OPEN.x1) / 2, OPEN.y0 / 2, ZW + SW / 2)); // landing
const merged = (parts, size) => planarUV(mergeGeometries(parts.map((g) => g.toNonIndexed())), size);
mesh(merged(backParts, 2.4), boardM, scene);
mesh(merged(stairParts, 1.8), stairM, scene);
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
}

const spots = {};
function spot(key, name, group, view, anchor) {
  group.userData.spot = key;
  spots[key] = { key, name, group, view, anchor: new THREE.Vector3(...anchor) };
  scene.add(group);
}

// ---------- mannequin on a blackened-steel plinth ----------
{
  const g = new THREE.Group(); g.position.set(-1.75, 0, -1.75); g.rotation.y = 0.6;
  const form = mat({ color: "#ece9e4", roughness: 0.5, clearcoat: 0.35 });
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 72), steelM, g).position.y = 0.025;
  mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 64), steelM, g).position.y = 0.06;
  mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.78, 16), steelM, g).position.y = 0.45;
  const torsoPts = [[0, .8], [.15, .82], [.19, .92], [.165, 1.05], [.14, 1.12], [.165, 1.26], [.195, 1.38], [.2, 1.47], [.165, 1.54], [.07, 1.585], [.045, 1.6]];
  mesh(new THREE.LatheGeometry(torsoPts.map(([r, y]) => new THREE.Vector2(r, y)), 64), form, g).scale.set(1.25, 1, 0.78);
  mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.12, 32), form, g).position.y = 1.65;
  const head = mesh(new THREE.SphereGeometry(0.105, 48, 32), form, g); head.position.y = 1.82; head.scale.set(0.92, 1.22, 1);
  const coatPts = [[.245, .5], [.24, .7], [.22, .95], [.2, 1.1], [.215, 1.3], [.225, 1.45], [.2, 1.53], [.1, 1.585], [.065, 1.61]];
  mesh(new THREE.LatheGeometry(coatPts.map(([r, y]) => new THREE.Vector2(r, y)), 64),
    mat({ color: "#1b1b1d", roughness: 0.9, sheen: 1, sheenColor: "#555", side: THREE.DoubleSide }), g).scale.set(1.28, 1, 0.84);
  const lapM = mat({ color: "#121214", roughness: 0.7 });
  [-1, 1].forEach((s) => { const l = mesh(new THREE.BoxGeometry(0.06, 0.32, 0.012), lapM, g); l.position.set(0.05 * s, 1.38, 0.19); l.rotation.set(-0.12, 0, 0.32 * s); });
  spot("wardrobe", "Wardrobe", g, { pos: [-0.1, 1.55, 1.0], target: [-1.75, 1.1, -1.75] }, [-1.75, 2.08, -1.75]);
}

// ---------- marble table + tray of fragrances ----------
const liquids = [];
{
  const g = new THREE.Group(); g.position.set(0.3, 0, -0.35);
  const marbleM = mat({ map: tMarble, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 });
  const pedPts = [[.26, 0], [.26, .025], [.07, .06], [.045, .38], [.065, .7], [.2, .72]];
  mesh(new THREE.LatheGeometry(pedPts.map(([r, y]) => new THREE.Vector2(r, y)), 64), steelM, g);
  mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.045, 96), marbleM, g).position.y = 0.7425;
  mesh(new RoundedBoxGeometry(0.66, 0.026, 0.4, 4, 0.012), mat({ color: "#e2e2e5", metalness: 1, roughness: 0.22 }), g).position.y = 0.778;
  mesh(new RoundedBoxGeometry(0.62, 0.02, 0.36, 4, 0.01), mat({ color: "#c9c9cd", metalness: 1, roughness: 0.32 }), g).position.y = 0.784;

  const glass = mat({ color: "#ffffff", transmission: 1, roughness: 0.04, thickness: 0.4, ior: 1.5, clearcoat: 1 });
  const top = 0.791;
  const bottle = (geo, h, x, z, tint, cap) => {
    const b = new THREE.Group(); b.position.set(x, top, z); g.add(b);
    mesh(geo, glass, b).position.y = h / 2;
    const liq = mesh(geo.clone(), mat({ color: tint, transmission: 0.7, roughness: 0.1, thickness: 0.3 }), b, { cast: false });
    liq.scale.set(0.82, 0.7, 0.82); liq.position.y = h * 0.37;
    cap(b, h); liquids.push(b);
  };
  const black = mat({ color: "#111", roughness: 0.25, clearcoat: 1 });
  const silver = mat({ color: "#e0e0e3", metalness: 1, roughness: 0.15 });
  bottle(new RoundedBoxGeometry(0.1, 0.13, 0.05, 4, 0.01), 0.13, -0.18, 0.02, "#e8dcc2", (b, h) => { mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 32), black, b).position.y = h + 0.025; });
  bottle(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 48), 0.16, -0.04, -0.08, "#d9dde0", (b, h) => { mesh(new THREE.SphereGeometry(0.03, 32, 16), silver, b).position.y = h + 0.022; });
  bottle(new RoundedBoxGeometry(0.075, 0.095, 0.075, 4, 0.008), 0.095, 0.09, 0.05, "#d8ccb8", (b, h) => { mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), black, b).position.y = h + 0.0175; });
  bottle(new THREE.CylinderGeometry(0.028, 0.045, 0.12, 6), 0.12, 0.21, -0.06, "#e6e4df", (b, h) => { mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 24), silver, b).position.y = h + 0.035; });
  spot("fragrances", "Fragrances", g, { pos: [0.85, 1.38, 0.95], target: [0.3, 0.8, -0.35] }, [0.3, 1.12, -0.35]);
}

// ---------- clear speaker on a travertine plinth ----------
const cones = [];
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
  x.fillStyle = "#d8d8d8"; x.textAlign = "center"; x.font = "500 22px Geist, sans-serif"; x.fillText("E K", 128, 120);
  x.font = "500 11px Geist, sans-serif"; ["VOLUME", "BASS", "TREBLE"].forEach((s, i) => x.fillText(s, 52 + i * 76, 214));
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

  // now-playing glass card floating above the speaker
  const sc = document.createElement("canvas"); sc.width = 512; sc.height = 300;
  screenCtx = sc.getContext("2d");
  screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = maxAniso;
  const scr = new THREE.Group(); scr.position.set(0, 1.42, 0); scr.rotation.x = -0.08; g.add(scr);
  mesh(new RoundedBoxGeometry(0.5, 0.3, 0.012, 4, 0.006), mat({ color: "#fff", transmission: 1, roughness: 0.12, thickness: 0.1, ior: 1.4 }), scr, { receive: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, toneMapped: false }));
  face.position.z = 0.0065; scr.add(face);
  spot("music", "Now playing", g, { pos: [3.35, 1.25, 1.05], target: [2.5, 0.85, -0.8] }, [2.55, 1.58, -0.8]);
}

function drawScreen(t) {
  const x = screenCtx, W = 512, H = 300;
  x.clearRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.roundRect(0, 0, W, H, 22); x.fill();
  const gr = x.createLinearGradient(28, 40, 148, 160); gr.addColorStop(0, "#d6d6d9"); gr.addColorStop(1, "#6e6e73");
  x.fillStyle = gr; x.beginPath(); x.roundRect(28, 40, 120, 120, 14); x.fill();
  x.fillStyle = "#6b6b70"; x.font = "500 17px Geist, sans-serif"; x.fillText("NOW PLAYING", 172, 62);
  x.fillStyle = "#111113"; x.font = "500 34px Geist, sans-serif"; x.fillText("Album title", 172, 108);
  x.fillStyle = "#6b6b70"; x.font = "400 24px Geist, sans-serif"; x.fillText("Artist", 172, 142);
  for (let i = 0; i < 24; i++) {
    const h = 8 + (Math.sin(t * 3.1 + i * 0.7) * 0.5 + 0.5) * (Math.sin(t * 1.3 + i * 1.9) * 0.5 + 0.5) * 46;
    x.fillStyle = "#111113"; x.beginPath(); x.roundRect(28 + i * 19.5, 252 - h, 8, h, 4); x.fill();
  }
  const p = (t / 180) % 1;
  x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(28, 270, 456, 4);
  x.fillStyle = "#111113"; x.fillRect(28, 270, 456 * p, 4);
  screenTex.needsUpdate = true;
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

function focus(key, from) {
  focused = key;
  setGoal(spots[key].view);
  section.classList.add("focused");
  panelBody.innerHTML = section.querySelector(`template[data-spot="${key}"]`).innerHTML;
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add("on"));
  setHot(null);
  if (from !== "init") history.replaceState(null, "", `#${key}`);
  document.getElementById("panelClose").focus({ preventScroll: true });
}
function unfocus() {
  if (!focused) return;
  const key = focused;
  focused = null;
  setGoal(HOME);
  section.classList.remove("focused");
  panel.classList.remove("on");
  setTimeout(() => { if (!focused) panel.hidden = true; }, 500);
  if (/^#(wardrobe|fragrances|music)$/.test(location.hash)) history.replaceState(null, "", location.pathname);
  chips.find((c) => c.dataset.spot === key)?.focus({ preventScroll: true });
}
document.getElementById("panelClose").addEventListener("click", unfocus);
addEventListener("keydown", (e) => { if (e.key === "Escape" && focused) unfocus(); });
chips.forEach((c) => {
  c.addEventListener("click", () => focus(c.dataset.spot));
  c.addEventListener("pointerenter", () => setHot(c.dataset.spot));
  c.addEventListener("pointerleave", () => setHot(null));
});

function setHot(key) {
  if (key === hot) return;
  hot = key;
  host.classList.toggle("hot", !!key);
  chips.forEach((c) => c.classList.toggle("hot", c.dataset.spot === key));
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
  const W = innerWidth, wantOff = focused && W > 900 ? Math.min(W * 0.2, 260) : 0;
  viewOff += (wantOff - viewOff) * k;
  if (Math.abs(viewOff) > 0.5) camera.setViewOffset(W, innerHeight, viewOff, 0, W, innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();

  // woofer and tweeters breathe with the (pretend) beat
  const beat = still ? 0 : Math.pow(Math.max(0, Math.sin(t * 7.2)), 6) * 0.5 + Math.sin(t * 21) * 0.08;
  cones.forEach(({ cone, cap, r }) => { const z = 1 + beat * (r > 0.1 ? 0.25 : 0.1); cone.scale.y = z; cap.position.z = -0.03 * z; });
  liquids.forEach((b, i) => { b.rotation.y = Math.sin(t * 0.4 + i) * 0.03; });
  halo.material.opacity += ((hot && !focused ? 0.75 : 0) - halo.material.opacity) * 0.12;
  if (t - lastScreen > 0.08) { drawScreen(t); lastScreen = t; }

  if (hot) {
    v.copy(spots[hot].anchor).project(camera);
    label.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`;
  }
  renderer.render(scene, camera);
}
function loop() { requestAnimationFrame(loop); if (!section.hidden) frame(); }

// compile shaders and paint one frame before revealing, so the first thing you see is interactive
const initial = location.hash.slice(1);
camera.position.copy(camPos); camera.lookAt(camTgt);
(renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(() => {
  frame();
  host.classList.add("ready");
  loader?.classList.add("done");
  setTimeout(() => loader?.remove(), 900);
  if (spots[initial]) { document.body.dataset.page = "home"; focus(initial, "init"); }
  loop();
});
