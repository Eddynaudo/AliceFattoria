// La Graziosa — prodotti di stagione, richiesta e invio via WhatsApp o e-mail (niente pagamenti online)

const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "style") Object.assign(el.style, v); else if (k in el && typeof v !== "string") el[k] = v; else el.setAttribute(k, v === true ? "" : v); } kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c))); }); return el; }
let toastT; const toast = (m) => { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); };

const UNO = { forme: "forma", confezioni: "confezione", pezzi: "pezzo", cestini: "cestino", cassettine: "cassettina", cassette: "cassetta", vasetti: "vasetto", kg: "kg" };
const un = (p, q) => (q === 1 ? UNO[p.unita] || p.unita : p.unita);
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const cfg = await fetch("/data/config.json").then((r) => r.json());
// errori del sito: finiscono nel registro che vede il Tecnico
const SID = (() => { try { let s = sessionStorage.getItem("gz-sid"); if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("gz-sid", s); } return s; } catch (e) { return "anon-" + Date.now(); } })();
function logErr(msg, det) { try { fetch(`${cfg.supabase.url}/rest/v1/rpc/gz_log_error`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: cfg.supabase.key, Authorization: `Bearer ${cfg.supabase.key}` }, body: JSON.stringify({ p_dove: "sito", p_pagina: location.pathname + location.hash, p_msg: String(msg).slice(0, 500), p_det: String(det || "").slice(0, 2000), p_browser: navigator.userAgent.slice(0, 200), p_sid: SID }) }); } catch (e) {} }
addEventListener("error", (e) => { if (e.message) logErr(e.message, `${e.filename || ""}:${e.lineno || ""}:${e.colno || ""} ${e.error?.stack || ""}`); });
addEventListener("unhandledrejection", (e) => logErr("Promise: " + (e.reason?.message || e.reason), e.reason?.stack));
// prodotti, foto e sezioni: dal database (li cambia Alice dall'area admin); se non risponde, l'elenco di riserva del sito
const DB = (path) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 10000); return fetch(`${cfg.supabase.url}/rest/v1/${path}`, { signal: c.signal, headers: { apikey: cfg.supabase.key, Authorization: `Bearer ${cfg.supabase.key}` } }).then((r) => { clearTimeout(t); if (!r.ok) throw new Error("db " + r.status); return r.json(); }); };
let tutti = [], SITE = {}, ALBUM = null, products = [], byId = {};
const ordinabile = (p) => p && p.disponibile !== false;
async function leggiDati() { const [p, s, a] = await Promise.all([DB("gz_products?select=*&order=ordine.asc,nome.asc"), DB("gz_site?select=name,value"), DB("gz_album?select=*&order=ordine.asc")]); if (!p.length) throw new Error("vuoto"); return [p, Object.fromEntries(s.map((x) => [x.name, x.value || {}])), a]; }
function applica(p, s, a) {
  tutti = p; SITE = s; ALBUM = a;
  tutti.forEach((x) => { x.unita ||= "pezzi"; x.mesi = x.mesi?.length ? x.mesi : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; x.categoria ||= ""; });
  products = tutti.filter((x) => x.sezione === "fattoria");
  byId = Object.fromEntries(tutti.filter((x) => x.richiedibile !== false && x.sezione !== "allevamento" && x.sezione !== "collaborazioni").map((x) => [x.id, x]));
}
try { applica(...(await leggiDati())); }
catch (e) { applica((await fetch("/data/products.json").then((r) => r.json())).map((x) => ({ ...x, sezione: "fattoria", disponibile: true, richiedibile: true })), {}, null); if (e.message !== "vuoto") logErr("Database non raggiunto, uso l’elenco di riserva", e.message); }
const KEY = "graziosa-richiesta";
let req = {}; try { req = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
Object.keys(req).forEach((k) => { if (!ordinabile(byId[k])) delete req[k]; });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(req)); } catch (e) {} drawCount(); if (window.scriviItems) window.scriviItems(); if (window.mercatoDraw) window.mercatoDraw(); };
const count = () => Object.values(req).reduce((a, b) => a + b, 0);
function drawCount() { const b = $("#req-count"), n = count(); b.hidden = !n; b.textContent = n;
  const bar = $("#bar"); if (bar) { bar.classList.toggle("has-items", !!n); $("#bar-t").textContent = n ? "La tua richiesta" : "Fai una richiesta"; $("#bar-s").textContent = n ? `${n} ${n === 1 ? "prodotto scelto" : "prodotti scelti"} · rivedi e invia` : "Scegli i prodotti, poi mandamela"; $("#bar-n").textContent = n || "+"; } }
function setQty(id, q, quiet) { if (q <= 0) delete req[id]; else req[id] = Math.min(20, q); save(); drawGrid(); if (!quiet && q > 0) { const btn = $("#req-btn"); btn.classList.remove("bump"); void btn.offsetWidth; btn.classList.add("bump"); } }

// quando c'è: "tutto l'anno", "a giugno", "da marzo a novembre", "luglio e agosto"
function quando(m) {
  if (m.length === 12) return "Tutto l’anno";
  const s = [...m].sort((a, b) => a - b); if (s.length === 1) return `Solo a ${MESI[s[0] - 1]}`;
  const contig = s.every((x, i) => !i || x === s[i - 1] + 1);
  if (contig && s.length === 2) return `${MESI[s[0] - 1][0].toUpperCase() + MESI[s[0] - 1].slice(1)} e ${MESI[s[1] - 1]}`;
  if (contig) return `Da ${MESI[s[0] - 1]} a ${MESI[s.at(-1) - 1]}`;
  return s.map((x) => MESI[x - 1]).join(", ");
}
const nextMonth = (p, from) => { for (let i = 1; i <= 12; i++) { const m = ((from - 1 + i) % 12) + 1; if (p.mesi.includes(m)) return m; } return from; };

