// La Graziosa — copia il sito in dist/ per GitHub Pages
import { cpSync, rmSync, writeFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url)), dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true }); mkdirSync(dist, { recursive: true });
cpSync(join(root, "site"), dist, { recursive: true });
// Indirizzo di prova in una sottocartella (es. eddynaudo.github.io/AliceFattoria): SITE_BASE="/AliceFattoria".
// Con un dominio proprio SITE_BASE resta vuoto e non cambia nulla.
const BASE = (process.env.SITE_BASE || "").replace(/\/$/, "");
if (BASE) {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "vendor") walk(p); return; }
    if (!/\.(html|js|css|json|webmanifest)$/.test(e.name)) return;
    const t = readFileSync(p, "utf8");
    const n = t.replace(/(["'`])\/(admin|fonts|icons|vendor|js|data|privacy|foto)\//g, `$1${BASE}/$2/`).replace(/(["'(])\/site\.css/g, `$1${BASE}/site.css`);
    if (n !== t) writeFileSync(p, n);
  });
  walk(dist);
}
const HOME = BASE + "/";
writeFileSync(join(dist, "robots.txt"), "User-agent: *\nDisallow: /\n");
writeFileSync(join(dist, "404.html"), '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=' + HOME + '"><title>La Graziosa</title><a href="' + HOME + '">Torna alla fattoria</a>');
writeFileSync(join(dist, ".nojekyll"), "");
if (process.env.SITE_DOMAIN) writeFileSync(join(dist, "CNAME"), process.env.SITE_DOMAIN + "\n");
console.log("✓ dist pronta");
