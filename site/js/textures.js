// La Graziosa — texture procedurali (pietra, coppi, legno, erba, terra, corteccia) disegnate su canvas
import * as THREE from "three";

// rumore di valore 2D ripetibile, con ottave
function makeNoise(seed = 1) {
  const p = new Uint8Array(512); const r = mulberry(seed); const base = [...Array(256).keys()].sort(() => r() - 0.5); for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t;
  const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
  const n2 = (x, y, per) => { const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y; const xi = ((X % per) + per) % per, yi = ((Y % per) + per) % per, xj = (xi + 1) % per, yj = (yi + 1) % per;
    const u = fade(xf), v = fade(yf); return lerp(lerp(grad(p[p[xi] + yi], xf, yf), grad(p[p[xj] + yi], xf - 1, yf), u), lerp(grad(p[p[xi] + yj], xf, yf - 1), grad(p[p[xj] + yj], xf - 1, yf - 1), u), v); };
  return (x, y, per = 8, oct = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { s += a * n2(x * f, y * f, per * f); n += a; a *= 0.5; f *= 2; } return s / n; };
}
export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// da una mappa di altezze (0..1) costruisce la normal map
function normalFromHeight(hgt, size, strength) {
  const c = document.createElement("canvas"); c.width = c.height = size; const ctx = c.getContext("2d"); const img = ctx.createImageData(size, size);
  const H = (x, y) => hgt[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength; const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255; img.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return c;
}
function tex(canvas, repeat, srgb) { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function build(size, fn, { repeat = [1, 1], strength = 2 } = {}) {
  const col = document.createElement("canvas"); col.width = col.height = size; const cx = col.getContext("2d"); const img = cx.createImageData(size, size), hgt = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [r, g, b, hh] = fn(x / size, y / size); const i = (y * size + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; hgt[y * size + x] = hh; }
  cx.putImageData(img, 0, 0);
  return { map: tex(col, repeat, true), normalMap: tex(normalFromHeight(hgt, size, strength), repeat, false) };
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());

// muro in pietra a vista con malta
export const stone = (rep = [1, 1]) => once("stone" + rep, () => { const n = makeNoise(7), r = mulberry(3); const rows = 9, cols = 5; const w = [...Array(rows)].map(() => [...Array(cols)].map(() => 0.6 + r() * 0.8)); const tint = [...Array(rows * cols * 2)].map(() => r());
  return build(512, (u, v) => { const row = Math.floor(v * rows), off = (row % 2) * 0.5, uu = (u * cols + off + w[row][0] * 0.3) % cols; const col = Math.floor(uu); const fu = uu - col, fv = v * rows - row;
    const edge = Math.min(fu, 1 - fu) * 2.4, edgev = Math.min(fv, 1 - fv) * 1.6; const bevel = Math.min(1, Math.min(edge, edgev) * 4 + n(u * 9, v * 9, 9, 2) * 0.6);
    const t = tint[(row * cols + col) % tint.length], nn = n(u * 6, v * 6, 6, 5) * 0.5 + 0.5;
    const base = mixc(hex("#B9A88C"), hex("#D8C9AA"), t), c = bevel < 0.18 ? mixc(hex("#8E8371"), hex("#A49A88"), nn) : mixc(base, hex("#9E8D72"), nn * 0.45 + (1 - bevel) * 0.15);
    return [...c, bevel < 0.18 ? 0.1 : 0.4 + bevel * 0.5 + nn * 0.2]; }, { repeat: rep, strength: 3 }); });
// intonaco chiaro
export const plaster = (rep = [1, 1]) => once("plaster" + rep, () => { const n = makeNoise(11);
  return build(256, (u, v) => { const a = n(u * 4, v * 4, 4, 5) * 0.5 + 0.5, b = n(u * 24, v * 24, 24, 2) * 0.5 + 0.5; const c = mixc(hex("#EDDFC4"), hex("#D9C39F"), a * 0.7 + (v > 0.85 ? (v - 0.85) * 3 : 0)); return [...mixc(c, hex("#C7B08A"), b * 0.25), a * 0.5 + b * 0.5]; }, { repeat: rep, strength: 1.2 }); });
// coppi in terracotta
export const tiles = (rep = [1, 1]) => once("tiles" + rep, () => { const n = makeNoise(5), r = mulberry(9), rows = 10, cols = 8; const t = [...Array(rows * cols)].map(() => r());
  return build(512, (u, v) => { const row = Math.floor(v * rows), off = (row % 2) * 0.5, uu = u * cols + off, col = Math.floor(uu), fu = uu - col, fv = v * rows - row;
    const round = Math.sin(fu * Math.PI), shade = 0.55 + round * 0.45 - (fv > 0.85 ? (fv - 0.85) * 3 : 0); const k = t[(row * cols + (col % cols)) % t.length], nn = n(u * 12, v * 12, 12, 4) * 0.5 + 0.5;
    const base = mixc(hex("#B4563A"), hex("#D27A4E"), k), c = mixc(base, hex("#6E3A28"), (1 - shade) * 0.6 + nn * 0.15); const moss = Math.max(0, n(u * 5, v * 5, 5, 3) - 0.25) * 1.2;
    return [...mixc(c, hex("#7C7B4E"), moss * 0.6), round * 0.8 + nn * 0.1 - (fv > 0.88 ? 0.4 : 0)]; }, { repeat: rep, strength: 4 }); });
// assi di legno
export const wood = (tone = "#A87B4F", rep = [1, 1], planks = 6) => once("wood" + tone + rep + planks, () => { const n = makeNoise(13), r = mulberry(4); const t = [...Array(planks)].map(() => r()); const base = hex(tone);
  return build(256, (u, v) => { const p = Math.floor(v * planks), fv = v * planks - p; const grain = Math.sin((u * 40 + n(u * 3, v * 30, 3, 3) * 6 + t[p] * 9) * 2) * 0.5 + 0.5, nn = n(u * 8, v * 8, 8, 3) * 0.5 + 0.5;
    const gap = fv < 0.05 || fv > 0.95; const c = mixc(mixc(base, hex("#5A3D24"), grain * 0.28 + t[p] * 0.2), hex("#E5C79C"), nn * 0.12);
    return [...(gap ? mixc(c, hex("#2A1C10"), 0.7) : c), gap ? 0 : 0.6 + grain * 0.15]; }, { repeat: rep, strength: 2 }); });
// corteccia
export const bark = () => once("bark", () => { const n = makeNoise(17);
  return build(256, (u, v) => { const a = n(u * 6, v * 1.5, 6, 4) * 0.5 + 0.5, f = Math.abs(Math.sin(u * 30 + a * 6)); return [...mixc(hex("#5B4632"), hex("#8E7759"), a * 0.6 + f * 0.25), a * 0.6 + f * 0.4]; }, { repeat: [2, 2], strength: 4 }); });
// prato (variazione di colore e microrilievo)
export const meadow = (rep = [60, 60]) => once("meadow" + rep, () => { const n = makeNoise(21);
  return build(512, (u, v) => { const a = n(u * 8, v * 8, 8, 5) * 0.5 + 0.5, b = n(u * 64, v * 64, 64, 2) * 0.5 + 0.5; const c = mixc(mixc(hex("#5E8A3A"), hex("#8FAF4F"), a), hex("#3F6B2E"), b * 0.35); const dry = Math.max(0, n(u * 3, v * 3, 3, 3) - 0.2) * 1.5;
    return [...mixc(c, hex("#B7A866"), dry * 0.5), a * 0.4 + b * 0.6]; }, { repeat: rep, strength: 1.5 }); });
// terra lavorata
export const soil = (rep = [1, 1]) => once("soil" + rep, () => { const n = makeNoise(29);
  return build(256, (u, v) => { const a = n(u * 10, v * 10, 10, 5) * 0.5 + 0.5, s = Math.sin(v * 40 + a * 2) * 0.5 + 0.5; return [...mixc(hex("#4A3423"), hex("#7A5A3D"), a * 0.7 + s * 0.2), s * 0.6 + a * 0.4]; }, { repeat: rep, strength: 3 }); });
// ghiaia del sentiero
export const gravel = (rep = [1, 1]) => once("gravel" + rep, () => { const n = makeNoise(31);
  return build(256, (u, v) => { const a = n(u * 40, v * 40, 40, 2) * 0.5 + 0.5, b = n(u * 5, v * 5, 5, 3) * 0.5 + 0.5; return [...mixc(hex("#B9A27E"), hex("#E2D1AE"), a * 0.8 + b * 0.2), a]; }, { repeat: rep, strength: 3 }); });
// crosta del formaggio
export const rind = () => once("rind", () => { const n = makeNoise(37);
  return build(256, (u, v) => { const a = n(u * 14, v * 14, 14, 4) * 0.5 + 0.5; return [...mixc(hex("#D9B96A"), hex("#F1DDA0"), a), a]; }, { repeat: [3, 1], strength: 2 }); });
// pelo delle capre (leggero rilievo)
export const fur = () => once("fur", () => { const n = makeNoise(41);
  return build(128, (u, v) => { const a = n(u * 30, v * 6, 30, 3) * 0.5 + 0.5; return [255 * (0.85 + a * 0.15), 255 * (0.83 + a * 0.15), 255 * (0.8 + a * 0.15), a]; }, { repeat: [2, 2], strength: 2 }); });

// etichetta disegnata per vasetti e bottiglie
export function label(text, sub, ink = "#14403E", paper = "#EFE4CC") {
  return once("label" + text + sub + ink, () => { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const x = c.getContext("2d");
    x.fillStyle = paper; x.fillRect(0, 0, 1024, 256); x.strokeStyle = ink; x.lineWidth = 4; x.strokeRect(18, 18, 988, 220);
    x.fillStyle = ink; x.textAlign = "center"; x.font = "400 82px 'Delius Swash Caps', serif"; x.fillText(text, 512, 134, 900); x.font = "500 34px 'Alegreya Sans', sans-serif"; x.fillText(sub, 512, 198, 900);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}

// il logo della Graziosa disegnato su canvas (per la portiera della macchina)
export const GOAT_PATHS = ["M 398 332 C 382 300 398 266 430 266 C 456 266 458 304 432 312", "M 430 266 C 370 262 318 300 302 360 C 286 425 300 500 346 546", "M 346 546 C 362 492 398 446 432 446 C 466 448 500 478 524 497"];
export function logoTex(size = 512) {
  return once("logo" + size, () => { const c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d"), k = size / 792, teal = "#7CCFCB";
    x.scale(k, k); x.fillStyle = "#070808"; x.beginPath(); x.arc(396, 396, 392, 0, 7); x.fill();
    const arc = (text, r, center, top, px) => { x.font = `400 ${px}px 'Delius Swash Caps', serif`; x.fillStyle = teal; x.textAlign = "center"; x.textBaseline = "alphabetic";
      const ws = [...text].map((ch) => x.measureText(ch).width + 3), tot = ws.reduce((a, b) => a + b, 0) / r; let a = top ? center - tot / 2 : center + tot / 2;
      [...text].forEach((ch, i) => { const half = ws[i] / 2 / r; a += top ? half : -half; x.save(); x.translate(396 + Math.cos(a) * r, 396 + Math.sin(a) * r); x.rotate(top ? a + Math.PI / 2 : a - Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); a += top ? half : -half; }); };
    arc("La Graziosa", 300, -Math.PI / 2, true, 104); arc("azienda agricola", 345, Math.PI / 2, false, 100);
    x.save(); x.translate(388, 378); x.scale(1.22, 1.22); x.translate(-392, -405); x.strokeStyle = teal; x.lineWidth = 8; x.lineCap = "round"; x.lineJoin = "round";
    GOAT_PATHS.forEach((d) => x.stroke(new Path2D(d))); x.fillStyle = teal; x.fill(new Path2D("M 344 540 Q 349 562 366 556 Q 356 548 358 528 Z")); x.beginPath(); x.arc(333, 393, 10, 0, 7); x.fill(); x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}