// ---------- la lavagna ----------
const now = new Date().getMonth() + 1; let month = now; const thumbs = {};
function drawMonths() {}
const pic = (p) => p.foto ? h("img", { class: "foto", src: p.foto, alt: "", loading: "lazy", decoding: "async" }) : thumbs[p.id] ? h("img", { src: thumbs[p.id], alt: "" }) : h("span", { class: "ph" });
const stepper = (p, cls = "") => { const q = req[p.id] || 0; return h("div", { class: "qty " + cls }, h("button", { type: "button", "aria-label": `Togli una unità di ${p.nome}`, onclick: () => setQty(p.id, q - 1) }, "−"), h("output", { "aria-live": "polite" }, q), h("button", { type: "button", "aria-label": `Aggiungi una unità di ${p.nome}`, onclick: () => setQty(p.id, q + 1) }, "+")); };
function drawGrid() {
  const inSeason = products.filter((p) => p.mesi.includes(month)), off = products.filter((p) => !p.mesi.includes(month));
  const cats = [...new Set(inSeason.map((p) => p.categoria))];
  const card = (p) => h("article", { class: "card" + (ordinabile(p) ? "" : " off") },
    h("button", { type: "button", class: "card-pic", onclick: () => openProduct(p), "aria-label": `Apri la scheda di ${p.nome}` }, pic(p)),
    h("div", { class: "card-body" }, h("h4", {}, p.nome), h("p", { class: "fmt" }, p.formato), h("p", { class: "short" }, p.breve), h("p", { class: "quando" }, quando(p.mesi)),
      h("div", { class: "card-foot" }, !ordinabile(p) ? h("span", { class: "non-disp" }, "Al momento non disponibile") : req[p.id] ? [stepper(p), h("span", { class: "in-req" }, `${un(p, req[p.id])} nella richiesta`)] : h("button", { type: "button", class: "add", onclick: () => { setQty(p.id, 1); toast(`${p.nome}: aggiunto alla richiesta`); } }, "Aggiungi alla richiesta"))));
  const sx = {}; document.querySelectorAll("#grid .cat-row").forEach((r) => { sx[r.dataset.cat] = r.scrollLeft; });
  const catId = (c) => "cat-" + cats.indexOf(c);
  $("#grid").replaceChildren(...(inSeason.length ? [
    cats.length > 1 ? h("nav", { class: "cat-chips", "aria-label": "Vai a una categoria" }, cats.map((c) => h("a", { href: "#" + catId(c), class: "chip", onclick: (e) => { e.preventDefault(); const t = document.getElementById(catId(c)); scrollTo({ top: t.getBoundingClientRect().top + scrollY - 144, behavior: "smooth" }); } }, c))) : null,
    ...cats.flatMap((c) => { const list = inSeason.filter((p) => p.categoria === c);
      return [h("h3", { class: "cat-title", id: catId(c) }, h("span", {}, c), h("small", { class: "cat-n" }, `${list.length} ${list.length === 1 ? "prodotto" : "prodotti"}`)), h("div", { class: "cat-row", "data-cat": c }, list.map(card))]; })
  ] : [h("p", { class: "empty-month" }, "In questo mese la fattoria riposa. Scrivimi lo stesso: qualcosa salta sempre fuori.")]));
  document.querySelectorAll("#grid .cat-row").forEach((r) => { if (sx[r.dataset.cat]) r.scrollLeft = sx[r.dataset.cat]; });
  watchChips();
  $("#later-title").hidden = !off.length;
  $("#later").replaceChildren(...off.map((p) => h("li", {}, h("span", {}, p.nome), h("em", {}, `torna a ${MESI[nextMonth(p, month) - 1]}`))));
}
let chipIO = null;
function watchChips() {
  if (chipIO) chipIO.disconnect(); if (!("IntersectionObserver" in window)) return;
  chipIO = new IntersectionObserver((es) => { es.forEach((e) => { if (!e.isIntersecting) return; const i = e.target.id; document.querySelectorAll(".cat-chips .chip").forEach((c) => { const on = c.getAttribute("href") === "#" + i; c.classList.toggle("is-on", on); if (on) c.parentNode.scrollTo({ left: c.offsetLeft - 14, behavior: "smooth" }); }); }); }, { rootMargin: "-130px 0px -55% 0px" });
  document.querySelectorAll("#grid .cat-title").forEach((t) => chipIO.observe(t));
}
drawMonths(); drawGrid(); drawCount();
const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 2500 }) : (f) => setTimeout(f, 600);
const conModello = products.filter((p) => !p.foto && p.model);
if (conModello.length) idle(async () => { try { await document.fonts.load("40px 'Delius Swash Caps'"); } catch (e) {} Object.assign(thumbs, await (await import("./models.js")).renderThumbs(conModello)); drawGrid(); });

// ---------- scheda prodotto con il modello che gira ----------
let stopViewer = null;
function closeSheet() { $("#sheet").hidden = true; $("#veil").hidden = true; if (stopViewer) { stopViewer(); stopViewer = null; } document.body.classList.remove("lock"); }
function openProduct(p) {
  let q = Math.max(1, req[p.id] || 1); const qEl = h("output", {}, q), cv = h("canvas", { class: "view", "aria-label": `Modello 3D di ${p.nome}: trascina per girarlo` });
  const sheet = $("#sheet"); sheet.replaceChildren(h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: closeSheet }, "×"),
    h("div", { class: "sheet-pic" + (p.foto ? " has-foto" : "") }, p.foto ? pic(p) : [cv, h("small", {}, "Trascina per girarlo")]),
    h("div", { class: "sheet-txt" }, h("p", { class: "cat" }, p.categoria), h("h2", {}, p.nome), h("p", { class: "fmt" }, p.formato), h("p", {}, p.storia),
      h("p", { class: "note" }, `${quando(p.mesi)}. Il prezzo te lo confermo nella risposta, insieme al giorno di consegna.${p.illustrativa ? " La foto è indicativa." : ""}`),
      !ordinabile(byId[p.id]) ? h("p", { class: "non-disp big" }, p.sezione === "allevamento" ? "" : "Al momento non disponibile: scrivimi se ti interessa, ti avviso quando torna.") : h("div", { class: "buy" }, h("div", { class: "qty" }, h("button", { type: "button", "aria-label": "Uno in meno", onclick: () => { q = Math.max(1, q - 1); qEl.textContent = q; } }, "−"), qEl, h("button", { type: "button", "aria-label": "Uno in più", onclick: () => { q = Math.min(20, q + 1); qEl.textContent = q; } }, "+")),
        h("span", {}, p.unita),
        h("button", { type: "button", class: "btn btn-ink", onclick: () => { setQty(p.id, q); closeSheet(); toast(`${p.nome}: ${q} ${un(p, q)} nella richiesta`); } }, req[p.id] ? "Aggiorna la richiesta" : "Aggiungi alla richiesta"))));
  sheet.hidden = false; $("#veil").hidden = false; document.body.classList.add("lock"); sheet.setAttribute("aria-label", p.nome);
  if (!p.foto) import("./models.js").then((m) => { stopViewer = m.viewer(cv, p); }).catch(() => cv.replaceWith(pic(p)));
  $(".x", sheet).focus();
}

// ---------- la richiesta ----------
const form = { nome: "", telefono: "", email: "", zona: "", via: "", civico: "", cap: "", citta: "", campanello: "", quando: "", note: "", privacy: false };
try { Object.assign(form, JSON.parse(localStorage.getItem(KEY + "-dati") || "{}")); } catch (e) {}
const saveForm = () => { try { localStorage.setItem(KEY + "-dati", JSON.stringify(form)); } catch (e) {} };
delete form.indirizzo;

