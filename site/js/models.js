// La Graziosa — modelli 3D dei prodotti della fattoria (formaggi di capra, uova, frutta, zafferano, funghi, orto)
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { wood, rind, label, mulberry } from "./textures.js";

const V = (x, y) => new THREE.Vector2(x, y);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => V(x, y)), seg);
const shadow = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
const glass = () => new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.06, ior: 1.5, transparent: true, envMapIntensity: 1.2, specularIntensity: 1 });
const twine = () => new THREE.MeshStandardMaterial({ color: "#C9A66B", roughness: 0.95 });
const cork = () => new THREE.MeshStandardMaterial({ color: "#B88E5E", roughness: 0.95 });
const leafMat = (c = "#4F7A34") => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide });

// foglia piatta con la nervatura (a forma di goccia)
function leafGeo(len = 0.4, wid = 0.16) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(wid, len * 0.35, 0, len); s.quadraticCurveTo(-wid, len * 0.35, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.abs(x) * 0.5 + Math.sin((y / len) * Math.PI) * 0.03); } g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return g;
}
// cesto di vimini: superficie a coste
function basket(r = 0.5, h = 0.3, color = "#A47A45") {
  const g = new THREE.Group();
  const geo = lathe([[0, 0.02], [r * 0.7, 0.02], [r * 0.86, 0.06], [r * 0.97, h * 0.6], [r, h]], 96); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 44) * 0.025 + Math.sin(y * 90) * 0.012; p.setX(i, x * k); p.setZ(i, z * k); }
  geo.computeVertexNormals(); add(g, geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }));
  const rim = add(g, new THREE.TorusGeometry(r, 0.03, 10, 64), new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.8), roughness: 0.9 }), 0, h, 0); rim.rotation.x = Math.PI / 2;
  return g;
}
// formaggio stagionato: forma tagliata con spicchio, sul tagliere
function cheeseSector(r, h, start, len, rindM, paste) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, h, 64, 1, false, start, len), rindM));
  [start, start + len].forEach((th) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(r, h), paste); pl.position.set(Math.sin(th) * r / 2, 0, Math.cos(th) * r / 2); pl.rotation.y = th - Math.PI / 2; g.add(pl); });
  return g;
}
function board(g, w = 1.75, d = 1.3, x = 0.15, z = 0.15) { const t = wood("#B98A54", [1, 1], 3); add(g, new RoundedBoxGeometry(w, 0.07, d, 3, 0.03), new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.7 }), x, 0.035, z); }
function formaggio(color) {
  const g = new THREE.Group(), r = rind();
  const rindM = new THREE.MeshStandardMaterial({ map: r.map, normalMap: r.normalMap, roughness: 0.8 }), paste = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
  const wheel = cheeseSector(0.5, 0.3, 0.7, Math.PI * 2 - 0.7, rindM, paste); wheel.position.y = 0.22; g.add(wheel);
  const wedge = cheeseSector(0.5, 0.3, 0, 0.6, rindM, paste); wedge.position.set(0.32, 0.22, 0.42); wedge.rotation.y = -1.1; g.add(wedge);
  board(g); return shadow(g);
}
// caprini freschi su foglia di castagno
function caprino(color) {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: color || "#F4F0E6", roughness: 0.62, sheen: 0.6, sheenColor: "#ffffff" });
  const prof = [[0, 0], [0.2, 0], [0.23, 0.02], [0.24, 0.06], [0.24, 0.17], [0.225, 0.205], [0.19, 0.222], [0, 0.226]];
  const herbs = new THREE.MeshStandardMaterial({ color: "#3D5A26", roughness: 0.8 }), r = mulberry(5);
  [[-0.2, 0, 0, 1], [0.26, 0.06, -0.08, 0.92], [0.02, 0, 0.3, 0.85]].forEach(([x, y, z, s], i) => { const c = add(g, lathe(prof), m, x, 0.03 + y, z); c.scale.setScalar(s); if (i === 1) { c.rotation.z = 0.25; c.position.y = 0.09; }
    if (i === 2) for (let k = 0; k < 40; k++) { const a = r() * 7, rr = r() * 0.17; add(g, new THREE.BoxGeometry(0.018, 0.004, 0.008), herbs, x + Math.cos(a) * rr, 0.03 + 0.2, z + Math.sin(a) * rr).rotation.y = r() * 3; } });
  const lf = add(g, leafGeo(0.95, 0.4), leafMat("#5E7E36"), 0.05, 0.015, 0.5); lf.rotation.y = Math.PI; lf.scale.set(1.3, 1, 1);
  return shadow(g);
}
// ricotta nella fuscella
function ricotta() {
  const g = new THREE.Group();
  const geo = lathe([[0.2, 0.02], [0.22, 0.02], [0.33, 0.34], [0.31, 0.34], [0.18, 0.04]], 96), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.max(0, Math.sin(a * 36)) * 0.04; p.setX(i, x * k); p.setZ(i, z * k); } geo.computeVertexNormals();
  add(g, geo, new THREE.MeshStandardMaterial({ color: "#EEEAE0", roughness: 0.5, side: THREE.DoubleSide }));
  const dome = add(g, lathe([[0, 0.43], [0.14, 0.42], [0.25, 0.39], [0.31, 0.34], [0, 0.3]]), new THREE.MeshStandardMaterial({ color: "#FBF8F1", roughness: 0.95 }));
  const pp = dome.geometry.attributes.position, r = mulberry(9); for (let i = 0; i < pp.count; i++) if (pp.getY(i) > 0.35) pp.setY(i, pp.getY(i) + (r() - 0.5) * 0.012); dome.geometry.computeVertexNormals();
  add(g, lathe([[0, 0], [0.5, 0], [0.55, 0.035], [0.5, 0.04], [0, 0.025]]), new THREE.MeshStandardMaterial({ color: "#E9E2D2", roughness: 0.3 }));
  return shadow(g);
}
// uovo: profilo con la parte larga in basso
function eggGeo(R = 0.1) { const pts = []; for (let i = 0; i <= 24; i++) { const t = (i / 24) * Math.PI; pts.push([Math.max(0.0005, Math.sin(t) * R * (1 + 0.13 * Math.cos(t))), (1 - Math.cos(t)) * R * 1.32]); } return lathe(pts, 32); }
const EGG = ["#C98C5A", "#EDE0C8", "#B87848", "#F3EADA", "#C39066", "#D8B48C", "#A9704A"];
function uova() {
  const g = basket(0.5, 0.26, "#9C7140"), r = mulberry(12);
  add(g, new THREE.CylinderGeometry(0.44, 0.38, 0.1, 32), new THREE.MeshStandardMaterial({ color: "#D9C38A", roughness: 1 }), 0, 0.12, 0);
  [[-0.2, 0.18, 0.05, 0.4], [0.05, 0.18, -0.2, -0.3], [0.22, 0.17, 0.08, 0.6], [-0.05, 0.17, 0.25, 0.2], [0.02, 0.27, 0.03, 1.2], [-0.24, 0.2, -0.18, -0.9], [0.24, 0.2, -0.2, 0.9]].forEach(([x, y, z, rz], i) => {
    const e = add(g, eggGeo(0.1), new THREE.MeshPhysicalMaterial({ color: EGG[i % EGG.length], roughness: 0.55, clearcoat: 0.15 }), x, y, z); e.rotation.set(1.2 + r() * 0.4, r() * 6, rz); });
  const handle = add(g, new THREE.TorusGeometry(0.46, 0.025, 8, 48, Math.PI), new THREE.MeshStandardMaterial({ color: "#8A6236", roughness: 0.9 }), 0, 0.26, 0); handle.rotation.y = 0.5;
  return shadow(g);
}
// ciliegia con il picciolo
function cherry(g, x, y, z, m, stemM, r, stem = true) { add(g, new THREE.SphereGeometry(0.085, 20, 14), m, x, y, z).scale.set(1.05, 0.92, 1); if (!stem) return; const a = r() * 7, c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y + 0.07, z), new THREE.Vector3(x + Math.cos(a) * 0.05, y + 0.15, z + Math.sin(a) * 0.05), new THREE.Vector3(x + Math.cos(a) * 0.16, y + 0.12, z + Math.sin(a) * 0.16)); add(g, new THREE.TubeGeometry(c, 8, 0.007, 4), stemM); }
function ciliegie() {
  const g = basket(0.42, 0.22, "#A97E4A"), r = mulberry(31), stemM = new THREE.MeshStandardMaterial({ color: "#6B7A35", roughness: 0.7 });
  const mats = ["#5A0812", "#74101C", "#480610", "#861426"].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12 }));
  for (let i = 0; i < 40; i++) { const a = r() * 7, rr = Math.sqrt(r()) * 0.32, y = 0.13 + (0.32 - rr) * 0.4 + r() * 0.06; cherry(g, Math.cos(a) * rr, y, Math.sin(a) * rr, mats[i % 4], stemM, r, i % 3 === 0); }
  for (let i = 0; i < 3; i++) { cherry(g, 0.5 + i * 0.12, 0.07, 0.25 - i * 0.1, mats[i], stemM, r); }
  const lf = add(g, leafGeo(0.5, 0.17), leafMat(), 0.35, 0.02, -0.3); lf.rotation.y = -0.8;
  return shadow(g);
}
// pesche con la buccia vellutata
function pesche() {
  const g = new THREE.Group(), r = mulberry(44);
  const geo = new THREE.SphereGeometry(0.28, 48, 32), p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), red = new THREE.Color("#A3281F"), yel = new THREE.Color("#F0A848");
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = Math.exp(-((x / 0.04) ** 2)) * (z > 0 ? 0.045 : 0.015); p.setX(i, x * 1.02); p.setZ(i, z - Math.sign(z) * d); p.setY(i, y * 0.94 + (y > 0.2 ? -(y - 0.2) * 0.4 : 0));
    const k = THREE.MathUtils.clamp(0.5 + y * 2.2 + x * 1.2, 0, 1); c.copy(yel).lerp(red, k); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 1, sheenColor: "#FFE2C4", sheenRoughness: 0.4 });
  [[-0.26, 0.27, 0.05, 0.3], [0.3, 0.27, -0.05, -0.6], [0.02, 0.27, 0.38, 2.2]].forEach(([x, y, z, ry]) => { const k = add(g, geo, m, x, y, z); k.rotation.set(0.15, ry, 0.1); });
  [[0.1, 0.02, -0.4, 0.6], [-0.45, 0.02, -0.25, -0.5]].forEach(([x, y, z, ry]) => { const lf = add(g, leafGeo(0.55, 0.13), leafMat("#5D8A3A"), x, y, z); lf.rotation.y = ry; });
  return shadow(g);
}
// fiore di croco dello zafferano
function crocus(g, x, z, ry = 0, s = 1) {
  const f = new THREE.Group(); f.position.set(x, 0, z); f.rotation.y = ry; f.scale.setScalar(s); g.add(f);
  add(f, new THREE.CylinderGeometry(0.012, 0.016, 0.3, 6), new THREE.MeshStandardMaterial({ color: "#E9E6CF", roughness: 0.7 }), 0, 0.15, 0);
  const pm = new THREE.MeshPhysicalMaterial({ color: "#7448B5", roughness: 0.45, sheen: 0.6, sheenColor: "#D9C8F5", side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, pet = add(f, new THREE.SphereGeometry(0.06, 14, 10), pm, Math.cos(a) * 0.04, 0.38, Math.sin(a) * 0.04); pet.scale.set(0.55, 1.5, 0.22); pet.rotation.set(Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45); }
  const st = new THREE.MeshStandardMaterial({ color: "#D2301E", roughness: 0.5 }); for (let i = 0; i < 3; i++) { const a = i * 2.1, s2 = add(f, new THREE.CylinderGeometry(0.005, 0.009, 0.14, 5), st, Math.cos(a) * 0.025, 0.46, Math.sin(a) * 0.025); s2.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 1, s3 = add(f, new THREE.CylinderGeometry(0.008, 0.008, 0.08, 5), new THREE.MeshStandardMaterial({ color: "#F2C230" }), Math.cos(a) * 0.02, 0.41, Math.sin(a) * 0.02); s3.rotation.z = 0.2; }
  return f;
}
// vasetto di vetro con gli stimmi di zafferano e un fiore accanto
function zafferano() {
  const g = new THREE.Group();
  add(g, lathe([[0, 0], [0.17, 0], [0.18, 0.02], [0.18, 0.4], [0.15, 0.44], [0.12, 0.46], [0.12, 0.5]]), glass());
  const st = new THREE.MeshStandardMaterial({ color: "#C42A16", roughness: 0.55 }), r = mulberry(17);
  for (let i = 0; i < 70; i++) { const a = r() * 7, rr = Math.sqrt(r()) * 0.14, th = add(g, new THREE.CylinderGeometry(0.004, 0.008, 0.09, 4), st, Math.cos(a) * rr, 0.02 + r() * 0.14, Math.sin(a) * rr); th.rotation.set(r() * 3, r() * 3, r() * 3); }
  add(g, new THREE.CylinderGeometry(0.125, 0.11, 0.14, 24), cork(), 0, 0.53, 0);
  const lab = add(g, new THREE.CylinderGeometry(0.186, 0.186, 0.16, 48, 1, true, -Math.PI * 0.5, Math.PI), new THREE.MeshStandardMaterial({ map: label("Zafferano", "in stimmi · La Graziosa"), roughness: 0.85 }), 0, 0.3, 0); lab.rotation.y = Math.PI / 2;
  const tw = add(g, new THREE.TorusGeometry(0.125, 0.008, 6, 32), twine(), 0, 0.47, 0); tw.rotation.x = Math.PI / 2;
  const fl = crocus(g, 0.42, 0.12, 0.4, 1.05); fl.rotation.z = -1.35; fl.position.set(0.15, 0.06, 0.32);
  crocus(g, -0.36, -0.1, 1, 0.9);
  return shadow(g);
}
// porcini su un cuscino di muschio
function porcino(g, x, z, s, tilt) {
  const f = new THREE.Group(); f.position.set(x, 0.06, z); f.scale.setScalar(s); f.rotation.z = tilt; g.add(f);
  add(f, lathe([[0, 0], [0.12, 0], [0.18, 0.07], [0.185, 0.17], [0.15, 0.3], [0.11, 0.4], [0.1, 0.44], [0, 0.44]]), new THREE.MeshStandardMaterial({ color: "#E8DBBE", roughness: 0.75 }));
  add(f, lathe([[0, 0.4], [0.12, 0.4], [0.27, 0.41], [0.31, 0.43], [0, 0.43]]), new THREE.MeshStandardMaterial({ color: "#D6C58A", roughness: 0.9, side: THREE.DoubleSide }));
  add(f, lathe([[0.31, 0.43], [0.33, 0.47], [0.31, 0.54], [0.25, 0.6], [0.14, 0.64], [0, 0.65]]), new THREE.MeshPhysicalMaterial({ color: "#6F4322", roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4 }));
}
function porcini() {
  const g = new THREE.Group();
  const moss = new THREE.IcosahedronGeometry(0.6, 4), p = moss.attributes.position, r = mulberry(51); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y > 0 ? y * 0.14 + r() * 0.015 : y * 0.03); } moss.computeVertexNormals();
  add(g, moss, new THREE.MeshStandardMaterial({ color: "#5E7A35", roughness: 1 })).scale.set(1.25, 1, 1);
  porcino(g, -0.12, 0, 1.15, 0.08); porcino(g, 0.33, 0.12, 0.8, -0.25);
  for (let i = 0; i < 4; i++) { const lf = add(g, leafGeo(0.28, 0.1), leafMat(["#B8732E", "#C99A3A", "#8F5A26", "#A8862F"][i]), -0.5 + i * 0.3, 0.09, 0.35 - (i % 2) * 0.6); lf.rotation.y = i * 1.7; }
  return shadow(g);
}
// cassetta di legno
export function cassetta() {
  const g = new THREE.Group(), w = wood("#B48A5A", [1, 0.35], 1), m = new THREE.MeshStandardMaterial({ map: w.map, normalMap: w.normalMap, roughness: 0.85 });
  const slat = (sx, sy, sz, x, y, z) => { const k = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 2, 0.01), m); k.position.set(x, y, z); g.add(k); };
  slat(1.5, 0.05, 1.0, 0, 0.03, 0);
  [0.2, 0.4].forEach((y) => { slat(1.5, 0.13, 0.04, 0, y, 0.5); slat(1.5, 0.13, 0.04, 0, y, -0.5); slat(0.04, 0.13, 1.0, 0.75, y, 0); slat(0.04, 0.13, 1.0, -0.75, y, 0); });
  [[0.72, 0.47], [0.72, -0.47], [-0.72, 0.47], [-0.72, -0.47]].forEach(([x, z]) => slat(0.07, 0.48, 0.07, x, 0.26, z));
  const straw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.9), new THREE.MeshStandardMaterial({ color: "#D9C38A", roughness: 1 })); straw.position.y = 0.08; g.add(straw);
  return shadow(g);
}
// ortaggi
function tomato(g, x, y, z, s = 1, color = "#C8301F") { const t = add(g, new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 0.8 }), x, y, z); t.scale.set(s, s * 0.82, s); const c = add(g, new THREE.ConeGeometry(0.06 * s, 0.03, 5), new THREE.MeshStandardMaterial({ color: "#3E6B26" }), x, y + 0.1 * s, z); c; }
function verdure() {
  const g = cassetta(), r = mulberry(61);
  [[-0.5, 0.22, 0.25], [-0.32, 0.2, 0.3], [-0.45, 0.22, 0.05], [-0.25, 0.3, 0.15]].forEach(([x, y, z], i) => tomato(g, x, y, z, 1, i % 2 ? "#D8452A" : "#B8261A"));
  const zm = new THREE.MeshPhysicalMaterial({ color: "#2F5A23", roughness: 0.35, clearcoat: 0.4 }); [[0.1, 0.18, 0.28, 0.2], [0.18, 0.2, 0.1, -0.15], [0.05, 0.28, 0.2, 0.05]].forEach(([x, y, z, ry]) => { const k = add(g, new THREE.CapsuleGeometry(0.06, 0.48, 6, 14), zm, x, y, z); k.rotation.set(0, ry, Math.PI / 2); });
  const lettuce = new THREE.IcosahedronGeometry(0.26, 3), p = lettuce.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 40) * Math.sin(p.getZ(i) * 40) * 0.06 + r() * 0.02; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } lettuce.computeVertexNormals();
  add(g, lettuce, new THREE.MeshStandardMaterial({ color: "#8DBA55", roughness: 0.6 }), 0.42, 0.28, -0.15);
  const pep = new THREE.MeshPhysicalMaterial({ color: "#E7B428", roughness: 0.2, clearcoat: 0.9 }); add(g, new THREE.SphereGeometry(0.13, 20, 14), pep, -0.2, 0.22, -0.25).scale.set(1, 1.2, 1);
  return shadow(g);
}
// la cassetta della settimana
function cassettaPiena() {
  const g = cassetta();
  const a = caprino(); a.position.set(-0.4, 0.16, 0.05); a.scale.setScalar(0.62); g.add(a);
  const b = formaggio("#F0E2B0"); b.position.set(0.25, 0.14, 0.05); b.scale.setScalar(0.5); g.add(b);
  [[-0.1, 0.22, 0.3], [0.02, 0.22, 0.32], [-0.05, 0.28, 0.28]].forEach(([x, y, z], i) => { const e = new THREE.Mesh(eggGeo(0.1), new THREE.MeshPhysicalMaterial({ color: EGG[i], roughness: 0.55 })); e.position.set(x, y, z); e.rotation.set(1.4, 0, i); g.add(e); });
  tomato(g, 0.5, 0.26, -0.28); tomato(g, 0.32, 0.26, -0.3, 0.9, "#D8452A");
  const r = mulberry(3), stemM = new THREE.MeshStandardMaterial({ color: "#6B7A35" }), cm = new THREE.MeshPhysicalMaterial({ color: "#8A1020", roughness: 0.22, clearcoat: 1 }); for (let i = 0; i < 9; i++) cherry(g, -0.5 + r() * 0.3, 0.26 + r() * 0.05, -0.3 + r() * 0.2, cm, stemM, r);
  return shadow(g);
}
const KINDS = { formaggio, caprino, ricotta, uova, ciliegie, pesche, zafferano, porcini, verdure, cassetta: () => cassettaPiena() };
export function makeProduct(kind, color, opts = {}) { return (KINDS[kind] || caprino)(color, opts); }
export { THREE, eggGeo, crocus };

