import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const host = document.getElementById("room");
const section = host.closest("section");
const label = document.getElementById("roomLabel");
const panel = document.getElementById("panel"), panelBody = document.getElementById("panelBody");
const chips = [...document.querySelectorAll(".chips button")];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- renderer, camera, light ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#e9e8e6");
scene.fog = new THREE.Fog("#e9e8e6", 9, 16);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);

scene.add(new THREE.HemisphereLight("#ffffff", "#cfccc7", 0.55));
const sun = new THREE.DirectionalLight("#fffaf2", 2.4);
sun.position.set(-5, 6, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 6;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
scene.add(sun);

const mat = (o) => new THREE.MeshPhysicalMaterial(o);
const mesh = (g, m, parent, { cast = true, receive = true } = {}) => {
  const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = receive; parent.add(x); return x;
};

// ---------- room shell ----------
const wallM = mat({ color: "#efeeeb", roughness: 0.95 });
const floor = mesh(new THREE.PlaneGeometry(14, 14), mat({ color: "#d9d6d1", roughness: 0.75, clearcoat: 0.15 }), scene, { cast: false });
floor.rotation.x = -Math.PI / 2;
const back = mesh(new THREE.PlaneGeometry(14, 6), wallM, scene, { cast: false });
back.position.set(0, 3, -3);
const side = mesh(new THREE.PlaneGeometry(14, 6), wallM, scene, { cast: false });
side.rotation.y = Math.PI / 2; side.position.set(-3, 3, 0);
// window light on the side wall, with mullions
const win = new THREE.Group(); win.position.set(-2.985, 1.75, 0.2); win.rotation.y = Math.PI / 2; scene.add(win);
mesh(new THREE.PlaneGeometry(1.7, 2), new THREE.MeshBasicMaterial({ color: "#ffffff" }), win, { cast: false, receive: false });
const frameM = mat({ color: "#2a2a2c", roughness: 0.5 });
[[0, 0, 0.03, 2], [0, 0, 1.7, 0.03], [-0.85, 0, 0.04, 2.04], [0.85, 0, 0.04, 2.04], [0, 1, 1.74, 0.04], [0, -1, 1.74, 0.04]]
  .forEach(([x, y, w, h]) => { const b = mesh(new THREE.BoxGeometry(w, h, 0.03), frameM, win, { receive: false }); b.position.set(x, y, 0.01); });
// skirting
const skirtM = mat({ color: "#e3e1dd", roughness: 0.8 });
mesh(new THREE.BoxGeometry(14, 0.08, 0.02), skirtM, scene).position.set(0, 0.04, -2.99);
const sk2 = mesh(new THREE.BoxGeometry(14, 0.08, 0.02), skirtM, scene); sk2.rotation.y = Math.PI / 2; sk2.position.set(-2.99, 0.04, 0);
// rug
const rug = mesh(new THREE.CircleGeometry(1.35, 96), mat({ color: "#cdcac4", roughness: 1 }), scene, { cast: false });
rug.rotation.x = -Math.PI / 2; rug.position.set(0.45, 0.004, -0.55);

const spots = {};
function spot(key, name, group, view, anchor) {
  group.userData.spot = key;
  spots[key] = { key, name, group, view, anchor: new THREE.Vector3(...anchor) };
  scene.add(group);
}

// ---------- mannequin ----------
{
  const g = new THREE.Group(); g.position.set(-1.65, 0, -1.7); g.rotation.y = 0.55;
  const form = mat({ color: "#ebe8e3", roughness: 0.55, clearcoat: 0.3 });
  const steel = mat({ color: "#bfbfc2", metalness: 1, roughness: 0.25 });
  mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.025, 64), steel, g).position.y = 0.0125;
  mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.82, 16), steel, g).position.y = 0.43;
  const torsoPts = [[0, .8], [.15, .82], [.19, .92], [.165, 1.05], [.14, 1.12], [.165, 1.26], [.195, 1.38], [.2, 1.47], [.165, 1.54], [.07, 1.585], [.045, 1.6]];
  const torso = mesh(new THREE.LatheGeometry(torsoPts.map(([r, y]) => new THREE.Vector2(r, y)), 64), form, g);
  torso.scale.set(1.25, 1, 0.78);
  mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.12, 32), form, g).position.y = 1.65;
  const head = mesh(new THREE.SphereGeometry(0.105, 48, 32), form, g); head.position.y = 1.82; head.scale.set(0.92, 1.22, 1);
  // a long dark coat over the form, open at the hem
  const coatPts = [[.245, .5], [.24, .7], [.22, .95], [.2, 1.1], [.215, 1.3], [.225, 1.45], [.2, 1.53], [.1, 1.585], [.065, 1.61]];
  const coat = mesh(new THREE.LatheGeometry(coatPts.map(([r, y]) => new THREE.Vector2(r, y)), 64),
    mat({ color: "#1b1b1d", roughness: 0.9, sheen: 1, sheenColor: "#555", side: THREE.DoubleSide }), g);
  coat.scale.set(1.28, 1, 0.84);
  // lapels
  const lapM = mat({ color: "#121214", roughness: 0.7 });
  [-1, 1].forEach((s) => { const l = mesh(new THREE.BoxGeometry(0.06, 0.32, 0.012), lapM, g); l.position.set(0.05 * s, 1.38, 0.19); l.rotation.set(-0.12, 0, 0.32 * s); });
  spot("wardrobe", "Wardrobe", g, { pos: [-0.15, 1.5, 0.9], target: [-1.65, 1.1, -1.7] }, [-1.65, 2.05, -1.7]);
}