// ---------- indirizzo di consegna: via con suggerimenti, numero civico a parte, oppure il punto scelto sulla mappa ----------
const cityOf = (p) => p.city || p.town || p.village || p.municipality || (["city", "town", "village"].includes(p.type) ? p.name : "") || "";
const streetOf = (p) => p.street || (["street", "road"].includes(p.type) || p.osm_key === "highway" ? p.name : "") || "";
const nrm = (x) => String(x || "").toLowerCase().replace(/\s/g, "");
async function photon(q, n = 8) {
  const c = cfg.centro ? `&lat=${cfg.centro.lat}&lon=${cfg.centro.lon}` : "";
  const r = await fetch(`https://photon.komoot.io/api/?lang=default&limit=${n}${c}&q=${encodeURIComponent(q)}`); if (!r.ok) throw new Error("mappa");
  const d = await r.json(); return (d.features || []).filter((f) => f.properties?.countrycode === "IT").map((f) => ({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], p: f.properties }));
}
async function photonReverse(lat, lon) {
  try { const r = await fetch(`https://photon.komoot.io/reverse?lang=default&lat=${lat}&lon=${lon}&limit=1`); const d = await r.json(); return d.features?.[0]?.properties || null; } catch (e) { return null; }
}
// la mappa per scegliere il punto (Leaflet ospitato sul sito, mappa di OpenStreetMap)
let leafletP = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return (leafletP ||= new Promise((ok, ko) => { const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/vendor/leaflet/leaflet.css"; document.head.append(css);
    const s = document.createElement("script"); s.src = "/vendor/leaflet/leaflet.js"; s.onload = () => ok(window.L); s.onerror = () => { leafletP = null; ko(new Error("mappa")); }; document.head.append(s); }));
}
function pickOnMap(start) {
  return new Promise(async (resolve) => {
    let L; try { L = await loadLeaflet(); } catch (e) { toast("La mappa non si apre ora: scrivi l’indirizzo a mano."); return resolve(null); }
    const c0 = start || cfg.centro || { lat: 44.8, lon: 8.8 };
    const mapEl = h("div", { class: "mp-map" }), info = h("p", { class: "mp-info", "aria-live": "polite" }, "Tocca la mappa o trascina il segnaposto sul punto di consegna.");
    let pt = { lat: c0.lat, lon: c0.lon };
    const done = (v) => { wrap.remove(); document.body.classList.toggle("lock", !$("#drawer").hidden || !$("#sheet").hidden); resolve(v); };
    const mine = h("button", { type: "button", class: "btn btn-line", onclick: () => { if (!navigator.geolocation) return toast("Il telefono non dà la posizione"); info.textContent = "Cerco la tua posizione…";
      navigator.geolocation.getCurrentPosition((p) => { pt = { lat: p.coords.latitude, lon: p.coords.longitude }; mk.setLatLng([pt.lat, pt.lon]); map.setView([pt.lat, pt.lon], 18); info.textContent = "Ecco la tua posizione: sposta il segnaposto se serve."; }, () => { info.textContent = "Posizione non disponibile: tocca la mappa sul punto giusto."; }, { enableHighAccuracy: true, timeout: 10000 }); } }, "📍 La mia posizione");
    const use = h("button", { type: "button", class: "btn btn-ink", onclick: () => done(pt) }, "Usa questo punto");
    const wrap = h("div", { class: "mp", role: "dialog", "aria-modal": "true", "aria-label": "Scegli il punto di consegna sulla mappa" },
      h("div", { class: "mp-card" }, h("header", {}, h("h2", {}, "Dove consegno?"), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: () => done(null) }, "×")), mapEl, info, h("div", { class: "mp-btns" }, mine, use)));
    document.body.append(wrap); document.body.classList.add("lock");
    const map = L.map(mapEl, { zoomControl: true }).setView([pt.lat, pt.lon], start ? 17 : 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    const icon = L.icon({ iconUrl: "/vendor/leaflet/images/marker-icon.png", iconRetinaUrl: "/vendor/leaflet/images/marker-icon-2x.png", shadowUrl: "/vendor/leaflet/images/marker-shadow.png", iconSize: [25, 41], iconAnchor: [12, 41] });
    const mk = L.marker([pt.lat, pt.lon], { draggable: true, icon }).addTo(map);
    mk.on("dragend", () => { const p = mk.getLatLng(); pt = { lat: p.lat, lon: p.lng }; });
    map.on("click", (e) => { pt = { lat: e.latlng.lat, lon: e.latlng.lng }; mk.setLatLng(e.latlng); });
    setTimeout(() => map.invalidateSize(), 60);
  });
}