// studio fotografico: luce morbida da finestra e ambiente riflesso
function studio(renderer) {
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  const key = new THREE.DirectionalLight("#fff1dc", 2.2); key.position.set(2.5, 4.5, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.blurSamples = 16; Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 20 }); scene.add(key);
  const rim = new THREE.DirectionalLight("#dfe9ff", 0.8); rim.position.set(-3, 2, -2); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5.5, 64), new THREE.ShadowMaterial({ opacity: 0.28 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  return scene;
}
function setupRenderer(r) { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap; }
const frameCam = (cam, g, k = 1) => { const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z); cam.position.set(c.x + r * 1.2 * k, c.y + r * 0.95 * k, c.z + r * 2.4 * k); cam.lookAt(c.x, c.y - r * 0.05, c.z); };

// Miniature dei prodotti
export async function renderThumbs(items, size = 560) {
  const out = {};
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return out; }
  setupRenderer(renderer); renderer.setSize(size, size, false); renderer.setPixelRatio(1);
  const scene = studio(renderer), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  try { await document.fonts.ready; } catch (e) {}
  for (const p of items) {
    const g = makeProduct(p.model, p.color); g.rotation.y = -0.45; scene.add(g); frameCam(cam, g, 1.05);
    renderer.render(scene, cam); out[p.id] = renderer.domElement.toDataURL("image/png"); scene.remove(g);
    await new Promise((r) => setTimeout(r, 0));
  }
  renderer.dispose(); return out;
}
// Visore che ruota un prodotto nella scheda
export function viewer(canvas, p) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); setupRenderer(renderer);
  const scene = studio(renderer), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const g = makeProduct(p.model, p.color); scene.add(g); frameCam(cam, g, 1.15);
  const fitSize = () => { const w = canvas.clientWidth || 320, h = canvas.clientHeight || 320; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  fitSize(); let raf, drag = null; const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  canvas.addEventListener("pointerdown", (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (drag == null) return; g.rotation.y += (e.clientX - drag) * 0.012; drag = e.clientX; });
  canvas.addEventListener("pointerup", () => (drag = null));
  const loop = () => { if (drag == null && !still) g.rotation.y += 0.006; renderer.render(scene, cam); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); renderer.dispose(); };
}