// ---------- side table + tray of fragrances ----------
const liquids = [];
{
  const g = new THREE.Group(); g.position.set(0.55, 0, -0.55);
  const marble = mat({ color: "#f4f3f0", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const pedPts = [[.26, 0], [.26, .025], [.07, .06], [.045, .38], [.065, .7], [.2, .72]];
  mesh(new THREE.LatheGeometry(pedPts.map(([r, y]) => new THREE.Vector2(r, y)), 64), mat({ color: "#2b2b2d", roughness: 0.35, metalness: 0.4 }), g);
  mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.045, 96), marble, g).position.y = 0.7425;
  const tray = mesh(new RoundedBoxGeometry(0.66, 0.026, 0.4, 4, 0.012), mat({ color: "#d4d4d7", metalness: 1, roughness: 0.18 }), g);
  tray.position.set(0, 0.778, 0);
  const lip = mesh(new RoundedBoxGeometry(0.62, 0.02, 0.36, 4, 0.01), mat({ color: "#bcbcc0", metalness: 1, roughness: 0.3 }), g);
  lip.position.set(0, 0.784, 0);

  const glass = mat({ color: "#ffffff", transmission: 1, roughness: 0.04, thickness: 0.4, ior: 1.5, clearcoat: 1 });
  const top = 0.791;
  const bottle = (geo, h, x, z, tint, cap) => {
    const b = new THREE.Group(); b.position.set(x, top, z); g.add(b);
    const shell = mesh(geo, glass, b); shell.position.y = h / 2;
    const liq = mesh(geo.clone(), mat({ color: tint, transmission: 0.7, roughness: 0.1, thickness: 0.3 }), b, { cast: false });
    liq.scale.set(0.82, 0.7, 0.82); liq.position.y = h * 0.37;
    cap(b, h);
    liquids.push(b);
    return b;
  };
  const black = mat({ color: "#111", roughness: 0.25, clearcoat: 1 });
  const silver = mat({ color: "#e0e0e3", metalness: 1, roughness: 0.15 });
  bottle(new RoundedBoxGeometry(0.1, 0.13, 0.05, 4, 0.01), 0.13, -0.18, 0.02, "#e8dcc2", (b, h) => {
    mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 32), black, b).position.y = h + 0.025; });
  bottle(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 48), 0.16, -0.04, -0.08, "#d9dde0", (b, h) => {
    mesh(new THREE.SphereGeometry(0.03, 32, 16), silver, b).position.y = h + 0.022; });
  bottle(new RoundedBoxGeometry(0.075, 0.095, 0.075, 4, 0.008), 0.095, 0.09, 0.05, "#d8ccb8", (b, h) => {
    mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), black, b).position.y = h + 0.0175; });
  bottle(new THREE.CylinderGeometry(0.028, 0.045, 0.12, 6), 0.12, 0.21, -0.06, "#e6e4df", (b, h) => {
    mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 24), silver, b).position.y = h + 0.035; });
  spot("fragrances", "Fragrances", g, { pos: [1.05, 1.32, 0.55], target: [0.55, 0.82, -0.55] }, [0.55, 1.12, -0.55]);
}