// un blocco indirizzo: st = dove salvare i campi, opts.required = obbligatorio, opts.save = salva i dati
function makeAddr(st, opts = {}) {
  let STREET = null, tCiv = null;
  const full = () => [[st.via, st.civico].map((x) => (x || "").trim()).filter(Boolean).join(" "), [st.cap, st.citta].map((x) => (x || "").trim()).filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const completo = () => full() + ((st.campanello || "").trim() ? ` (${st.campanello.trim()})` : "");
  const empty = () => !["via", "civico", "citta"].some((k) => (st[k] || "").trim());
  let GEO = st.pick && st.pick.via === st.via && st.pick.citta === st.citta ? { lat: st.pick.lat, lon: st.pick.lon, precise: true, picked: true, label: full() } : null;
  const ok = h("p", { class: "addr-ok", "aria-live": "polite" }), mapBox = h("div", { class: "addr-map", hidden: true });
  const status = (kind, msg) => { ok.className = "addr-ok " + (kind || ""); ok.textContent = msg || ""; };
  const showMap = (g) => { if (!g) { mapBox.hidden = true; mapBox.replaceChildren(); return; } const d = 0.004, bb = [g.lon - d, g.lat - d * 0.7, g.lon + d, g.lat + d * 0.7].join(",");
    mapBox.replaceChildren(h("iframe", { title: "Dove consegno", loading: "lazy", src: `https://www.openstreetmap.org/export/embed.html?bbox=${bb}&layer=mapnik&marker=${g.lat},${g.lon}` })); mapBox.hidden = false; };
  const list = h("ul", { class: "addr-list", role: "listbox", hidden: true }); let t = null, items = [], sel = -1;
  const field = (k, label, a = {}) => { const i = h("input", { value: st[k] || "", autocomplete: a.ac || "off", inputmode: a.im || null, maxlength: a.max || 120, placeholder: a.ph || "", oninput: (e) => { st[k] = e.target.value; opts.save && opts.save(); a.on && a.on(e); } });
    return [h("label", { class: "field" + (a.cls ? " " + a.cls : "") }, h("span", {}, label), i), i]; };
  const [viaF, viaIn] = field("via", "Via o piazza" + (opts.required ? " *" : ""), { ph: "Inizia a scrivere, poi scegli", on: (e) => { STREET = null; GEO = null; st.pick = null; status(); showMap(null); clearTimeout(t); const q = e.target.value.trim(); if (q.length < 3) { items = []; return draw(); }
    t = setTimeout(async () => { try { const r = await photon(q, 10), seen = new Set(); items = r.map((x) => ({ street: streetOf(x.p), city: cityOf(x.p), cap: x.p.postcode || "", prov: (x.p.county || "").replace(/^Provincia di /i, ""), lat: x.lat, lon: x.lon })).filter((x) => x.street && x.city).filter((x) => { const k = (x.street + "|" + x.city).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6); sel = -1; draw(); } catch (x) { items = []; draw(); } }, 300); } });
  const [capF, capIn] = field("cap", "CAP", { im: "numeric", max: 5, ac: "postal-code", on: () => { GEO = null; } });
  const [cittaF, cittaIn] = field("citta", "Paese o città" + (opts.required ? " *" : ""), { ac: "address-level2", on: () => { GEO = null; } });
  const [civF, civIn] = field("civico", "Numero civico" + (opts.required ? " *" : ""), { cls: "civ", max: 12, ph: "Es. 12/A", on: () => { if (GEO?.picked) { GEO.label = full(); return; } GEO = null; clearTimeout(tCiv); tCiv = setTimeout(locate, 600); } });
  const [campF] = field("campanello", "Scala, interno, citofono (facoltativo)", { max: 120 });
  [capIn, cittaIn].forEach((i) => i.addEventListener("change", () => { if (!GEO?.picked) locate(); }));
  const step2 = h("div", { class: "addr-step s2" + (st.via ? " on" : "") }, h("b", { class: "addr-n" }, "2"), h("div", {}, h("p", { class: "addr-lbl" }, "Scrivi il numero civico"), civF, h("small", { class: "addr-tip" }, "Se la casa non ha numero, scrivi SNC."), campF));
  const needCiv = (on) => step2.classList.toggle("need", on);
  function draw() { list.replaceChildren(...items.map((g, i) => h("li", {}, h("button", { type: "button", class: i === sel ? "on" : "", onpointerdown: (e) => { e.preventDefault(); pick(g); } }, g.street, h("small", {}, [g.cap, g.city, g.prov && g.prov !== g.city ? "prov. " + g.prov : ""].filter(Boolean).join(" · ")))))); list.hidden = !items.length; }
  viaIn.addEventListener("keydown", (e) => { if (!items.length) return; if (e.key === "ArrowDown") { sel = (sel + 1) % items.length; draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { sel = (sel - 1 + items.length) % items.length; draw(); e.preventDefault(); } else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); pick(items[sel]); } else if (e.key === "Escape") { items = []; draw(); } });
  viaIn.addEventListener("blur", () => setTimeout(() => { items = []; draw(); }, 180));
  const fill = () => { viaIn.value = st.via || ""; capIn.value = st.cap || ""; cittaIn.value = st.citta || ""; civIn.value = st.civico || ""; opts.save && opts.save(); };
  function pick(g) { st.via = g.street; st.citta = g.city; st.cap = g.cap; fill(); STREET = { lat: g.lat, lon: g.lon }; items = []; draw(); showMap(STREET); step2.classList.add("on");
    if ((st.civico || "").trim()) locate(); else { needCiv(true); status("bad", "Ora scrivi il numero civico ↑"); setTimeout(() => { civIn.focus(); civIn.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80); } }
  async function locate() {
    clearTimeout(tCiv); if (GEO?.picked) return GEO; GEO = null; const via = (st.via || "").trim(), civ = (st.civico || "").trim(), city = (st.citta || "").trim();
    if (!via || !city) { status(); showMap(STREET); return null; }
    if (!civ) { needCiv(true); status("bad", "Ora scrivi il numero civico ↑"); showMap(STREET); return null; }
    needCiv(false); status("", "Cerco l’indirizzo sulla mappa…"); let g = null;
    if (!/^snc$/i.test(civ)) { try { const r = await photon(`${via} ${civ}, ${(st.cap || "").trim()} ${city}`, 6); const hit = r.find((x) => x.p.housenumber && nrm(x.p.housenumber) === nrm(civ) && nrm(cityOf(x.p)) === nrm(city)); if (hit) g = { lat: hit.lat, lon: hit.lon, precise: true }; } catch (e) {} }
    if (!g && STREET) g = { ...STREET, precise: false };
    if (!g) { try { const r = await photon(`${via}, ${city}`, 1); if (r[0]) g = { lat: r[0].lat, lon: r[0].lon, precise: false }; } catch (e) {} }
    if (!g) { status("bad", "Non trovo la via: controlla via e paese, oppure scegli il punto sulla mappa."); showMap(null); return null; }
    GEO = { ...g, label: full() }; showMap(GEO);
    status("good", g.precise ? `✓ Trovato: ${GEO.label}` : `✓ Via trovata (${GEO.label}). Per essere precisi puoi scegliere il punto sulla mappa.`); return GEO;
  }
  const mapBtn = h("button", { type: "button", class: "addr-mapbtn", onclick: async () => {
    const p = await pickOnMap(GEO || STREET); if (!p) return; status("", "Leggo l’indirizzo del punto scelto…");
    const r = await photonReverse(p.lat, p.lon);
    if (r) { st.via = streetOf(r) || st.via || ""; st.citta = cityOf(r) || st.citta || ""; st.cap = r.postcode || st.cap || ""; if (r.housenumber) st.civico = r.housenumber; fill(); }
    step2.classList.add("on"); GEO = { lat: p.lat, lon: p.lon, precise: true, picked: true, label: full() }; st.pick = { lat: p.lat, lon: p.lon, via: st.via, citta: st.citta }; opts.save && opts.save(); showMap(GEO);
    if (!(st.civico || "").trim()) { needCiv(true); status("good", "✓ Punto scelto sulla mappa. Scrivi il numero civico (o SNC) ↑"); setTimeout(() => civIn.focus(), 80); }
    else { needCiv(false); status("good", `✓ Punto scelto sulla mappa: ${full()}`); }
  } }, h("span", { "aria-hidden": "true" }, "🗺️"), h("span", {}, h("b", {}, "Scegli il punto sulla mappa"), h("small", {}, "Tocca casa tua: l’indirizzo si compila da solo")));
  const el = h("fieldset", { class: "addr-box" }, h("legend", {}, opts.title || "Indirizzo di consegna *"), opts.intro ? h("p", { class: "addr-intro" }, opts.intro) : null, mapBtn,
    h("div", { class: "addr-or" }, h("span", {}, "oppure scrivilo")),
    h("div", { class: "addr-step" }, h("b", { class: "addr-n" }, "1"), h("div", {}, h("p", { class: "addr-lbl" }, "Scrivi la via e scegli il suggerimento"), h("div", { class: "addr-ac" }, viaF, list), h("div", { class: "two addr-cc" }, capF, cittaF))),
    step2, ok, mapBox);
  setTimeout(() => { if (GEO) { showMap(GEO); status("good", `✓ Punto scelto sulla mappa: ${full()}`); } else if ((st.via || "").trim() && (st.civico || "").trim() && (st.citta || "").trim()) locate(); }, 0);
  // controllo prima dell'invio: "" se va bene, altrimenti il messaggio
  async function check() {
    if (!opts.required && empty()) return "";
    const focus = (i) => { i.focus(); i.scrollIntoView({ behavior: "smooth", block: "center" }); };
    if ((st.via || "").trim().length < 3) { focus(viaIn); return "Scrivi la via di consegna e scegli il suggerimento, oppure scegli il punto sulla mappa"; }
    if (!(st.civico || "").trim()) { needCiv(true); focus(civIn); return "Scrivi il numero civico (se non c’è, SNC)"; }
    if ((st.citta || "").trim().length < 2) { focus(cittaIn); return "Scrivi il paese o la città"; }
    if (!GEO || (!GEO.picked && GEO.label !== full())) await locate();
    if (!GEO) { focus(viaIn); return "Non trovo l’indirizzo: controlla via, civico e paese, oppure scegli il punto sulla mappa"; }
    GEO.label = full(); return "";
  }
  const payload = () => GEO ? { indirizzo: completo(), lat: GEO.lat, lon: GEO.lon, indirizzo_norm: (GEO.picked ? "punto scelto sulla mappa: " : GEO.precise ? "civico trovato: " : "posizione della via: ") + full() } : { indirizzo: empty() ? "" : completo() };
  return { el, check, payload, completo, empty };
}
function closeDrawer() { $("#drawer").hidden = true; $("#veil").hidden = true; document.body.classList.remove("lock"); }
function openDrawer() { drawDrawer(); $("#drawer").hidden = false; $("#veil").hidden = false; document.body.classList.add("lock"); $(".x", $("#drawer")).focus(); }
function reqText() {
  const z = cfg.zone.find((x) => x.id === form.zona);
  return [`Ciao! Vorrei fare una richiesta a ${cfg.nome}:`, ...Object.entries(req).map(([k, q]) => `• ${q} ${un(byId[k], q)} di ${byId[k].nome} (${byId[k].formato})`), "",
    z ? `Zona: ${z.nome} (${z.distanza}), giro: ${z.giorno}` : null, `Indirizzo: ${drawerAddr ? drawerAddr.completo() : ""}`, form.quando ? `Quando mi trovi: ${form.quando}` : null, "",
    `Nome: ${form.nome}`, form.telefono ? `Telefono: ${form.telefono}` : null, form.note ? `Note: ${form.note}` : null].filter((x) => x !== null).join("\n");
}
let drawerAddr = null;
function drawDrawer() {
  const d = $("#drawer"), items = Object.entries(req);
  const head = h("header", {}, h("h2", {}, "La tua richiesta"), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: closeDrawer }, "×"));
  if (!items.length) return d.replaceChildren(head, h("div", { class: "empty" }, h("p", {}, "Non hai ancora scelto niente."), h("p", { class: "hand" }, "Guarda cosa c’è in questo mese e aggiungi quello che ti interessa."), h("button", { class: "btn btn-ink", type: "button", onclick: () => { closeDrawer(); location.hash = "#stagione"; } }, "Vedi i prodotti di stagione")));
  const inp = (k, ph, tag = "input", type = "text", ac) => h(tag, { value: form[k], placeholder: ph, type: tag === "input" ? type : null, autocomplete: ac || null, rows: tag === "textarea" ? 2 : null, oninput: (e) => { form[k] = e.target.value; saveForm(); } }, tag === "textarea" ? form[k] : null);
  drawerAddr = makeAddr(form, { required: true, save: saveForm });
  const check = async () => { if (!form.zona) return "Scegli la tua zona di consegna";
    const ae = await drawerAddr.check(); if (ae) return ae;
    if (form.nome.trim().length < 2) return "Scrivi il tuo nome";
    if (!form.telefono.trim() && !form.email.trim()) return "Lascia un telefono o un’e-mail per la risposta"; if (!form.privacy) return "Serve il consenso per usare i tuoi dati per la consegna"; return ""; };
  const sendWa = async () => { const e = await check(); if (e) return toast(e); window.open(`https://wa.me/${String(cfg.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(reqText())}`, "_blank", "noopener"); };
  const sendApp = async (ev) => {
    const btn = ev.currentTarget; btn.disabled = true; btn.textContent = "Controllo l’indirizzo…";
    const e = await check(); if (e) { btn.disabled = false; btn.textContent = "Invia la richiesta"; return toast(e); }
    btn.textContent = "Invio in corso…";
    const z = cfg.zone.find((x) => x.id === form.zona);
    try {
      const r = await fetch(`${cfg.supabase.url}/functions/v1/gz-api`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.supabase.key, Authorization: `Bearer ${cfg.supabase.key}` },
        body: JSON.stringify({ action: "request", nome: form.nome, telefono: form.telefono, email: form.email, zona_id: form.zona, zona_nome: z ? `${z.nome} (${z.distanza})` : "", ...drawerAddr.payload(), quando: form.quando, note: form.note, privacy: form.privacy, sito: hp.value,
          items: Object.entries(req).map(([k, q]) => ({ id: k, nome: byId[k].nome, formato: byId[k].formato, unita: un(byId[k], q), qty: q })) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error === "TROPPE_RICHIESTE" ? "Hai già mandato diverse richieste: riprova tra qualche minuto." : "Non sono riuscita a ricevere la richiesta. Riprova, oppure scrivimi.");
      const nome = form.nome.split(" ")[0]; req = {}; save(); drawGrid(); $("#toast").hidden = true;
      d.replaceChildren(head, h("div", { class: "empty sent" }, h("p", { class: "sent-big" }, `Grazie ${nome}, la tua richiesta è arrivata.`), h("p", {}, "Mi arriva subito sul telefono. Ti rispondo con disponibilità, prezzo e giorno in cui passo" + (z && ["vicino", "valle", "citta"].includes(z.id) ? `: nella tua zona di solito passo ${z.giorno}.` : ".")), h("button", { class: "btn btn-ink", type: "button", onclick: closeDrawer }, "Torna al sito")));
    } catch (x) { toast(x.message); btn.disabled = false; btn.textContent = "Invia la richiesta"; }
  };
  const hp = h("input", { type: "text", name: "sito", tabindex: "-1", autocomplete: "off", class: "hp", "aria-hidden": "true" });
  d.replaceChildren(head,
    h("div", { class: "drawer-body" },
      h("ul", { class: "lines" }, items.map(([k, q]) => { const p = byId[k]; const off = !p.mesi.includes(now);
        return h("li", {}, h("span", { class: "lp" }, pic(p)), h("div", {}, h("strong", {}, p.nome), h("small", {}, off ? `${p.formato} · torna a ${MESI[nextMonth(p, now) - 1]}, la tengo da parte` : p.formato),
          h("div", { class: "row" }, h("div", { class: "qty" }, h("button", { type: "button", "aria-label": `Togli una unità di ${p.nome}`, onclick: () => { setQty(k, q - 1, true); drawDrawer(); } }, "−"), h("output", {}, q), h("button", { type: "button", "aria-label": `Aggiungi una unità di ${p.nome}`, onclick: () => { setQty(k, q + 1, true); drawDrawer(); } }, "+")), h("small", {}, un(p, q))))); })),
      h("fieldset", {}, h("legend", {}, "La tua zona"),
        cfg.zone.map((z) => h("label", { class: "opt" }, h("input", { type: "radio", name: "zona", checked: form.zona === z.id, onchange: () => { form.zona = z.id; saveForm(); } }), h("span", {}, h("b", {}, z.nome), h("small", {}, z.distanza), h("i", {}, ["vicino", "valle", "citta"].includes(z.id) ? `passo ${z.giorno}` : z.giorno))))),
      drawerAddr.el,
      h("label", { class: "field" }, h("span", {}, "Quando ti trovo (facoltativo)"), inp("quando", "Es. dopo le 17, oppure il sabato mattina")),
      h("label", { class: "field" }, h("span", {}, "Nome"), inp("nome", "Nome e cognome", "input", "text", "name")),
      h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Telefono"), inp("telefono", "Per avvisarti", "input", "tel", "tel")), h("label", { class: "field" }, h("span", {}, "E-mail (facoltativa)"), inp("email", "Per la conferma", "input", "email", "email"))),
      h("label", { class: "field" }, h("span", {}, "Note (facoltative)"), inp("note", "Un regalo, un citofono senza nome, una verdura che non mangi…", "textarea")),
      h("label", { class: "consenso" }, h("input", { type: "checkbox", checked: form.privacy, onchange: (e) => { form.privacy = e.target.checked; saveForm(); } }), h("span", {}, "Uso nome, recapiti e indirizzo solo per rispondere e consegnare. ", h("a", { href: "/privacy/", target: "_blank" }, "Informativa privacy"))), hp),
    h("footer", {},
      h("button", { class: "btn btn-ink btn-send", type: "button", onclick: sendApp }, "Invia la richiesta"),
      cfg.whatsapp ? h("button", { class: "btn btn-line", type: "button", onclick: sendWa }, "Oppure scrivimi su WhatsApp") : null,
      h("p", { class: "fine" }, "Non paghi niente adesso: ti rispondo con disponibilità, prezzo e giorno della consegna.")));
}
// ---------- «Scrivimi»: domande o prodotti, con l'indirizzo facoltativo ----------
(function scrivimi() {
  const box = $("#scrivi-form"); if (!box) return;
  const cf = { tipo: Object.keys(req).length ? "prodotti" : "domanda", messaggio: "", privacy: false };
  try { Object.assign(cf, JSON.parse(localStorage.getItem(KEY + "-scrivi") || "{}"), { privacy: false }); } catch (e) {}
  const saveCf = () => { try { localStorage.setItem(KEY + "-scrivi", JSON.stringify({ tipo: cf.tipo, messaggio: cf.messaggio })); } catch (e) {} };
  const addr = makeAddr(form, { save: saveForm, title: "Indirizzo di consegna", intro: "Se vuoi una consegna, dimmi dove: è facoltativo, ma così ti rispondo già con giorno e orario." });
  const inp = (o, k, ph, type = "text", ac) => h("input", { value: o[k] || "", placeholder: ph, type, autocomplete: ac || null, oninput: (e) => { o[k] = e.target.value; o === form ? saveForm() : saveCf(); } });
  const items = h("div", { class: "sc-items" });
  const opzioni = () => { const ok = products.filter(ordinabile), inS = ok.filter((p) => p.mesi.includes(now)), off = ok.filter((p) => !p.mesi.includes(now)), merc = SITE.mercato?.visibile ? tutti.filter((p) => p.sezione === "mercato" && byId[p.id] && ordinabile(p)) : [];
    return [h("option", { value: "" }, "Aggiungi un prodotto…"), h("optgroup", { label: "Adesso in fattoria" }, inS.map((p) => h("option", { value: p.id }, `${p.nome}${p.formato ? " · " + p.formato : ""}`))), merc.length ? h("optgroup", { label: "Al mercato" }, merc.map((p) => h("option", { value: p.id }, p.nome))) : null, off.length ? h("optgroup", { label: "Più avanti (la tengo da parte)" }, off.map((p) => h("option", { value: p.id }, `${p.nome} · torna a ${MESI[nextMonth(p, now) - 1]}`))) : null]; };
  const sel = h("select", { "aria-label": "Aggiungi un prodotto", onchange: (e) => { if (!e.target.value) return; setQty(e.target.value, (req[e.target.value] || 0) + 1, true); e.target.value = ""; } }, opzioni());
  window.scriviOpzioni = () => sel.replaceChildren(...opzioni());
  let prima = Object.keys(req).length;
  window.scriviItems = () => { const list = Object.entries(req);
    if (list.length && !prima && cf.tipo !== "prodotti" && typeof drawSeg === "function") { cf.tipo = "prodotti"; saveCf(); drawSeg(); } prima = list.length;
    items.replaceChildren(...(list.length ? list.map(([k, q]) => { const p = byId[k]; return h("div", { class: "sc-item" }, h("span", { class: "lp" }, pic(p)), h("div", {}, h("strong", {}, p.nome), h("small", {}, `${q} ${un(p, q)}`)),
      h("div", { class: "qty" }, h("button", { type: "button", "aria-label": `Togli una unità di ${p.nome}`, onclick: () => setQty(k, q - 1, true) }, "−"), h("output", {}, q), h("button", { type: "button", "aria-label": `Aggiungi una unità di ${p.nome}`, onclick: () => setQty(k, q + 1, true) }, "+"))); }) : [h("p", { class: "sc-none" }, "Nessun prodotto ancora: sceglili dall’elenco qui sotto o dalla lavagna più su.")])); };
  const prodBox = h("div", { class: "sc-prod" }, items, sel);
  const seg = h("div", { class: "sc-seg", role: "radiogroup", "aria-label": "Cosa vuoi fare" });
  function drawSeg() { seg.replaceChildren(...[["domanda", "Ho una domanda"], ["prodotti", "Vorrei dei prodotti"]].map(([v, l]) => h("button", { type: "button", role: "radio", "aria-checked": cf.tipo === v ? "true" : "false", class: cf.tipo === v ? "on" : "", onclick: () => { cf.tipo = v; saveCf(); drawSeg(); } }, l))); prodBox.hidden = cf.tipo !== "prodotti"; msgLbl.textContent = cf.tipo === "prodotti" ? "Messaggio (facoltativo)" : "La tua domanda *"; }
  const msgLbl = h("span", {}), msg = h("textarea", { rows: 4, maxlength: 1000, placeholder: "Scrivimi pure: disponibilità, prezzi, un regalo, una visita in fattoria…", oninput: (e) => { cf.messaggio = e.target.value; saveCf(); } }, cf.messaggio);
  const hp = h("input", { type: "text", name: "sito", tabindex: "-1", autocomplete: "off", class: "hp", "aria-hidden": "true" });
  const privacy = h("input", { type: "checkbox", id: "sc-privacy" });
  const err = h("p", { class: "sc-err", role: "alert" });
  const send = h("button", { class: "btn btn-ink btn-send", type: "submit" }, "Invia il messaggio");
  const formEl = h("form", { class: "sc-form", novalidate: true, onsubmit: async (e) => { e.preventDefault(); err.textContent = "";
    const fail = (m) => { err.textContent = m; send.disabled = false; send.textContent = "Invia il messaggio"; };
    const conProdotti = cf.tipo === "prodotti" && Object.keys(req).length;
    if (cf.tipo === "prodotti" && !conProdotti) return fail("Scegli almeno un prodotto, oppure passa a «Ho una domanda».");
    if (!conProdotti && cf.messaggio.trim().length < 3) { msg.focus(); return fail("Scrivi la tua domanda."); }
    send.disabled = true; send.textContent = "Controllo l’indirizzo…";
    const ae = await addr.check(); if (ae) return fail(ae);
    if (form.nome.trim().length < 2) return fail("Scrivi il tuo nome.");
    if (!form.telefono.trim() && !form.email.trim()) return fail("Lascia un telefono o un’e-mail per la risposta.");
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return fail("L’e-mail non sembra giusta.");
    if (!privacy.checked) { privacy.focus(); return fail("Per risponderti serve il consenso al trattamento dei dati."); }
    send.textContent = "Invio in corso…";
    try {
      const r = await fetch(`${cfg.supabase.url}/functions/v1/gz-api`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.supabase.key, Authorization: `Bearer ${cfg.supabase.key}` },
        body: JSON.stringify({ action: "request", tipo: conProdotti ? "richiesta" : "domanda", nome: form.nome, telefono: form.telefono, email: form.email, ...addr.payload(), note: cf.messaggio, privacy: true, sito: hp.value,
          items: conProdotti ? Object.entries(req).map(([k, q]) => ({ id: k, nome: byId[k].nome, formato: byId[k].formato, unita: un(byId[k], q), qty: q })) : [] }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error === "TROPPE_RICHIESTE" ? "Hai già mandato diversi messaggi: riprova tra qualche minuto." : "Non sono riuscita a ricevere il messaggio. Riprova, oppure scrivimi per e-mail.");
      const nome = form.nome.split(" ")[0]; if (conProdotti) { req = {}; save(); drawGrid(); } cf.messaggio = ""; saveCf();
      box.replaceChildren(h("div", { class: "sc-sent" }, h("p", { class: "sent-big" }, `Grazie ${nome}, il tuo messaggio è arrivato.`), h("p", {}, conProdotti ? "Mi arriva subito sul telefono: ti rispondo con disponibilità, prezzo e giorno della consegna." : "Mi arriva subito sul telefono: ti rispondo appena posso."), h("button", { class: "btn btn-line", type: "button", onclick: () => location.reload() }, "Scrivi un altro messaggio")));
    } catch (x) { fail(x.message); }
  } },
    h("fieldset", {}, h("legend", {}, "Cosa vuoi fare?"), seg),
    prodBox,
    h("label", { class: "field" }, msgLbl, msg),
    h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Nome e cognome *"), inp(form, "nome", "", "text", "name")), h("label", { class: "field" }, h("span", {}, "Telefono"), inp(form, "telefono", "Per richiamarti o su WhatsApp", "tel", "tel"))),
    h("label", { class: "field" }, h("span", {}, "E-mail"), inp(form, "email", "Per la risposta scritta", "email", "email")),
    h("p", { class: "sc-hint" }, "Lascia almeno un telefono o un’e-mail."),
    addr.el,
    h("div", { class: "gdpr" }, h("p", {}, h("b", {}, "Privacy. "), `Titolare del trattamento è l’Azienda Agricola ${cfg.nome}. Uso nome, recapiti, indirizzo e messaggio solo per risponderti e, se lo chiedi, per la consegna (art. 6.1.b GDPR). Non li cedo a nessuno e non li uso per pubblicità; li conservo il tempo necessario e puoi chiederne in ogni momento la modifica o la cancellazione${cfg.email ? " scrivendo a " + cfg.email : ""}.`),
      h("label", { class: "consenso" }, privacy, h("span", {}, "Ho letto l’", h("a", { href: "/privacy/", target: "_blank" }, "informativa privacy"), " e acconsento al trattamento dei miei dati per ricevere una risposta. *"))),
    hp, err, send, h("p", { class: "fine" }, "Non paghi niente adesso. I campi con * sono obbligatori."));
  drawSeg(); window.scriviItems(); box.replaceChildren(formEl);
  // contatti a fianco
  const cc = $("#scrivi-contatti"); if (cc) cc.replaceChildren(...[
    cfg.email ? h("a", { class: "sc-c", href: "mailto:" + cfg.email }, h("span", { class: "sc-i", "aria-hidden": "true" }, "✉️"), h("span", {}, h("small", {}, "E-mail"), h("b", {}, cfg.email))) : null,
    cfg.whatsapp ? h("a", { class: "sc-c", href: `https://wa.me/${String(cfg.whatsapp).replace(/\D/g, "")}`, target: "_blank", rel: "noopener" }, h("span", { class: "sc-i", "aria-hidden": "true" }, "💬"), h("span", {}, h("small", {}, "WhatsApp"), h("b", {}, cfg.whatsapp))) : null,
    cfg.instagram ? h("a", { class: "sc-c", href: `https://www.instagram.com/${cfg.instagram}/`, target: "_blank", rel: "noopener" }, h("span", { class: "sc-i", "aria-hidden": "true" }, "📷"), h("span", {}, h("small", {}, "Instagram"), h("b", {}, "@" + cfg.instagram))) : null,
    h("div", { class: "sc-c sc-static" }, h("span", { class: "sc-i", "aria-hidden": "true" }, "🚗"), h("span", {}, h("small", {}, "Consegne"), h("b", {}, "Di persona, ovunque"), h("small", {}, "Soprattutto nel Nord Italia; le altre zone le valuto su richiesta, così nessuno resta escluso."))),
  ].filter(Boolean));
})();
// ---------- Mercato (lo accende Alice dall'area admin) ----------
const dataIt = (d) => { if (!d) return ""; const x = new Date(d + "T12:00:00"); return isNaN(x) ? d : x.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }); };
function renderMercato() {
  const m = SITE.mercato || {}, box = $("#mercato"); if (!box) return;
  if (!m.visibile) { box.hidden = true; box.replaceChildren(); window.mercatoDraw = null; return; }
  const items = tutti.filter((p) => p.sezione === "mercato");
  const grid = h("div", { class: "merc-grid" });
  window.mercatoDraw = () => grid.replaceChildren(...items.map((p) => h("article", { class: "merc-card" + (ordinabile(p) ? "" : " off") },
    h("button", { type: "button", class: "merc-pic", onclick: () => openProduct(p), "aria-label": "Apri la scheda di " + p.nome }, p.foto ? h("img", { src: p.foto, alt: "", loading: "lazy", decoding: "async" }) : h("span", { class: "ph" })),
    h("div", { class: "merc-body" }, h("h3", {}, p.nome), p.breve || p.storia ? h("p", {}, p.breve || p.storia) : null,
      !byId[p.id] ? null : !ordinabile(p) ? h("span", { class: "non-disp" }, "Al momento non disponibile") : req[p.id] ? h("div", { class: "card-foot" }, stepper(p), h("span", { class: "in-req" }, `${un(p, req[p.id])} nella richiesta`)) : h("button", { type: "button", class: "add", onclick: () => { setQty(p.id, 1); toast(`${p.nome}: aggiunto alla richiesta`); } }, "Aggiungi alla richiesta")))));
  window.mercatoDraw();
  const dove = m.indirizzo ? h("a", { class: "merc-dove", href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(m.indirizzo), target: "_blank", rel: "noopener" }, "📍 ", m.indirizzo) : null;
  box.replaceChildren(h("div", { class: "wrap" },
    h("div", { class: "merc-head" }, m.logo ? h("img", { class: "merc-logo", src: m.logo, alt: m.nome ? "Logo di " + m.nome : "" }) : h("span", { class: "merc-logo ph", "aria-hidden": "true" }, "🧺"),
      h("div", {}, h("p", { class: "merc-eyebrow" }, "Mi trovi al mercato"), h("h2", { class: "title", id: "mercato-title" }, m.nome || "Al mercato"),
        h("p", { class: "merc-quando" }, [dataIt(m.data), m.orario].filter(Boolean).join(" · ")), dove)),
    m.intro ? h("p", { class: "lead merc-intro" }, m.intro) : null,
    items.length ? grid : null,
    items.some((p) => byId[p.id]) ? h("p", { class: "merc-nota" }, "Quello che vedi qui puoi chiedermelo come gli altri prodotti: te lo metto da parte o te lo porto.") : null));
  box.hidden = false;
}

