// La Graziosa — il racconto in 3D: una giornata in fattoria, dall'alba al tramonto, guidata dallo scorrimento
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { SimplexNoise } from "three/addons/math/SimplexNoise.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { makeProduct, cassetta } from "./models.js";
import * as TX from "./textures.js";

const story = document.querySelector(".story"), stage = document.querySelector(".story-stage"), canvas = document.querySelector("#scene");
const chapters = [...document.querySelectorAll(".chapter")], dots = [...document.querySelectorAll(".story-dots i")];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (t) => t * t * (3 - 2 * t);
const back = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const rnd = TX.mulberry(2026);
const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// coordinate UV in metri, così le texture non si deformano su facce di misure diverse
function worldUV(geo, s = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); } uv[i * 2] = u * s; uv[i * 2 + 1] = v * s; }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return geo;
}

function build(tier) {
  const HI = tier === "hi";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(HI ? 1.75 : 1.25, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2("#d8e4ea", 0.0042);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 2000);
  const MS = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.92, ...o });
  const mesh = (geo, m, parent, x = 0, y = 0, z = 0, cast = true) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = cast; k.receiveShadow = true; (parent || scene).add(k); return k; };

  // ---------------- cielo, sole, ambiente ----------------
  const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
  const U = sky.material.uniforms; U.mieCoefficient.value = 0.004; U.mieDirectionalG.value = 0.82;
  const skyScene = new THREE.Scene(), skyEnv = new Sky(); skyEnv.scale.setScalar(4000); skyEnv.material.uniforms = U; skyScene.add(skyEnv);
  const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null, envT = -1;
  const sun = new THREE.DirectionalLight("#fff", 3); sun.castShadow = true; sun.shadow.mapSize.set(HI ? 4096 : 2048, HI ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight("#cfe3ff", "#5a6a3a", 0.35); scene.add(hemi);
  const sunDir = new THREE.Vector3();

  // ---------------- terreno ----------------
  const simplex = new SimplexNoise({ random: TX.mulberry(7) });
  const fbm = (x, z) => simplex.noise(x * 0.012, z * 0.012) * 1 + simplex.noise(x * 0.03, z * 0.03) * 0.35 + simplex.noise(x * 0.09, z * 0.09) * 0.08;
  const hgt = (x, z) => { const d = Math.hypot(x * 0.9, z - 4); const k = smooth(clamp((d - 20) / 40)); const far = smooth(clamp((Math.hypot(x, z) - 90) / 140)); return fbm(x, z) * 7 * k + k * 1.2 + far * 38 * (0.6 + simplex.noise(x * 0.006, z * 0.006) * 0.4) + (fbm(x * 2, z * 2) * 0.12); };
  let gg = new THREE.PlaneGeometry(900, 900, HI ? 260 : 170, HI ? 260 : 170); gg.rotateX(-Math.PI / 2);
  { const p = gg.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), lo = new THREE.Color("#7FA352"), hi = new THREE.Color("#B6B66A"), wood2 = new THREE.Color("#4E6B3A");
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = hgt(x, z); p.setY(i, y); const forest = clamp((y - 8) / 18) * clamp(simplex.noise(x * 0.02, z * 0.02) + 0.6); c.copy(lo).lerp(hi, clamp(simplex.noise(x * 0.03 + 9, z * 0.03) * 0.5 + 0.35)).lerp(wood2, forest); col.set([c.r, c.g, c.b], i * 3); }
    gg.setAttribute("color", new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals(); }
  const meadow = TX.meadow([150, 150]);
  const ground = mesh(gg, new THREE.MeshStandardMaterial({ map: meadow.map, normalMap: meadow.normalMap, normalScale: V2(0.6, 0.6), vertexColors: true, roughness: 1 }), scene, 0, 0, 0, false);

  // sentiero di ghiaia che arriva al casale
  const pathCurve = new THREE.CatmullRomCurve3([V3(1.3, 0, 3.2), V3(1.8, 0, 9), V3(0.2, 0, 16), V3(-1.5, 0, 24), V3(0.5, 0, 34), V3(4, 0, 48)]);
  { const N = 160, pos = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const t = i / N, p = pathCurve.getPointAt(t), tg = pathCurve.getTangentAt(t), side = V3(-tg.z, 0, tg.x).normalize(), w = 1.25 + Math.sin(t * 19) * 0.12;
      [-1, 1].forEach((s) => { const x = p.x + side.x * w * s, z = p.z + side.z * w * s; pos.push(x, hgt(x, z) + 0.03, z); uv.push((s + 1) * 0.6, t * 40); }); if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx); pg.computeVertexNormals();
    const gr = TX.gravel([1, 1]); mesh(pg, MS(gr, { polygonOffset: true, polygonOffsetFactor: -2 }), scene, 0, 0, 0, false); }
  const pathPts = pathCurve.getSpacedPoints(80);
  const nearPath = (x, z, r) => pathPts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);

  // ---------------- materiali ----------------
  const stone = TX.stone([1, 1]), plaster = TX.plaster([1, 1]), tiles = TX.tiles([1, 1]), woodT = TX.wood("#9C7148", [1, 1], 5), woodD = TX.wood("#6E5035", [1, 1], 4), bark = TX.bark();
  const stoneM = MS(stone, { color: "#ffffff" }), plasterM = MS(plaster, { color: "#F2E3C6" }), roofM = MS(tiles, { roughness: 0.85 }), woodM = MS(woodT, { roughness: 0.8 }), darkWoodM = MS(woodD, { roughness: 0.85 });
  const shutterM = MS(woodT, { color: "#6F8F6A", roughness: 0.75 });
  let _pl; const planksM0 = () => _pl || (_pl = MS(TX.wood("#8F6A45", [1, 1], 7), { roughness: 0.85 })); const furT0 = TX.fur();
  const winM = new THREE.MeshStandardMaterial({ color: "#2B3A44", roughness: 0.15, metalness: 0.2, emissive: "#FFB458", emissiveIntensity: 0 });

  // ---------------- edifici ----------------
  function house(w, d, h, wallM, { pitch = 0.42, over = 0.5 } = {}) {
    const g = new THREE.Group();
    mesh(worldUV(new THREE.BoxGeometry(w, h, d), 0.42), wallM, g, 0, h / 2, 0);
    const ht = (d / 2) * Math.tan(pitch); const tri = new THREE.Shape([V2(-d / 2, 0), V2(d / 2, 0), V2(0, ht)]);
    const pg = new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }); pg.translate(0, 0, -w / 2); pg.rotateY(Math.PI / 2); mesh(worldUV(pg, 0.42), wallM, g, 0, h, 0);
    const L = (d / 2 + over) / Math.cos(pitch);
    [-1, 1].forEach((s) => { const r = mesh(worldUV(new THREE.BoxGeometry(w + over * 2, 0.14, L), 0.62), roofM, g, 0, h + ht - ((d / 2 + over) / 2) * Math.tan(pitch) + 0.1, s * (d / 2 + over) / 2); r.rotation.x = s * pitch; });
    const ridge = mesh(new THREE.CylinderGeometry(0.13, 0.13, w + over * 2, 12), roofM, g, 0, h + ht + 0.12, 0); ridge.rotation.z = Math.PI / 2;
    return g;
  }
  function windowAt(parent, x, y, z, rotY, w = 0.95, hh = 1.25, open = true) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
    mesh(new THREE.BoxGeometry(w + 0.24, hh + 0.24, 0.12), plasterM, g, 0, 0, 0.02);
    mesh(new THREE.BoxGeometry(w, hh, 0.04), winM, g, 0, 0, 0.07, false);
    mesh(new THREE.BoxGeometry(w, 0.05, 0.05), darkWoodM, g, 0, 0, 0.1); mesh(new THREE.BoxGeometry(0.05, hh, 0.05), darkWoodM, g, 0, 0, 0.1);
    mesh(new THREE.BoxGeometry(w + 0.4, 0.09, 0.3), stoneM, g, 0, -hh / 2 - 0.14, 0.12);
    if (open) [-1, 1].forEach((s) => { const sh = new THREE.Group(); sh.position.set(s * (w / 2 + 0.06), 0, 0.1); sh.rotation.y = s * -2.2; g.add(sh); mesh(new RoundedBoxGeometry(w / 2, hh, 0.05, 2, 0.01), shutterM, sh, s * w / 4, 0, 0); });
    return g;
  }
  // casale principale
  const casale = new THREE.Group(); scene.add(casale);
  const main = house(10, 6.4, 5.6, stoneM); casale.add(main);
  const tower = house(4, 4.6, 7.6, plasterM, { pitch: 0.38, over: 0.45 }); tower.position.set(-4.6, 0, -0.9); casale.add(tower);
  [[-3.1, 1.6], [0.2, 1.6], [3.7, 1.6], [-3.1, 4.2], [0.2, 4.2], [3.7, 4.2]].forEach(([x, y], i) => { if (i === 1) return; windowAt(casale, x, y, 3.2, 0); });
  windowAt(casale, -4.6, 6.1, 1.4, 0, 0.8, 1.05); windowAt(casale, 5.0, 4.2, 0, Math.PI / 2, 0.95, 1.25);
  // porta con architrave
  mesh(new RoundedBoxGeometry(1.3, 2.3, 0.12, 2, 0.02), darkWoodM, casale, 0.2, 1.15, 3.22); mesh(new THREE.BoxGeometry(1.8, 0.32, 0.4), stoneM, casale, 0.2, 2.5, 3.25);
  mesh(new THREE.BoxGeometry(2.2, 0.2, 1.2), stoneM, casale, 0.2, 0.1, 3.75);
  // camino
  mesh(worldUV(new THREE.BoxGeometry(0.8, 2.4, 0.8), 0.42), stoneM, casale, 2.8, 7.4, -1.1); mesh(new THREE.BoxGeometry(1.1, 0.1, 1.1), roofM, casale, 2.8, 8.65, -1.1);
  // vasi di terracotta con lavanda vicino alla porta
  const potM = new THREE.MeshStandardMaterial({ color: "#B5603E", roughness: 0.8 });
  [[-1.2, 3.9], [1.6, 3.9], [-6.2, 2.0]].forEach(([x, z]) => { const pot = mesh(new THREE.LatheGeometry([V2(0, 0), V2(0.32, 0), V2(0.42, 0.55), V2(0.47, 0.62), V2(0.44, 0.65)], 24), potM, casale, x, 0, z); const lavM = new THREE.MeshStandardMaterial({ color: "#7F6BC0", roughness: 0.85 }), stemM2 = new THREE.MeshStandardMaterial({ color: "#7D8C6A", roughness: 0.9 });
    mesh(new THREE.SphereGeometry(0.38, 16, 10), stemM2, casale, x, 0.62, z).scale.set(1, 0.45, 1);
    for (let i = 0; i < 34; i++) { const a = rnd() * 7, rr = rnd() * 0.32, sp = mesh(new THREE.ConeGeometry(0.035, 0.32, 5), lavM, casale, x + Math.cos(a) * rr, 0.85 + rnd() * 0.18, z + Math.sin(a) * rr); sp.rotation.set((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5); } });

  // fienile in pietra e legno
  const barn = new THREE.Group(); barn.position.set(-15, hgt(-15, -3), -3); barn.rotation.y = 0.32; scene.add(barn);
  mesh(worldUV(new THREE.BoxGeometry(7, 1.6, 9), 0.42), stoneM, barn, 0, 0.8, 0);
  const planksM = MS(TX.wood("#8A6440", [1, 1], 8), { roughness: 0.85 }); { const t = planksM.map; t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; planksM.normalMap.center.set(0.5, 0.5); planksM.normalMap.rotation = Math.PI / 2; }
  const upper = house(7, 9, 3.6, planksM, { pitch: 0.5, over: 0.6 }); upper.position.y = 1.6; barn.add(upper);
  mesh(new THREE.BoxGeometry(2.6, 3.2, 0.12), darkWoodM, barn, 0, 1.6, 4.56);
  // pozzo
  const well = new THREE.Group(); well.position.set(-4.2, 0, 7); scene.add(well);
  mesh(worldUV(new THREE.CylinderGeometry(0.9, 0.95, 0.95, 24, 1), 0.5), stoneM, well, 0, 0.47, 0);
  mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.02, 24), new THREE.MeshStandardMaterial({ color: "#1b2a30", roughness: 0.05, metalness: 0.4 }), well, 0, 0.85, 0, false);
  [-0.8, 0.8].forEach((x) => mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), darkWoodM, well, x, 1.4, 0)); mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 10), darkWoodM, well, 0, 2.15, 0).rotation.z = Math.PI / 2;
  const wr = mesh(new THREE.ConeGeometry(1.4, 0.7, 4), roofM, well, 0, 2.65, 0); wr.rotation.y = Math.PI / 4;

  // ---------------- pergolato con il tavolo del laboratorio ----------------
  const perg = new THREE.Group(); perg.position.set(6.2, 0, 5.4); scene.add(perg);
  [[-3, -1.8], [3, -1.8], [-3, 2], [3, 2]].forEach(([x, z]) => mesh(new RoundedBoxGeometry(0.22, 2.9, 0.22, 2, 0.04), darkWoodM, perg, x, 1.45, z));
  [-1.8, 2].forEach((z) => mesh(new THREE.BoxGeometry(6.6, 0.2, 0.18), darkWoodM, perg, 0, 2.95, z));
  for (let i = -3; i <= 3; i += 0.75) mesh(new THREE.BoxGeometry(0.1, 0.12, 4.4), woodM, perg, i, 3.1, 0.1);
  { // foglie di vite sul pergolato
    const leaf = new THREE.CircleGeometry(0.16, 5); leaf.rotateX(-Math.PI / 2);
    const n = HI ? 1400 : 700, im = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.75, side: THREE.DoubleSide }), n); im.castShadow = true; im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 6.6, z = (rnd() - 0.5) * 4.4 + 0.1; if (rnd() > 0.55 + Math.sin(x * 1.3) * 0.25) { x; } e.set((rnd() - 0.5) * 1.2, rnd() * 6, (rnd() - 0.5) * 1.2); q.setFromEuler(e); const s = 0.7 + rnd() * 0.8; m4.compose(V3(x, 3.18 + rnd() * 0.25, z), q, V3(s, s, s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set("#4E7A35").lerp(new THREE.Color("#8DAA4B"), rnd())); }
    perg.add(im);
    const grapeM = new THREE.MeshPhysicalMaterial({ color: "#3E2245", roughness: 0.3, clearcoat: 0.5 });
    [[-1.8, 1.2], [1.1, -1.1], [2.4, 1.6]].forEach(([x, z]) => { for (let k = 0; k < 18; k++) mesh(new THREE.SphereGeometry(0.045, 8, 6), grapeM, perg, x + (rnd() - 0.5) * 0.14, 2.95 - k * 0.025 - rnd() * 0.05, z + (rnd() - 0.5) * 0.14); });
  }
  const table = new THREE.Group(); table.position.set(6.2, 0, 5.4); table.rotation.y = -0.3; scene.add(table);
  mesh(new RoundedBoxGeometry(3.8, 0.12, 1.5, 3, 0.03), MS(TX.wood("#B08355", [1, 1], 4), { roughness: 0.7 }), table, 0, 1.0, 0);
  [[1.7, 0.6], [1.7, -0.6], [-1.7, 0.6], [-1.7, -0.6]].forEach(([x, z]) => mesh(new RoundedBoxGeometry(0.12, 0.96, 0.12, 2, 0.02), darkWoodM, table, x, 0.48, z));
  const linen = mesh(new THREE.BoxGeometry(1.2, 0.01, 1.5), new THREE.MeshStandardMaterial({ color: "#EFE6D2", roughness: 1 }), table, -0.6, 1.065, 0, false);
  const crateRoot = new THREE.Group(), crateStart = V3(1.05, 1.06, 0); crateRoot.position.copy(crateStart); table.add(crateRoot);
  const crate = cassetta(); crateRoot.add(crate);
  const goods = [["caprino", null, -1.45, 0.25, -0.42, 0.18, 0.55], ["uova", null, -0.9, -0.32, 0.0, -0.2, 0.5], ["formaggio", "#F1E4B8", -0.25, 0.22, 0.42, 0.2, 0.48], ["ciliegie", null, -0.85, 0.42, -0.4, -0.22, 0.5], ["zafferano", null, -1.55, -0.35, 0.42, -0.22, 0.62], ["ricotta", null, -0.2, -0.4, 0.02, 0.22, 0.5]]
    .map(([k, c, x, z, cx, cz, sc], i) => { const g = makeProduct(k, c); g.scale.setScalar(sc); g.userData = { from: V3(x - crateStart.x, 0, z), to: V3(cx, 0.1, cz), i, s: sc }; crateRoot.add(g); return g; });
  const candleLight = new THREE.PointLight("#FFB25A", 0, 6, 2); candleLight.position.set(0, 2.6, 0); table.add(candleLight);

  // ---------------- la macchina della Graziosa: consegna lei, di persona ----------------
  const car = new THREE.Group(); scene.add(car);
  const wheels = [], lamps = new THREE.MeshStandardMaterial({ color: "#FFF4D6", emissive: "#FFD58A", emissiveIntensity: 0, roughness: 0.2 });
  { const paint = new THREE.MeshPhysicalMaterial({ color: "#3E9F99", roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2, metalness: 0.1 }), trim = new THREE.MeshStandardMaterial({ color: "#2A2D2E", roughness: 0.7 }), glassM = new THREE.MeshPhysicalMaterial({ color: "#1F2A30", roughness: 0.05, metalness: 0.3, clearcoat: 1 });
    mesh(new RoundedBoxGeometry(3.3, 0.72, 1.56, 4, 0.12), paint, car, 0, 0.66, 0);
    mesh(new RoundedBoxGeometry(2.05, 0.66, 1.46, 4, 0.08), glassM, car, -0.3, 1.33, 0);
    mesh(new RoundedBoxGeometry(2.12, 0.08, 1.5, 3, 0.03), paint, car, -0.3, 1.68, 0);
    [[-1.29, 0.66], [0.69, 0.66], [-0.3, 0.7]].forEach(([x, w], i) => [-1, 1].forEach((k) => i < 2 ? mesh(new THREE.BoxGeometry(0.1, 0.66, 0.06), paint, car, x + (i ? 0.02 : 0), 1.33, k * 0.715) : mesh(new THREE.BoxGeometry(0.06, 0.66, 0.05), paint, car, x, 1.33, k * 0.72)));
    mesh(new RoundedBoxGeometry(0.16, 0.22, 1.6, 2, 0.05), trim, car, 1.66, 0.42, 0); mesh(new RoundedBoxGeometry(0.16, 0.22, 1.6, 2, 0.05), trim, car, -1.66, 0.42, 0);
    [-0.52, 0.52].forEach((z) => { const l = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), lamps, car, 1.66, 0.74, z, false); l.rotation.z = Math.PI / 2; });
    [-0.6, 0.6].forEach((z) => mesh(new THREE.BoxGeometry(0.04, 0.14, 0.18), new THREE.MeshStandardMaterial({ color: "#B3261E", emissive: "#600", roughness: 0.3 }), car, -1.67, 0.82, z, false));
    // portapacchi sul tetto
    [-0.85, 0.25].forEach((x) => mesh(new THREE.BoxGeometry(0.06, 0.06, 1.5), trim, car, x, 1.76, 0)); [-0.62, 0.62].forEach((z) => mesh(new THREE.BoxGeometry(1.3, 0.05, 0.05), trim, car, -0.3, 1.8, z));
    // il logo sulle portiere
    const logoM = new THREE.MeshStandardMaterial({ map: TX.logoTex(512), roughness: 0.5, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    [-1, 1].forEach((k) => { const d = mesh(new THREE.CircleGeometry(0.29, 40), logoM, car, 0.25, 0.68, k * 0.785, false); d.rotation.y = k > 0 ? 0 : Math.PI; });
    const tyre = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 28); tyre.rotateX(Math.PI / 2); const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.26, 18); hub.rotateX(Math.PI / 2);
    [[1.08, 0.7], [1.08, -0.7], [-1.08, 0.7], [-1.08, -0.7]].forEach(([x, z]) => { const w = new THREE.Group(); w.position.set(x, 0.33, z); car.add(w); mesh(tyre, new THREE.MeshStandardMaterial({ color: "#1d1d1d", roughness: 0.85 }), w); mesh(hub, new THREE.MeshStandardMaterial({ color: "#C9CCCC", metalness: 0.7, roughness: 0.35 }), w); wheels.push(w); }); }
  const carU0 = 0.12, carU1 = 0.45, roofP = V3(-0.3, 1.83, 0), tg0 = V3(0, 0, 0);
  function placeCar(u) { const p = pathCurve.getPointAt(u), tg = pathCurve.getTangentAt(u, tg0); car.position.set(p.x, hgt(p.x, p.z) + 0.02, p.z); car.rotation.y = Math.atan2(-tg.z, tg.x); }
  placeCar(carU0);

  // ---------------- pollaio con le galline ----------------
  const coop = new THREE.Group(); coop.position.set(-2.4, hgt(-2.4, 15), 15.2); coop.rotation.y = 0.5; scene.add(coop);
  { const hut = house(1.9, 1.5, 1.05, planksM0(), { pitch: 0.5, over: 0.18 }); hut.position.y = 0.55; coop.add(hut);
    [[-0.85, -0.65], [0.85, -0.65], [-0.85, 0.65], [0.85, 0.65]].forEach(([x, z]) => mesh(new THREE.BoxGeometry(0.09, 0.6, 0.09), darkWoodM, coop, x, 0.3, z));
    mesh(new THREE.BoxGeometry(0.42, 0.5, 0.04), new THREE.MeshStandardMaterial({ color: "#1c1612", roughness: 1 }), coop, 0.35, 0.86, 0.77, false);
    const ramp = mesh(new THREE.BoxGeometry(0.38, 0.04, 1.25), woodM, coop, 0.35, 0.3, 1.3); ramp.rotation.x = 0.46;
    for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.36, 0.03, 0.03), darkWoodM, coop, 0.35, 0.12 + i * 0.11, 1.78 - i * 0.24); }
  function hen(body, tailC, s = 1, rooster = false) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: body, roughness: 0.95, map: furT0.map }), red = new THREE.MeshStandardMaterial({ color: "#C8241B", roughness: 0.6 }), yel = new THREE.MeshStandardMaterial({ color: "#E3A531", roughness: 0.5 });
    const b = mesh(new THREE.SphereGeometry(0.17, 16, 12), m, g, 0, 0.27, 0); b.scale.set(1.3, 1, 0.92);
    const tail = mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshStandardMaterial({ color: tailC || body, roughness: 0.7, metalness: rooster ? 0.25 : 0 }), g, -0.2, 0.39, 0); tail.scale.set(0.6, rooster ? 1.9 : 1.2, 0.35); tail.rotation.z = 0.5;
    const head = new THREE.Group(); head.position.set(0.18, 0.4, 0); head.name = "head"; g.add(head);
    mesh(new THREE.SphereGeometry(0.075, 12, 10), m, head, 0.02, 0.06, 0);
    for (let i = 0; i < (rooster ? 4 : 3); i++) mesh(new THREE.SphereGeometry(rooster ? 0.03 : 0.02, 8, 6), red, head, -0.02 + i * 0.025, 0.14 + Math.sin(i) * 0.01, 0);
    mesh(new THREE.SphereGeometry(0.022, 8, 6), red, head, 0.08, 0.0, 0).scale.set(0.8, 1.5, 0.6);
    const beak = mesh(new THREE.ConeGeometry(0.02, 0.06, 6), yel, head, 0.11, 0.06, 0); beak.rotation.z = -Math.PI / 2;
    [-1, 1].forEach((k) => { mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), yel, g, 0.02, 0.08, k * 0.05, false); });
    g.scale.setScalar(0.8 * s * (rooster ? 1.2 : 1)); return g;
  }
  const hens = [["#7B3E1C", "#4A2412"], ["#F1ECE2"], ["#8C4A22", "#3B2414"], ["#141312", "#16352C", 1, true], ["#F1ECE2"], ["#A0602E", "#5A3018"], ["#D9CFC0"], ["#7B3E1C", "#4A2412"]]
    .map(([c, tc, sc, roo], i) => { const h = hen(c, tc, sc || 1, roo); const a = i * 0.9, r = 1.2 + (i % 3) * 0.7; h.userData = { cx: -2.4 + Math.cos(a) * r * 0.4 + 0.6, cz: 16.6 + Math.sin(a) * r * 0.6, r: 0.35 + (i % 4) * 0.15, sp: 0.18 + (i % 3) * 0.07, ph: i * 1.7 }; scene.add(h); return h; });
  const zaff = (() => { // campo di zafferano: filari di terra lavorata con i fiori viola
    const g = new THREE.Group(); g.position.set(20, 0, -2); g.rotation.y = -0.4; scene.add(g);
    const tuft = new THREE.ConeGeometry(0.1, 0.24, 5, 1, true); tuft.translate(0, 0.12, 0);
    const cup = new THREE.LatheGeometry([V2(0, 0), V2(0.035, 0.01), V2(0.07, 0.07), V2(0.075, 0.11), V2(0.07, 0.12)], 8); cup.translate(0, 0.16, 0);
    const rows = 12, per = 34, n = rows * per, tf = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ color: "#5F7F3A", roughness: 0.9, side: THREE.DoubleSide }), n), fl = new THREE.InstancedMesh(cup, new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.5, sheen: 0.5, sheenColor: "#E8DCFF", side: THREE.DoubleSide }), n * 2);
    tf.receiveShadow = true; fl.castShadow = true; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); let k = 0;
    for (let r = 0; r < rows; r++) { const x = r * 1.25, wx = 20 + x * Math.cos(0.4), wz = -2 - x * Math.sin(0.4);
      const bed = mesh(worldUV(new THREE.BoxGeometry(0.75, 0.16, per * 0.62 + 0.6), 1), MS(TX.soil([1, 1]), { roughness: 1 }), g, x, hgt(wx, wz) + 0.04, 0, false); bed.receiveShadow = true;
      for (let j = 0; j < per; j++) { const z = j * 0.62 - per * 0.31 + (r % 2) * 0.3, wx2 = 20 + x * Math.cos(0.4) + z * Math.sin(0.4), wz2 = -2 - x * Math.sin(0.4) + z * Math.cos(0.4), y = hgt(wx2, wz2) + 0.12, i = r * per + j;
        m4.compose(V3(x + (rnd() - 0.5) * 0.2, y, z), q.identity(), V3(1, 0.8 + rnd() * 0.5, 1)); tf.setMatrixAt(i, m4);
        for (let f = 0; f < 2; f++) { e.set((rnd() - 0.5) * 0.4, rnd() * 6, (rnd() - 0.5) * 0.4); q.setFromEuler(e); m4.compose(V3(x + (rnd() - 0.5) * 0.3, y, z + (rnd() - 0.5) * 0.3), q, V3(1, 0.8 + rnd() * 0.4, 1)); fl.setMatrixAt(k, m4); fl.setColorAt(k++, c.set("#6B3FB0").lerp(new THREE.Color("#9C7AD8"), rnd())); } } }
    g.add(tf, fl); return g; })();

  // ---------------- orto ----------------
  const orto = new THREE.Group(); orto.position.set(8.8, 0, 13.5); orto.rotation.y = -0.15; scene.add(orto);
  const soilT = TX.soil([1, 1]), soilM = MS(soilT, { roughness: 1 }), lettuceM = new THREE.MeshStandardMaterial({ color: "#86B256", roughness: 0.7 }), leafM = new THREE.MeshStandardMaterial({ color: "#4F7D34", roughness: 0.8 });
  for (let r = 0; r < 4; r++) { const z = r * 1.6 - 2.4; mesh(worldUV(new THREE.BoxGeometry(6, 0.3, 1.0), 1), soilM, orto, 0, 0.15, z); [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(6.1, 0.34, 0.07), darkWoodM, orto, 0, 0.17, z + s * 0.52));
    for (let k = 0; k < 9; k++) { const x = k * 0.66 - 2.64;
      if (r === 0) { const st = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), darkWoodM, orto, x, 1.1, z); for (let f = 0; f < 6; f++) mesh(new THREE.IcosahedronGeometry(0.17, 1), leafM, orto, x + (rnd() - 0.5) * 0.3, 0.6 + f * 0.22, z + (rnd() - 0.5) * 0.3); for (let f = 0; f < 4; f++) mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshPhysicalMaterial({ color: f % 3 ? "#D2382A" : "#E5702E", roughness: 0.3, clearcoat: 0.6 }), orto, x + (rnd() - 0.5) * 0.25, 0.65 + f * 0.25, z + 0.17); st; }
      else if (r === 3) { // girasoli
        const g = new THREE.Group(); g.position.set(x, 0.3, z); g.rotation.y = 0.2; orto.add(g); mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.1, 8), leafM, g, 0, 1.05, 0);
        for (let l = 0; l < 3; l++) { const lf = mesh(new THREE.SphereGeometry(0.16, 10, 6), leafM, g, (l % 2 ? 0.15 : -0.15), 0.6 + l * 0.45, 0); lf.scale.set(1.4, 0.25, 0.9); }
        const head = new THREE.Group(); head.position.set(0, 2.1, 0.08); head.rotation.x = -0.35; head.userData.sunflower = true; g.add(head);
        mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 24), new THREE.MeshStandardMaterial({ color: "#4A2F1A", roughness: 1 }), head, 0, 0, 0).rotation.x = Math.PI / 2;
        for (let p = 0; p < 18; p++) { const a = (p / 18) * Math.PI * 2, pet = mesh(new THREE.SphereGeometry(0.1, 8, 4), new THREE.MeshStandardMaterial({ color: "#F2B71F", roughness: 0.6 }), head, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.01); pet.scale.set(1.6, 0.55, 0.15); pet.rotation.z = a; } }
      else { const l = mesh(new THREE.IcosahedronGeometry(0.22, 2), lettuceM, orto, x, 0.42, z); l.scale.set(1, 0.65, 1); const l2 = mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshStandardMaterial({ color: r === 1 ? "#A8C870" : "#6E2E4A", roughness: 0.7 }), orto, x, 0.52, z); l2.scale.set(1, 0.7, 1); } } }

  // ---------------- recinto e capre ----------------
  const pen = new THREE.Group(); pen.position.set(-7.5, 0, 10); scene.add(pen);
  { const R = 4.4, n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 7), darkWoodM, pen, x, 0.55, z);
      if (i !== 2) { const a2 = ((i + 0.5) / n) * Math.PI * 2, len = 2 * R * Math.sin(Math.PI / n) + 0.1; [0.4, 0.85].forEach((y) => { const r = mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 6), woodM, pen, Math.cos(a2) * R * Math.cos(Math.PI / n), y, Math.sin(a2) * R * Math.cos(Math.PI / n)); r.rotation.set(0, -a2, Math.PI / 2); }); } } }
  const furT = TX.fur();
  function goat(color, accent) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, map: furT.map, normalMap: furT.normalMap, roughness: 0.95 }), d = new THREE.MeshStandardMaterial({ color: accent || color, roughness: 0.9 }), hoof = new THREE.MeshStandardMaterial({ color: "#3a3028", roughness: 0.6 });
    const body = mesh(new THREE.CapsuleGeometry(0.26, 0.62, 8, 16), m, g, 0, 0.78, 0); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.92);
    const neck = mesh(new THREE.CapsuleGeometry(0.11, 0.3, 6, 10), m, g, 0.48, 1.0, 0); neck.rotation.z = -0.75;
    const head = new THREE.Group(); head.position.set(0.66, 1.17, 0); head.name = "head"; g.add(head);
    const skull = mesh(new THREE.CapsuleGeometry(0.1, 0.22, 6, 12), m, head, 0.08, 0, 0); skull.rotation.z = Math.PI / 2 + 0.6;
    const muzzle = mesh(new THREE.SphereGeometry(0.08, 12, 8), d, head, 0.22, -0.12, 0); muzzle.scale.set(1.1, 0.85, 0.9);
    [-1, 1].forEach((s) => { const ear = mesh(new THREE.SphereGeometry(0.08, 10, 6), m, head, -0.02, 0.04, s * 0.13); ear.scale.set(1.5, 0.35, 0.6); ear.rotation.set(s * 0.6, 0, -0.4);
      const horn = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(0, 0, 0), V3(-0.1, 0.16, s * 0.02), V3(-0.22, 0.14, s * 0.05)), 8, 0.018, 6), new THREE.MeshStandardMaterial({ color: "#9A8A70", roughness: 0.5 }), head, 0.0, 0.08, s * 0.05);
      const eye = mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshStandardMaterial({ color: "#1a140e", roughness: 0.1 }), head, 0.12, 0.02, s * 0.085, false); horn; eye; });
    const beard = mesh(new THREE.ConeGeometry(0.035, 0.12, 6), d, head, 0.18, -0.22, 0); beard.rotation.z = Math.PI;
    [[0.32, 0.15], [0.32, -0.15], [-0.32, 0.15], [-0.32, -0.15]].forEach(([x, z]) => { mesh(new THREE.CapsuleGeometry(0.05, 0.42, 4, 8), accent && x < 0 ? d : m, g, x, 0.32, z); mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 8), hoof, g, x, 0.035, z); });
    const tail = mesh(new THREE.ConeGeometry(0.04, 0.16, 6), m, g, -0.6, 0.98, 0); tail.rotation.z = 0.9;
    return g;
  }
  const goats = [goat("#CFC7B8"), goat("#9A6840", "#2C2420"), goat("#D3CAB9"), goat("#C9B999"), goat("#7A5236", "#2C2420")];
  [[0, 0, 0, 1], [1.4, -1.6, 2.4, 1], [-1.8, 0.8, -0.8, 0.85], [0.6, 2.1, 0.6, 1], [-0.6, -2.2, 3.6, 0.65]].forEach(([x, z, r, s], i) => { const g = goats[i]; g.position.set(x, 0, z); g.rotation.y = r; g.scale.setScalar(s * 1.05); pen.add(g); });
  // fieno nel recinto
  const hay = mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.0, 24), new THREE.MeshStandardMaterial({ color: "#D8BE77", roughness: 1, map: TX.meadow([2, 2]).map }), pen, 2.2, 0.6, 1.2); hay.rotation.x = Math.PI / 2; hay.rotation.z = 0.5;

  // ---------------- alberi ----------------
  const barkM = MS(bark, { roughness: 1 });
  function crown(r, detail, n, spread, flat, seed) { const geos = []; const rr = TX.mulberry(seed);
    for (let i = 0; i < n; i++) { let g = new THREE.IcosahedronGeometry(r * (0.55 + rr() * 0.5), detail); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), d = 1 + simplex.noise3d(x * 3 + i, y * 3, z * 3 + seed) * 0.18; p.setXYZ(k, x * d, y * d, z * d); }
      g.translate((rr() - 0.5) * spread, (rr() - 0.3) * spread * flat, (rr() - 0.5) * spread); geos.push(g); }
    const m = mergeGeometries(geos); m.computeVertexNormals(); return m; }
  const folOak = new THREE.MeshStandardMaterial({ color: "#4E7A36", roughness: 0.85, normalMap: meadow.normalMap, normalScale: V2(1.5, 1.5) });
  const folOlive = new THREE.MeshStandardMaterial({ color: "#8E9C6E", roughness: 0.8, normalMap: meadow.normalMap, normalScale: V2(1.5, 1.5) });
  const folCyp = new THREE.MeshStandardMaterial({ color: "#2F4A2B", roughness: 0.9, normalMap: meadow.normalMap, normalScale: V2(2, 2) });
  const oakCrowns = [1, 2, 3].map((s) => crown(1.6, 4, 9, 2.6, 0.7, s)), oliveCrowns = [4, 5, 6].map((s) => crown(1.0, 3, 8, 2.4, 0.45, s));
  const cypGeo = (() => { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(V2(Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.85 * (1 - t * 0.25) + 0.001, t * 9)); } const g = new THREE.LatheGeometry(pts, 20); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), d = 1 + simplex.noise3d(x * 2, y * 1.4, z * 2) * 0.22; p.setX(k, x * d); p.setZ(k, z * d); } g.computeVertexNormals(); return g; })();
  const trees = [], cherryPts = [];
  const folCherry = new THREE.MeshStandardMaterial({ color: "#3F6E2C", roughness: 0.8, normalMap: meadow.normalMap, normalScale: V2(1.5, 1.5) });
  function tree(kind, x, z, s = 1) { const g = new THREE.Group(); g.position.set(x, hgt(x, z) - 0.1, z); g.scale.setScalar(s); g.rotation.y = rnd() * 6; scene.add(g); trees.push(g);
    if (kind === "cyp") { mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 8), barkM, g, 0, 0.6, 0); mesh(cypGeo, folCyp, g, 0, 0.6, 0); }
    else if (kind === "olive") { const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.25, 0.8, 0.1), V3(-0.1, 1.6, -0.15), V3(0.15, 2.2, 0.05)]); mesh(new THREE.TubeGeometry(curve, 16, 0.2, 9), barkM, g); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.05, 1.4, 0), V3(-0.6, 2.0, 0.3), V3(-0.9, 2.3, 0.2)]), 8, 0.09, 6), barkM, g); mesh(oliveCrowns[Math.floor(rnd() * 3)], folOlive, g, 0, 2.7, 0).scale.set(1.25, 0.8, 1.25); }
    else if (kind === "cherry") { const tr = mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.4, 9), barkM, g, 0, 1.2, 0); tr.rotation.z = 0.05; const cr = mesh(oakCrowns[Math.floor(rnd() * 3)], folCherry, g, 0, 3.4, 0); cr.scale.set(0.8, 0.7, 0.8);
      g.updateMatrixWorld(true); for (let i = 0; i < 46; i++) { const a = rnd() * Math.PI * 2, b = rnd() * 1.3 - 0.35, rr = 1.55 + rnd() * 0.25; cherryPts.push(g.localToWorld(V3(Math.cos(a) * Math.cos(b) * rr * 0.95, 3.4 + Math.sin(b) * rr * 0.8, Math.sin(a) * Math.cos(b) * rr * 0.95))); } }
    else { mesh(new THREE.CylinderGeometry(0.25, 0.42, 3.2, 10), barkM, g, 0, 1.6, 0); mesh(oakCrowns[Math.floor(rnd() * 3)], folOak, g, 0, 4.2, 0); }
    return g; }
  // viale di cipressi lungo il sentiero, cipressi dietro al casale, uliveto sulla collina
  for (let i = 0; i < 8; i++) { const p = pathCurve.getPointAt(0.46 + i * 0.07); tree("cherry", p.x - 3.6, p.z, 0.8 + rnd() * 0.2); if (p.z > 36) tree("cherry", p.x + 3.8, p.z + 0.6, 0.8 + rnd() * 0.2); }
  [[-9, -9], [-6.5, -10.5], [2, -9.5], [6, -8], [9.5, -10], [-12, -12], [13, -13]].forEach(([x, z], i) => tree(i % 3 ? "oak" : "cyp", x, z, 0.9 + rnd() * 0.3));
  [[15, 3.5], [-9, 2.5]].forEach(([x, z]) => tree("cherry", x, z, 0.9));
  { // vigna a filari sulla collina
    const leafG = new THREE.IcosahedronGeometry(0.42, 1); { const p = leafG.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + simplex.noise3d(p.getX(i) * 5, p.getY(i) * 5, p.getZ(i) * 5) * 0.25), p.getY(i), p.getZ(i)); leafG.computeVertexNormals(); }
    const rows = 11, per = 40, vines = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, normalMap: meadow.normalMap, normalScale: V2(1.5, 1.5) }), rows * per), posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 5), darkWoodM, rows * 9);
    vines.castShadow = true; vines.receiveShadow = true; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); let k = 0;
    for (let r = 0; r < rows; r++) for (let j = 0; j < per; j++) { const x = 26 + r * 2.4 + j * 0.12, z = -6 - j * 0.85, y = hgt(x, z); m4.compose(V3(x, y + 1.0 + rnd() * 0.1, z), q.setFromEuler(new THREE.Euler(0, rnd() * 3, 0)), V3(0.9, 1.15 + rnd() * 0.3, 0.75)); vines.setMatrixAt(r * per + j, m4); vines.setColorAt(r * per + j, c.set("#4C7A30").lerp(new THREE.Color("#93A848"), rnd() * 0.8));
      if (j % 5 === 0 && k < rows * 9) { m4.compose(V3(x, y + 0.8, z), q.identity(), V3(1, 1, 1)); posts.setMatrixAt(k++, m4); } }
    posts.count = k; scene.add(vines, posts); }
  [[-22, 6], [-26, -8], [-18, 22], [-34, 18], [-30, -22], [-40, 2]].forEach(([x, z]) => tree("oak", x, z, 0.9 + rnd() * 0.5));
  { const cm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshPhysicalMaterial({ color: "#8E0F1E", roughness: 0.3, clearcoat: 0.6 }), cherryPts.length), m4 = new THREE.Matrix4();
    cherryPts.forEach((p, i) => { m4.makeTranslation(p.x, p.y, p.z); cm.setMatrixAt(i, m4); }); scene.add(cm); }
  for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, d = 70 + rnd() * 120, x = Math.cos(a) * d, z = Math.sin(a) * d - 40; if (z > 40 && Math.abs(x) < 50) continue; tree(rnd() > 0.55 ? "cyp" : "oak", x, z, 1.2 + rnd() * 0.8); }

  // ---------------- erba che si muove col vento ----------------
  const wind = { value: 0 };
  const blocked = (x, z) => (x > -7.4 && x < 6 && z > -4 && z < 4.2) || Math.hypot(x + 15, z + 3) < 6.8 || (x > 2.8 && x < 9.8 && z > 2.8 && z < 8.2) || (x > 5 && x < 12.6 && z > 9.5 && z < 17.5) || Math.hypot(x - 21, z + 3) < 11 || Math.hypot(x + 4.2, z - 7) < 1.2 || Math.hypot(x + 2.4, z - 15.6) < 1.8 || nearPath(x, z, 1.5);
  { const blade = new THREE.PlaneGeometry(0.07, 0.55, 1, 4); blade.translate(0, 0.275, 0); const bp = blade.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i) / 0.55; bp.setX(i, bp.getX(i) * (1 - y * 0.85)); bp.setZ(i, y * y * 0.08); }
    const N = HI ? 140000 : 45000;
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => { sh.uniforms.uWind = wind;
      sh.vertexShader = "uniform float uWind;\nvarying float vH;\n" + sh.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);").replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vH = position.y / 0.55;
        float w = sin(uWind * 1.7 + ip.x * 0.31 + ip.z * 0.23) * 0.6 + sin(uWind * 3.1 + ip.x * 1.3) * 0.25;
        transformed.x += w * vH * vH * 0.22; transformed.z += w * vH * vH * 0.1;`);
      sh.fragmentShader = "varying float vH;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= mix(0.45, 1.15, vH);"); };
    const im = new THREE.InstancedMesh(blade, mat, N); im.receiveShadow = true; im.frustumCulled = false;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), c1 = new THREE.Color("#5E8E34"), c2 = new THREE.Color("#A2B85A"), c3 = new THREE.Color("#C9B868");
    let k = 0, guard = 0;
    while (k < N && guard++ < N * 4) { const u = rnd(), x = (rnd() - 0.5) * 80 * (0.5 + u * 0.5), z = -18 + Math.pow(rnd(), 0.8) * 66; if (blocked(x, z)) continue;
      e.set((rnd() - 0.5) * 0.35, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35); q.setFromEuler(e); const s = 0.6 + rnd() * 0.75; m4.compose(V3(x, hgt(x, z), z), q, V3(1, s, 1)); im.setMatrixAt(k, m4);
      im.setColorAt(k++, c.copy(c1).lerp(c2, rnd()).lerp(c3, rnd() < 0.15 ? 0.6 : 0)); }
    im.count = k; scene.add(im);
    // fiori di campo
    const NF = HI ? 3500 : 1400, head = new THREE.IcosahedronGeometry(0.055, 1), fl = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.6 }), NF); let f = 0;
    const cols = ["#D8322B", "#F4F0E6", "#F2C230", "#B08AD8", "#F4F0E6"]; while (f < NF) { const x = (rnd() - 0.5) * 70, z = -10 + rnd() * 55; if (blocked(x, z)) continue; m4.compose(V3(x, hgt(x, z) + 0.35 + rnd() * 0.2, z), q.identity(), V3(1, 0.6, 1)); fl.setMatrixAt(f, m4); fl.setColorAt(f++, c.set(cols[f % cols.length])); }
    fl.castShadow = false; scene.add(fl); }

  // ---------------- nuvole, fumo ----------------
  const cloudTex = (() => { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128; const x = cv.getContext("2d"); const r = TX.mulberry(5);
    for (let i = 0; i < 46; i++) { const cx = 40 + r() * 176, cy = 64 + (r() - 0.5) * 34 * (1 - Math.abs(cx - 128) / 128), rad = 14 + r() * 26 * (1 - Math.abs(cx - 128) / 160); const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const clouds = [...Array(9)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false })); const a = -1.9 + i * 0.42; s.position.set(Math.sin(a) * 600, 120 + rnd() * 90, -Math.cos(a) * 600); s.scale.set(260 + rnd() * 160, 100 + rnd() * 50, 1); scene.add(s); return s; });

  // ---------------- regia ----------------
  const small = innerWidth < 760, k = small ? 1.3 : 1;
  const keys = [ // t, posizione cinepresa, punto guardato
    [0, V3(38 * k, 17 * k, 50 * k), V3(-1, 3.5, 2)],
    [0.34, V3(4.2, 3.1, 21.5 * (small ? 1.15 : 1)), V3(-4.5, 1.3, 9.5)],
    [0.67, V3(11.6, 2.9, 11.8), V3(5.9, 1.2, 5.2)],
    [0.86, V3(5.4, 3.4, 18), V3(3.2, 1.4, 7.4)],
    [1, small ? V3(3.2, 4.4, 41) : V3(5.4, 2.5, 31.5), V3(-0.9, small ? 1.6 : 1.0, 21)],
  ];
  const posCurve = new THREE.CatmullRomCurve3(keys.map((x) => x[1]), false, "centripetal"), tgtCurve = new THREE.CatmullRomCurve3(keys.map((x) => x[2]), false, "centripetal");
  const curveT = (t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i][0], b = keys[i + 1][0]; return (i + smooth(clamp((t - a) / (b - a)))) / (keys.length - 1); };
  const SUN = [[0, 4, 2.2, 6, 2.4, 0.62, "#EAC2AE"], [0.34, 24, 2.75, 4.2, 1.8, 0.55, "#C9DDE8"], [0.67, 46, 3.4, 3.0, 1.3, 0.55, "#C6DBE7"], [1, 6, 2.55, 6.5, 2.6, 0.72, "#EDBB92"]];
  const sunCol = [[0, "#FFB27A"], [0.34, "#FFE9CC"], [0.67, "#FFF6EA"], [1, "#FF9A55"]].map(([t, c]) => [t, new THREE.Color(c)]);
  const pickSeg = (arr, t) => { let i = 0; while (i < arr.length - 2 && t > arr[i + 1][0]) i++; const a = arr[i], b = arr[i + 1]; return [a, b, smooth(clamp((t - a[0]) / (b[0] - a[0])))]; };
  const tmp = V3(0, 0, 0), look = V3(0, 0, 0), fogC = new THREE.Color(), mouse = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  // ---------------- post-produzione ----------------
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: HI ? 4 : 2 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, cam));
  const gtao = HI ? new GTAOPass(scene, cam, 2, 2) : null; if (gtao) { gtao.updateGtaoMaterial({ radius: 0.8, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); gtao.blendIntensity = 0.85; composer.addPass(gtao); }
  const bokeh = HI ? new BokehPass(scene, cam, { focus: 10, aperture: 0, maxblur: 0.008 }) : null; if (bokeh) composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(V2(256, 256), 0.22, 0.55, 0.92); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); } void main(){ vec4 c = texture2D(tDiffuse, vUv); float d = distance(vUv, vec2(0.5)); c.rgb *= mix(1.0, 0.72, smoothstep(0.35, 0.95, d)); c.rgb += (h(vUv * 800.0) - 0.5) * 0.022; gl_FragColor = c; }" });
  composer.addPass(finish);

  let quality = HI ? 2 : 1;
  function degrade() { if (quality === 2) { if (gtao) gtao.enabled = false; if (bokeh) bokeh.enabled = false; renderer.setPixelRatio(1.15); quality = 1; resize(); } else if (quality === 1) { renderer.setPixelRatio(0.85); scene.traverse((o) => { if (o.isInstancedMesh && o.count > 20000) o.count = Math.floor(o.count * 0.5); }); sun.shadow.mapSize.set(1024, 1024); sun.shadow.map && sun.shadow.map.dispose(); sun.shadow.map = null; quality = 0; resize(); } }

  function frame(t, time) {
    // sole e cielo
    const [a, b, kk] = pickSeg(SUN, t), elev = THREE.MathUtils.degToRad(lerp(a[1], b[1], kk)), az = lerp(a[2], b[2], kk);
    sunDir.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * -Math.cos(az) * 0.6 + 0.35).normalize();
    U.sunPosition.value.copy(sunDir); U.turbidity.value = lerp(a[3], b[3], kk); U.rayleigh.value = lerp(a[4], b[4], kk);
    renderer.toneMappingExposure = lerp(a[5], b[5], kk);
    sun.position.copy(sunDir).multiplyScalar(110).add(V3(2, 0, 4)); sun.target.position.set(2, 0, 4);
    const [sa, sb, sk] = pickSeg(sunCol, t); sun.color.copy(sa[1]).lerp(sb[1], sk); sun.intensity = lerp(1.2, 3.4, clamp(Math.sin(elev) * 2.6));
    hemi.intensity = lerp(0.3, 0.38, clamp(Math.sin(elev) * 2));
    fogC.set(a[6]).lerp(new THREE.Color(b[6]), kk); scene.fog.color.copy(fogC);
    if (Math.abs(t - envT) > 0.035 || !envRT) { const old = envRT; envRT = pmrem.fromScene(skyScene, 0, 1, 5000); scene.environment = envRT.texture; scene.environmentIntensity = lerp(0.7, 0.95, clamp(Math.sin(elev) * 2)); envT = t; if (old) old.dispose(); }
    clouds.forEach((c, i) => { c.material.color.copy(sun.color).lerp(new THREE.Color("#ffffff"), 0.55); c.position.x += 0.03 * (1 + (i % 3)); if (c.position.x > 700) c.position.x = -700; });
    winM.emissiveIntensity = clamp((t - 0.84) / 0.16) * 2.2; candleLight.intensity = clamp((t - 0.86) / 0.14) * 3;
    // cinepresa
    const ct = curveT(t); cam.position.copy(posCurve.getPoint(ct)); look.copy(tgtCurve.getPoint(ct));
    { const fk = smooth(clamp((t - 0.9) / 0.1)); if (fk > 0) look.lerp(V3(car.position.x, car.position.y + 1.0, car.position.z), fk); }
    cam.position.x += mouse.x * 0.8; cam.position.y -= mouse.y * 0.4; cam.lookAt(look);
    if (bokeh) { bokeh.uniforms.focus.value = cam.position.distanceTo(look); bokeh.uniforms.aperture.value = lerp(0, 0.00055, smooth(clamp((t - 0.45) / 0.3))); }
    // vita
    wind.value = time; finish.uniforms.uTime.value = time % 10;
    hens.forEach((h) => { const u = h.userData, a = time * u.sp + u.ph, walk = Math.sin(time * 0.5 + u.ph) > -0.2; if (walk) u.a = a; const aa = u.a ?? a; h.position.set(u.cx + Math.cos(aa) * u.r, hgt(u.cx, u.cz) + (walk ? Math.abs(Math.sin(time * 9 + u.ph)) * 0.015 : 0), u.cz + Math.sin(aa) * u.r); h.rotation.y = -aa - Math.PI;
      const hd = h.getObjectByName("head"), peck = walk ? 0 : Math.max(0, Math.sin(time * 6 + u.ph)); hd.position.set(0.18 + peck * 0.06, 0.4 - peck * 0.22, 0); hd.rotation.z = -peck * 1.1; });
    const g0 = goats[0]; g0.position.set(Math.cos(time * 0.16) * 2.3, Math.abs(Math.sin(time * 4)) * 0.025, Math.sin(time * 0.16) * 2.3); g0.rotation.y = -time * 0.16 - Math.PI / 2 + Math.PI;
    goats.forEach((g, i) => { const hd = g.getObjectByName("head"); if (hd && i) { const graze = Math.max(0, Math.sin(time * 0.45 + i * 2.1)); hd.position.y = 1.17 - graze * 0.62; hd.rotation.z = -graze * 1.1; } });
    trees.forEach((tr, i) => (tr.rotation.z = Math.sin(time * 0.7 + i) * 0.008));
    orto.traverse((o) => { if (o.userData.sunflower) o.rotation.y = lerp(-0.9, 0.9, t); });
    // la macchina parte e la cassetta sale sul portapacchi
    const drive = smooth(clamp((t - 0.925) / 0.075)), uCar = lerp(carU0, carU1, drive); placeCar(uCar); wheels.forEach((w) => (w.rotation.z = -drive * 38));
    lamps.emissiveIntensity = clamp((t - 0.88) / 0.1) * 2.5; car.updateMatrixWorld(); table.updateMatrixWorld();
    const fly = smooth(clamp((t - 0.865) / 0.06)), roofL = table.worldToLocal(car.localToWorld(tmp.copy(roofP)));
    crateRoot.position.lerpVectors(crateStart, roofL, fly); crateRoot.position.y += Math.sin(fly * Math.PI) * 1.4; crateRoot.rotation.y = lerp(0, car.rotation.y + 0.3, fly); crateRoot.scale.setScalar(lerp(1, 0.78, fly));
    goods.forEach((g) => { const u = g.userData, born = clamp((t - 0.5 - u.i * 0.025) / 0.1), move = smooth(clamp((t - 0.76 - u.i * 0.016) / 0.08));
      g.scale.setScalar(u.s * (born <= 0 ? 0.0001 : back(born)) * lerp(1, 0.86, move)); tmp.copy(u.from).lerp(u.to, move); g.position.set(tmp.x, tmp.y + Math.sin(move * Math.PI) * 0.8, tmp.z); g.rotation.y = move * Math.PI * 2 + u.i * 0.6; });
    const cb = clamp((t - 0.7) / 0.08); crate.scale.setScalar(cb ? back(cb) : 0.0001); linen.visible = t > 0.45;
    composer.render();
  }
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); composer.setSize(w, h); cam.aspect = w / h; if (w >= 860) cam.setViewOffset(w * 1.32, h, 0, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); bloom.resolution.set(w / 2, h / 2); }
  return { frame, resize, degrade, quality: () => quality };
}

// ---------------- avvio e scorrimento ----------------
const marks = [0, 0.3, 0.6, 0.86];
function showChapter(t) {
  let cur = 0; marks.forEach((m, i) => { if (t >= m - 0.02) cur = i; });
  chapters.forEach((c, i) => c.classList.toggle("is-on", i === cur)); dots.forEach((d, i) => d.classList.toggle("is-on", i <= cur));
  document.querySelector(".story-hint").classList.toggle("is-off", t > 0.04);
}
const lowEnd = innerWidth < 760 || (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4;
let world = null;
try { world = build(lowEnd && !/qualita=alta/.test(location.search) ? "mid" : "hi"); } catch (e) { console.warn("3D non disponibile", e); document.documentElement.classList.add("no3d"); }
if (world) {
  let target = 0, cur = 0, visible = true, last = performance.now(), slow = 0, frames = 0; const t0 = performance.now();
  const measure = () => { const r = story.getBoundingClientRect(), total = story.offsetHeight - innerHeight; target = total > 0 ? clamp(-r.top / total) : 0; };
  world.resize(); addEventListener("resize", () => { world.resize(); measure(); }); canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); console.error("webgl perso"); });
  if (/foto/.test(location.search)) { world.frame(0, 3); stage.classList.add("is-ready"); }
  else if (still) { document.documentElement.classList.add("still"); world.frame(0.62, 4); stage.classList.add("is-ready"); }
  else {
    addEventListener("scroll", measure, { passive: true }); measure(); cur = target;
    new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(story);
    const loop = (now) => { requestAnimationFrame(loop); if (!visible) return; const dt = now - last; last = now;
      if (frames++ > 20 && frames < 400 && !/qualita=alta/.test(location.search)) { slow = slow * 0.95 + (dt > 42 ? 1 : 0) * 0.05; if (slow > 0.6) { world.degrade(); slow = 0; } }
      cur += (target - cur) * 0.075; if (Math.abs(target - cur) < 0.0004) cur = target; world.frame(cur, (now - t0) / 1000); showChapter(cur); if (frames === 2) stage.classList.add("is-ready"); };
    requestAnimationFrame(loop);
  }
  window.__story = { set: (t) => { cur = target = t; world.frame(t, 6); showChapter(t); }, quality: () => world.quality() };
}