// ---------- speaker ----------
const rings = [];
let screenTex, screenCtx;
{
  const g = new THREE.Group(); g.position.set(1.95, 0, -2.15);
  const shell = mat({ color: "#151517", roughness: 0.22, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 64), mat({ color: "#2a2a2d", metalness: 1, roughness: 0.3 }), g).position.y = 0.015;
  const body = mesh(new THREE.CapsuleGeometry(0.19, 0.95, 16, 64), shell, g); body.position.y = 0.72;
  const ringM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true });
  [0.55, 0.72, 0.89].forEach((y) => { const r = mesh(new THREE.TorusGeometry(0.192, 0.004, 8, 96), ringM.clone(), g, { cast: false, receive: false }); r.rotation.x = Math.PI / 2; r.position.y = y; rings.push(r); });
  // floating glass display with what's playing
  const c = document.createElement("canvas"); c.width = 512; c.height = 300;
  screenCtx = c.getContext("2d");
  screenTex = new THREE.CanvasTexture(c); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 4;
  const scr = new THREE.Group(); scr.position.set(-0.52, 1.28, 0.25); scr.rotation.y = 0.45; g.add(scr);
  mesh(new RoundedBoxGeometry(0.5, 0.3, 0.012, 4, 0.006), mat({ color: "#fff", transmission: 1, roughness: 0.12, thickness: 0.1, ior: 1.4 }), scr, { receive: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, toneMapped: false }));
  face.position.z = 0.0065; scr.add(face);
  spot("music", "Now playing", g, { pos: [2.75, 1.5, 0.35], target: [1.8, 0.95, -2.1] }, [1.95, 1.62, -2.15]);
}

function drawScreen(t) {
  const x = screenCtx, W = 512, H = 300;
  x.clearRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.roundRect(0, 0, W, H, 22); x.fill();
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
const halo = mesh(new THREE.RingGeometry(0.42, 0.5, 96), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false }), scene, { cast: false, receive: false });
halo.rotation.x = -Math.PI / 2; halo.position.y = 0.008;

// ---------- camera moves ----------
const HOME = { pos: [4.4, 2.45, 4.3], target: [0.15, 0.95, -1.05] };
const camPos = new THREE.Vector3(...HOME.pos).add(new THREE.Vector3(1.2, 0.6, 1.4)), camTgt = new THREE.Vector3(...HOME.target);
const goalPos = new THREE.Vector3(...HOME.pos), goalTgt = new THREE.Vector3(...HOME.target);
let focused = null, hot = null;
const pointer = new THREE.Vector2(9, 9), sway = new THREE.Vector2();

function setGoal(v) { goalPos.set(...v.pos); goalTgt.set(...v.target); if (still) { camPos.copy(goalPos); camTgt.copy(goalTgt); } }

function focus(key, from) {
  const s = spots[key];
  focused = key;
  setGoal(s.view);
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
const groups = () => Object.values(spots).map((s) => s.group);
function pick() {
  ray.setFromCamera(pointer, camera);
  for (const hit of ray.intersectObjects(groups(), true)) {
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
  camera.fov = w < 700 ? 48 : 34;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

const clock = new THREE.Clock();
let lastScreen = -1, viewOff = 0;
const v = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  if (section.hidden) return;
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const k = 1 - Math.pow(0.0025, dt);
  // gentle parallax toward the pointer while browsing the whole room
  const px = Math.abs(pointer.x) > 1 ? 0 : pointer.x, py = Math.abs(pointer.y) > 1 ? 0 : pointer.y;
  sway.lerp(new THREE.Vector2(focused || still ? 0 : px, focused || still ? 0 : py), k * 0.5);
  camPos.lerp(goalPos, k); camTgt.lerp(goalTgt, k);
  camera.position.copy(camPos).add(v.set(sway.x * 0.45, sway.y * 0.22, -sway.x * 0.3));
  camera.lookAt(camTgt);
  // slide the framing left so the focused object sits beside the panel, not under it
  const W = innerWidth, wantOff = focused && W > 900 ? Math.min(W * 0.2, 260) : 0;
  viewOff += (wantOff - viewOff) * k;
  if (Math.abs(viewOff) > 0.5) camera.setViewOffset(W, innerHeight, viewOff, 0, W, innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();

  rings.forEach((r, i) => { r.material.opacity = 0.35 + 0.65 * (Math.sin(t * 2.2 - i * 0.9) * 0.5 + 0.5); });
  liquids.forEach((b, i) => { b.rotation.y = Math.sin(t * 0.4 + i) * 0.03; });
  halo.material.opacity += ((hot && !focused ? 0.75 : 0) - halo.material.opacity) * 0.12;
  if (t - lastScreen > 0.08) { drawScreen(t); lastScreen = t; }

  if (hot) {
    v.copy(spots[hot].anchor).project(camera);
    label.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`;
  }
  renderer.render(scene, camera);
}

// deep links like #fragrances open straight onto that object
const initial = location.hash.slice(1);
document.fonts.ready.then(() => {
  host.classList.add("ready");
  if (spots[initial]) { document.body.dataset.page = "home"; focus(initial, "init"); }
  loop();
});