// ---------- foto «In fattoria» ----------
function renderAlbum() {
  const sec = document.querySelector(".chi-album"), ul = document.querySelector(".album"); if (!ul || !ALBUM) return;
  if (!ALBUM.length) { sec?.setAttribute("hidden", ""); return; } sec?.removeAttribute("hidden");
  ul.replaceChildren(...ALBUM.map((a) => h("li", {}, h("figure", {}, h("img", { src: a.foto, alt: a.alt || a.didascalia || "", loading: "lazy", decoding: "async" }), a.didascalia ? h("figcaption", {}, a.didascalia) : null))));
}

// ---------- Facebook ----------
{ const fb = $("#fb-link"); if (fb) { if (cfg.facebook) { fb.href = cfg.facebook; fb.target = "_blank"; fb.rel = "noopener"; } else { fb.classList.add("presto"); fb.title = "Pagina Facebook in arrivo"; fb.setAttribute("aria-disabled", "true"); } } }

// ---------- pagine a parte: Allevamento e Collaborazioni ----------
const PAGINE = { allevamento: "Allevamento", collaborazioni: "Collaborazioni e interviste" };
const paginaAperta = () => location.hash.slice(1) in PAGINE && !$(location.hash).hidden ? location.hash.slice(1) : null;
function chiudiPagina() { if (location.hash.slice(1) in PAGINE) history.pushState(null, "", location.pathname + location.search); mostraPagine(); }
function mostraPagine() {
  let aperta = false;
  for (const id of Object.keys(PAGINE)) { const page = $("#" + id), on = location.hash === "#" + id && !!(SITE[id] || {}).visibile; if (!page) continue; const era = !page.hidden; page.hidden = !on; if (on) { aperta = true; if (!era) { page.scrollTop = 0; page.querySelector(".allev-back")?.focus({ preventScroll: true }); } } }
  document.body.classList.toggle("allev-on", aperta);
}
addEventListener("hashchange", mostraPagine);
addEventListener("keydown", (e) => { if (e.key === "Escape" && paginaAperta()) chiudiPagina(); });
const testaPagina = () => h("header", { class: "allev-top" }, h("button", { type: "button", class: "allev-back", onclick: chiudiPagina }, "← Torna alla home"), h("a", { class: "btn btn-ink allev-cta", href: "#scrivi" }, "Scrivimi"));
function renderAllevamento() {
  const a = SITE.allevamento || {}, page = $("#allevamento"); if (!page) return;
  document.querySelectorAll(".nav-allev").forEach((x) => (x.hidden = !a.visibile));
  if (!a.visibile) { page.replaceChildren(); return; }
  const items = tutti.filter((p) => p.sezione === "allevamento");
  page.replaceChildren(h("div", { class: "allev-in" }, testaPagina(),
    h("div", { class: "wrap allev-body" }, h("h2", { class: "title", id: "allev-title" }, a.titolo || "Allevamento"), a.intro ? h("p", { class: "lead" }, a.intro) : null,
      items.length ? h("div", { class: "allev-grid" }, items.map((p) => h("article", { class: "allev-card" }, p.foto ? h("img", { src: p.foto, alt: p.nome, loading: "lazy", decoding: "async" }) : null, h("div", {}, h("h3", {}, p.nome), p.breve ? h("p", { class: "allev-breve" }, p.breve) : null, p.storia ? h("p", {}, p.storia) : null)))) : h("p", { class: "lead" }, "Presto qui le foto degli animali."))));
}
function renderCollaborazioni() {
  const a = SITE.collaborazioni || {}, page = $("#collaborazioni"); if (!page) return;
  $("#collab-btn").hidden = !a.visibile; document.body.classList.toggle("con-collab", !!a.visibile);
  if (!a.visibile) { page.replaceChildren(); return; }
  const items = tutti.filter((p) => p.sezione === "collaborazioni");
  const foto = (p) => { const l = [p.foto, ...(p.foto_extra || [])].filter(Boolean); return l.length ? h("div", { class: "co-foto n" + Math.min(l.length, 3) }, l.map((u) => h("img", { src: u, alt: p.nome, loading: "lazy", decoding: "async" }))) : null; };
  page.replaceChildren(h("div", { class: "allev-in" }, testaPagina(),
    h("div", { class: "wrap allev-body" }, h("h2", { class: "title", id: "collab-title" }, a.titolo || "Collaborazioni e interviste"), a.intro ? h("p", { class: "lead" }, a.intro) : null,
      items.length ? h("div", { class: "co-list" }, items.map((p) => h("article", { class: "co-card" }, foto(p), h("div", { class: "co-txt" }, p.breve ? h("p", { class: "co-sub" }, p.breve) : null, h("h3", {}, p.nome), p.storia ? h("p", { class: "co-desc" }, p.storia) : null,
        p.link ? h("a", { class: "co-link", href: p.link, target: "_blank", rel: "noopener" }, "Leggi l’articolo ↗") : null)))) : h("p", { class: "lead" }, "Presto qui le collaborazioni e le interviste."))));
}
function renderSezioni() { renderMercato(); renderAlbum(); renderAllevamento(); renderCollaborazioni(); mostraPagine(); renderMenu(); }

// ---------- menu del telefono (tre lineette) ----------
function renderMenu() {
  const nav = $("#mnav"); if (!nav) return;
  const voci = [["#stagione", "Prodotti", "🧀"], SITE.mercato?.visibile ? ["#mercato", "Al mercato", "🧺"] : null, ["#consegna", "Consegne", "🚗"], ["#chi", "Chi sono", "👩‍🌾"], ["#scrivi", "Scrivimi", "✉️"], SITE.allevamento?.visibile ? ["#allevamento", "Allevamento", "🐐"] : null, SITE.collaborazioni?.visibile ? ["#collaborazioni", "Collaborazioni", "🤝"] : null].filter(Boolean);
  nav.replaceChildren(...voci.map(([href, l, ic]) => h("a", { href, onclick: () => menu(false) }, h("span", { "aria-hidden": "true" }, ic), l)));
}
function menu(on) { const b = $("#menu-btn"), nav = $("#mnav"); if (!b) return; on = on ?? b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", on ? "true" : "false"); nav.hidden = !on; document.body.classList.toggle("menu-on", on); }
$("#menu-btn")?.addEventListener("click", () => menu());
addEventListener("keydown", (e) => { if (e.key === "Escape") menu(false); });
document.addEventListener("click", (e) => { if (document.body.classList.contains("menu-on") && !e.target.closest("#mnav, #menu-btn")) menu(false); });
renderSezioni();

// ---------- aggiornamenti in diretta: quando Alice pubblica, la pagina si aggiorna da sola ----------
let tAgg = null, ultimoAgg = 0;
async function aggiorna() {
  try {
    const [p, s, a] = await leggiDati(); ultimoAgg = Date.now();
    const prima = JSON.stringify([tutti, SITE, ALBUM]); applica(p, s, a); if (JSON.stringify([tutti, SITE, ALBUM]) === prima) return;
    let tolti = 0; Object.keys(req).forEach((k) => { if (!ordinabile(byId[k])) { delete req[k]; tolti++; } }); save();
    drawGrid(); renderSezioni(); if (window.scriviOpzioni) window.scriviOpzioni();
    if (tolti) toast(tolti === 1 ? "Un prodotto della tua richiesta non è più disponibile" : `${tolti} prodotti della richiesta non sono più disponibili`);
  } catch (e) {}
}
const prossimo = (ms = 500) => { clearTimeout(tAgg); tAgg = setTimeout(aggiorna, ms); };
function inDiretta() {
  const s = document.createElement("script"); s.src = "/admin/vendor/supabase-2.45.4.js"; s.async = true;
  s.onload = () => { try { const sb = window.supabase.createClient(cfg.supabase.url, cfg.supabase.key, { auth: { persistSession: false, autoRefreshToken: false } });
    sb.channel("gz-sito").on("postgres_changes", { event: "*", schema: "public", table: "gz_products" }, () => prossimo()).on("postgres_changes", { event: "*", schema: "public", table: "gz_site" }, () => prossimo()).on("postgres_changes", { event: "*", schema: "public", table: "gz_album" }, () => prossimo()).subscribe(); } catch (e) {} };
  document.head.append(s);
}
if (SITE && Object.keys(SITE).length) { (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(inDiretta); }
// riserva: ricontrollo quando si torna sulla pagina e ogni minuto (per i prodotti nascosti, che non arrivano in diretta)
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultimoAgg > 15000) prossimo(0); });
setInterval(() => { if (!document.hidden) prossimo(0); }, 60000);

$("#req-btn").addEventListener("click", openDrawer);
$("#bar").addEventListener("click", () => { if (count()) openDrawer(); else { const t = $("#stagione"); scrollTo({ top: t.getBoundingClientRect().top + scrollY - 70, behavior: "smooth" }); } });
$("#veil").addEventListener("click", () => { closeSheet(); closeDrawer(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSheet(); closeDrawer(); } });

// zone di consegna nella tabella
$("#zone tbody").replaceChildren(...cfg.zone.map((z) => h("tr", {}, h("td", {}, z.nome), h("td", {}, z.distanza), h("td", {}, z.giorno))));
// la macchinina parte quando si vede la mappa
{ const anim = $("#giro-anim"), car = $("#map-car"); if (anim && car) { car.style.opacity = 0; new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); car.style.opacity = 1; try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) anim.setAttribute("dur", "0.01s"); anim.beginElement(); } catch (x) {} }, { threshold: 0.3 }).observe($(".mappa")); } }
// intestazione piena quando si esce dal racconto
const top = $("#top"), story = $(".hero"); const onScroll = () => { top.classList.toggle("is-solid", scrollY > story.offsetHeight - 90); const sc = $("#scrivi")?.getBoundingClientRect(), inScrivi = sc && sc.top < innerHeight * .8 && sc.bottom > 120;
  $("#bar").classList.toggle("is-on", scrollY > story.offsetHeight * .6 && !inScrivi && innerHeight + scrollY < document.documentElement.scrollHeight - 220); $("#bar").classList.toggle("is-hid", !!inScrivi); }; addEventListener("scroll", onScroll, { passive: true }); onScroll();
if (cfg.email || cfg.whatsapp) $("#foot-contacts").replaceChildren(...[cfg.whatsapp && "WhatsApp " + cfg.whatsapp, cfg.whatsapp && cfg.email && " · ", cfg.email && h("a", { href: "mailto:" + cfg.email }, cfg.email)].filter(Boolean));

// conteggio visite anonimo per l'andamento del sito (niente cookie, niente dati personali)
try { if (cfg.supabase && !/bot|crawl|spider|headless/i.test(navigator.userAgent)) { let sid = sessionStorage.getItem("gz-sid"); if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("gz-sid", sid); }
  let ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; if (ref === location.hostname.replace(/^www\./, "")) ref = ""; } catch (e) {}
  const device = /iPad|Tablet/i.test(navigator.userAgent) ? "tablet" : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "telefono" : "computer";
  fetch(`${cfg.supabase.url}/rest/v1/rpc/gz_track`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: cfg.supabase.key, Authorization: `Bearer ${cfg.supabase.key}` }, body: JSON.stringify({ p_path: location.pathname, p_ref: ref, p_sid: sid, p_device: device }) }).catch(() => {}); } } catch (e) {}
