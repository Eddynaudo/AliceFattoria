// La Graziosa — prodotti di stagione, richiesta e invio via WhatsApp o e-mail (niente pagamenti online)

const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "style") Object.assign(el.style, v); else if (k in el && typeof v !== "string") el[k] = v; else el.setAttribute(k, v === true ? "" : v); } kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c))); }); return el; }
let toastT; const toast = (m) => { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); };

const UNO = { forme: "forma", confezioni: "confezione", pezzi: "pezzo", cestini: "cestino", cassettine: "cassettina", cassette: "cassetta", vasetti: "vasetto", kg: "kg" };
const un = (p, q) => (q === 1 ? UNO[p.unita] || p.unita : p.unita);
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const [products, cfg] = await Promise.all([fetch("/data/products.json").then((r) => r.json()), fetch("/data/config.json").then((r) => r.json())]);
const byId = Object.fromEntries(products.map((p) => [p.id, p]));
const KEY = "graziosa-richiesta";
let req = {}; try { req = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
Object.keys(req).forEach((k) => { if (!byId[k]) delete req[k]; });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(req)); } catch (e) {} drawCount(); };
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
  const card = (p) => h("article", { class: "card" },
    h("button", { type: "button", class: "card-pic", onclick: () => openProduct(p), "aria-label": `Apri la scheda di ${p.nome}` }, pic(p)),
    h("div", { class: "card-body" }, h("h4", {}, p.nome), h("p", { class: "fmt" }, p.formato), h("p", { class: "short" }, p.breve), h("p", { class: "quando" }, quando(p.mesi)),
      h("div", { class: "card-foot" }, req[p.id] ? [stepper(p), h("span", { class: "in-req" }, `${un(p, req[p.id])} nella richiesta`)] : h("button", { type: "button", class: "add", onclick: () => { setQty(p.id, 1); toast(`${p.nome}: aggiunto alla richiesta`); } }, "Aggiungi alla richiesta"))));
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
      h("div", { class: "buy" }, h("div", { class: "qty" }, h("button", { type: "button", "aria-label": "Uno in meno", onclick: () => { q = Math.max(1, q - 1); qEl.textContent = q; } }, "−"), qEl, h("button", { type: "button", "aria-label": "Uno in più", onclick: () => { q = Math.min(20, q + 1); qEl.textContent = q; } }, "+")),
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

// ---------- indirizzo di consegna: via con suggerimenti, poi il numero civico a parte ----------
let GEO = null, STREET = null, tCiv = null;
const fullAddr = () => [[form.via, form.civico].map((x) => x.trim()).filter(Boolean).join(" "), [form.cap, form.citta].map((x) => x.trim()).filter(Boolean).join(" ")].filter(Boolean).join(", ");
const indirizzoCompleto = () => fullAddr() + (form.campanello.trim() ? ` (${form.campanello.trim()})` : "");
const cityOf = (p) => p.city || p.town || p.village || p.municipality || (["city", "town", "village"].includes(p.type) ? p.name : "") || "";
const streetOf = (p) => p.street || (["street", "road"].includes(p.type) || p.osm_key === "highway" ? p.name : "") || "";
async function photon(q, n = 8) {
  const c = cfg.centro ? `&lat=${cfg.centro.lat}&lon=${cfg.centro.lon}` : "";
  const r = await fetch(`https://photon.komoot.io/api/?lang=it&limit=${n}${c}&q=${encodeURIComponent(q)}`); if (!r.ok) throw new Error("mappa");
  const d = await r.json(); return (d.features || []).filter((f) => f.properties?.countrycode === "IT").map((f) => ({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], p: f.properties }));
}
function addrStatus(kind, msg) { const el = document.getElementById("addr-ok"); if (el) { el.className = "addr-ok " + (kind || ""); el.textContent = msg || ""; } }
function addrMap(g) { const m = document.getElementById("addr-map"); if (!m) return; if (!g) { m.hidden = true; m.replaceChildren(); return; }
  const d = 0.004, bb = [g.lon - d, g.lat - d * 0.7, g.lon + d, g.lat + d * 0.7].join(",");
  m.replaceChildren(h("iframe", { title: "Dove consegno", loading: "lazy", src: `https://www.openstreetmap.org/export/embed.html?bbox=${bb}&layer=mapnik&marker=${g.lat},${g.lon}` })); m.hidden = false; }
function needCiv(on) { document.getElementById("step-civ")?.classList.toggle("need", on); }
async function locate() {
  clearTimeout(tCiv); GEO = null; const via = form.via.trim(), civ = form.civico.trim(), city = form.citta.trim();
  if (!via || !city) { addrStatus("", ""); addrMap(STREET); return null; }
  if (!civ) { needCiv(true); addrStatus("bad", "Ora scrivi il numero civico ↑"); addrMap(STREET); return null; }
  needCiv(false); addrStatus("", "Cerco l’indirizzo sulla mappa…");
  const n = (x) => String(x || "").toLowerCase().replace(/\s/g, ""); let g = null;
  try { const r = await photon(`${via} ${civ}, ${form.cap.trim()} ${city}`, 6); const hit = r.find((x) => x.p.housenumber && n(x.p.housenumber) === n(civ) && n(cityOf(x.p)) === n(city)) || r.find((x) => x.p.housenumber && n(x.p.housenumber) === n(civ) && n(streetOf(x.p)) === n(via)); if (hit) g = { lat: hit.lat, lon: hit.lon, precise: true }; } catch (e) {}
  if (!g && STREET) g = { ...STREET, precise: false };
  if (!g) { try { const r = await photon(`${via}, ${city}`, 1); if (r[0]) g = { lat: r[0].lat, lon: r[0].lon, precise: false }; } catch (e) {} }
  if (!g) { addrStatus("bad", "Non trovo la via sulla mappa: controlla via e paese."); addrMap(null); return null; }
  GEO = { ...g, label: fullAddr() }; addrMap(GEO);
  addrStatus("good", g.precise ? `✓ Trovato: ${GEO.label}` : `✓ Via trovata (${GEO.label}): consegno al civico che hai scritto.`); return GEO;
}
function addrBlock() {
  const list = h("ul", { class: "addr-list", role: "listbox", hidden: true }); let t = null, items = [], sel = -1;
  const draw = () => { list.replaceChildren(...items.map((g, i) => h("li", {}, h("button", { type: "button", class: i === sel ? "on" : "", onpointerdown: (e) => { e.preventDefault(); pick(g); } }, g.street, h("small", {}, [g.cap, g.city, g.prov && g.prov !== g.city ? "prov. " + g.prov : ""].filter(Boolean).join(" · ")))))); list.hidden = !items.length; };
  const field = (k, label, attrs = {}) => h("label", { class: "field" + (attrs.cls ? " " + attrs.cls : "") }, h("span", {}, label), h("input", { id: "a-" + k, value: form[k], autocomplete: attrs.ac || "off", inputmode: attrs.im || null, maxlength: attrs.max || 120, placeholder: attrs.ph || "", oninput: (e) => { form[k] = e.target.value; saveForm(); attrs.on && attrs.on(e); } }));
  const via = field("via", "Via o piazza *", { ph: "Inizia a scrivere, poi scegli", ac: "off", on: (e) => { STREET = null; GEO = null; addrStatus("", ""); addrMap(null); clearTimeout(t); const q = e.target.value.trim(); if (q.length < 3) { items = []; return draw(); }
    t = setTimeout(async () => { try { const r = await photon(q, 10), seen = new Set(); items = r.map((x) => ({ street: streetOf(x.p), city: cityOf(x.p), cap: x.p.postcode || "", prov: (x.p.county || "").replace(/^Provincia di /i, ""), lat: x.lat, lon: x.lon })).filter((x) => x.street && x.city).filter((x) => { const k = (x.street + "|" + x.city).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6); sel = -1; draw(); } catch (x) { items = []; draw(); } }, 300); } });
  const viaIn = via.querySelector("input");
  viaIn.addEventListener("keydown", (e) => { if (!items.length) return; if (e.key === "ArrowDown") { sel = (sel + 1) % items.length; draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { sel = (sel - 1 + items.length) % items.length; draw(); e.preventDefault(); } else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); pick(items[sel]); } else if (e.key === "Escape") { items = []; draw(); } });
  viaIn.addEventListener("blur", () => setTimeout(() => { items = []; draw(); }, 180));
  const cap = field("cap", "CAP", { im: "numeric", max: 5, ac: "postal-code", on: () => { GEO = null; } });
  const citta = field("citta", "Paese o città *", { ac: "address-level2", on: () => { GEO = null; } });
  [cap, citta].forEach((f) => f.querySelector("input").addEventListener("change", locate));
  const civ = field("civico", "Numero civico *", { cls: "civ", max: 12, ph: "Es. 12/A", on: () => { GEO = null; clearTimeout(tCiv); tCiv = setTimeout(locate, 600); } });
  const camp = field("campanello", "Scala, interno, citofono (facoltativo)", { max: 120 });
  function pick(g) { form.via = g.street; form.citta = g.city; form.cap = g.cap; saveForm(); viaIn.value = g.street; citta.querySelector("input").value = g.city; cap.querySelector("input").value = g.cap;
    STREET = { lat: g.lat, lon: g.lon }; items = []; draw(); addrMap(STREET); document.getElementById("step-civ").classList.add("on");
    if (form.civico.trim()) locate(); else { needCiv(true); addrStatus("bad", "Ora scrivi il numero civico ↑"); setTimeout(() => { const c = document.getElementById("a-civico"); c.focus(); c.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80); } }
  const box = h("fieldset", { class: "addr-box" }, h("legend", {}, "Indirizzo di consegna *"),
    h("div", { class: "addr-step" }, h("b", { class: "addr-n" }, "1"), h("div", {}, h("p", { class: "addr-lbl" }, "Scrivi la via e scegli il suggerimento"), h("div", { class: "addr-ac" }, via, list), h("div", { class: "two addr-cc" }, cap, citta))),
    h("div", { class: "addr-step" + (form.via ? " on" : ""), id: "step-civ" }, h("b", { class: "addr-n" }, "2"), h("div", {}, h("p", { class: "addr-lbl" }, "Scrivi il numero civico"), civ, camp)),
    h("p", { class: "addr-ok", id: "addr-ok", "aria-live": "polite" }), h("div", { class: "addr-map", id: "addr-map", hidden: true }));
  setTimeout(() => { if (GEO && GEO.label === fullAddr()) { addrMap(GEO); addrStatus("good", `✓ Trovato: ${GEO.label}`); } else if (form.via && form.civico && form.citta) locate(); else if (STREET) addrMap(STREET); }, 0);
  return box;
}
function closeDrawer() { $("#drawer").hidden = true; $("#veil").hidden = true; document.body.classList.remove("lock"); }
function openDrawer() { drawDrawer(); $("#drawer").hidden = false; $("#veil").hidden = false; document.body.classList.add("lock"); $(".x", $("#drawer")).focus(); }
function reqText() {
  const z = cfg.zone.find((x) => x.id === form.zona);
  return [`Ciao! Vorrei fare una richiesta a ${cfg.nome}:`, ...Object.entries(req).map(([k, q]) => `• ${q} ${un(byId[k], q)} di ${byId[k].nome} (${byId[k].formato})`), "",
    z ? `Zona: ${z.nome} (${z.distanza}), giro: ${z.giorno}` : null, `Indirizzo: ${indirizzoCompleto()}`, form.quando ? `Quando mi trovi: ${form.quando}` : null, "",
    `Nome: ${form.nome}`, form.telefono ? `Telefono: ${form.telefono}` : null, form.note ? `Note: ${form.note}` : null].filter((x) => x !== null).join("\n");
}
function drawDrawer() {
  const d = $("#drawer"), items = Object.entries(req);
  const head = h("header", {}, h("h2", {}, "La tua richiesta"), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: closeDrawer }, "×"));
  if (!items.length) return d.replaceChildren(head, h("div", { class: "empty" }, h("p", {}, "Non hai ancora scelto niente."), h("p", { class: "hand" }, "Guarda cosa c’è in questo mese e aggiungi quello che ti interessa."), h("button", { class: "btn btn-ink", type: "button", onclick: () => { closeDrawer(); location.hash = "#stagione"; } }, "Vedi i prodotti di stagione")));
  const inp = (k, ph, tag = "input", type = "text", ac) => h(tag, { value: form[k], placeholder: ph, type: tag === "input" ? type : null, autocomplete: ac || null, rows: tag === "textarea" ? 2 : null, oninput: (e) => { form[k] = e.target.value; saveForm(); } }, tag === "textarea" ? form[k] : null);
  const focus = (id) => { const el = document.getElementById(id); if (el) { el.focus(); el.scrollIntoView({ behavior: "smooth", block: "center" }); } };
  const check = async () => { if (!form.zona) return "Scegli la tua zona di consegna";
    if (form.via.trim().length < 3) { focus("a-via"); return "Scrivi la via di consegna e scegli il suggerimento"; }
    if (!form.civico.trim()) { needCiv(true); focus("a-civico"); return "Scrivi il numero civico"; }
    if (form.citta.trim().length < 2) { focus("a-citta"); return "Scrivi il paese o la città"; }
    if (!GEO || GEO.label !== fullAddr()) await locate();
    if (!GEO) { focus("a-via"); return "Non trovo l’indirizzo sulla mappa: controlla via, civico e paese"; }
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
        body: JSON.stringify({ action: "request", nome: form.nome, telefono: form.telefono, email: form.email, zona_id: form.zona, zona_nome: z ? `${z.nome} (${z.distanza})` : "", indirizzo: indirizzoCompleto(), lat: GEO.lat, lon: GEO.lon, indirizzo_norm: (GEO.precise ? "civico trovato: " : "posizione della via: ") + GEO.label, quando: form.quando, note: form.note, privacy: form.privacy, sito: hp.value,
          items: Object.entries(req).map(([k, q]) => ({ id: k, nome: byId[k].nome, formato: byId[k].formato, unita: un(byId[k], q), qty: q })) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error === "TROPPE_RICHIESTE" ? "Hai già mandato diverse richieste: riprova tra qualche minuto." : "Non sono riuscita a ricevere la richiesta. Riprova, oppure scrivimi.");
      const nome = form.nome.split(" ")[0]; req = {}; save(); drawGrid(); $("#toast").hidden = true;
      d.replaceChildren(head, h("div", { class: "empty sent" }, h("p", { class: "sent-big" }, `Grazie ${nome}, la tua richiesta è arrivata.`), h("p", {}, "Mi arriva subito sul telefono. Ti rispondo con disponibilità, prezzo e giorno in cui passo" + (z ? `: nella tua zona di solito ${z.giorno}.` : ".")), h("button", { class: "btn btn-ink", type: "button", onclick: closeDrawer }, "Torna al sito")));
    } catch (x) { toast(x.message); btn.disabled = false; btn.textContent = "Invia la richiesta"; }
  };
  const hp = h("input", { type: "text", name: "sito", tabindex: "-1", autocomplete: "off", class: "hp", "aria-hidden": "true" });
  d.replaceChildren(head,
    h("div", { class: "drawer-body" },
      h("ul", { class: "lines" }, items.map(([k, q]) => { const p = byId[k]; const off = !p.mesi.includes(now);
        return h("li", {}, h("span", { class: "lp" }, pic(p)), h("div", {}, h("strong", {}, p.nome), h("small", {}, off ? `${p.formato} · torna a ${MESI[nextMonth(p, now) - 1]}, la tengo da parte` : p.formato),
          h("div", { class: "row" }, h("div", { class: "qty" }, h("button", { type: "button", "aria-label": `Togli una unità di ${p.nome}`, onclick: () => { setQty(k, q - 1, true); drawDrawer(); } }, "−"), h("output", {}, q), h("button", { type: "button", "aria-label": `Aggiungi una unità di ${p.nome}`, onclick: () => { setQty(k, q + 1, true); drawDrawer(); } }, "+")), h("small", {}, un(p, q))))); })),
      h("fieldset", {}, h("legend", {}, "La tua zona"),
        cfg.zone.map((z) => h("label", { class: "opt" }, h("input", { type: "radio", name: "zona", checked: form.zona === z.id, onchange: () => { form.zona = z.id; saveForm(); } }), h("span", {}, h("b", {}, z.nome), h("small", {}, z.distanza), h("i", {}, `passo ${z.giorno}`))))),
      addrBlock(),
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
$("#req-btn").addEventListener("click", openDrawer);
$("#bar").addEventListener("click", () => { if (count()) openDrawer(); else { const t = $("#stagione"); scrollTo({ top: t.getBoundingClientRect().top + scrollY - 70, behavior: "smooth" }); } });
$("#veil").addEventListener("click", () => { closeSheet(); closeDrawer(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSheet(); closeDrawer(); } });

// zone di consegna nella tabella
$("#zone tbody").replaceChildren(...cfg.zone.map((z) => h("tr", {}, h("td", {}, z.nome), h("td", {}, z.distanza), h("td", {}, z.giorno))));
// la macchinina parte quando si vede la mappa
{ const anim = $("#giro-anim"), car = $("#map-car"); if (anim && car) { car.style.opacity = 0; new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); car.style.opacity = 1; try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) anim.setAttribute("dur", "0.01s"); anim.beginElement(); } catch (x) {} }, { threshold: 0.3 }).observe($(".mappa")); } }
// intestazione piena quando si esce dal racconto
const top = $("#top"), story = $(".hero"); const onScroll = () => { top.classList.toggle("is-solid", scrollY > story.offsetHeight - 90); $("#bar").classList.toggle("is-on", scrollY > story.offsetHeight * .6 && innerHeight + scrollY < document.documentElement.scrollHeight - 220); }; addEventListener("scroll", onScroll, { passive: true }); onScroll();
if (cfg.email || cfg.whatsapp) $("#foot-contacts").replaceChildren(...[cfg.whatsapp && "WhatsApp " + cfg.whatsapp, cfg.whatsapp && cfg.email && " · ", cfg.email && h("a", { href: "mailto:" + cfg.email }, cfg.email)].filter(Boolean));

// conteggio visite anonimo per l'andamento del sito (niente cookie, niente dati personali)
try { if (cfg.supabase && !/bot|crawl|spider|headless/i.test(navigator.userAgent)) { let sid = sessionStorage.getItem("gz-sid"); if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("gz-sid", sid); }
  let ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; if (ref === location.hostname.replace(/^www\./, "")) ref = ""; } catch (e) {}
  const device = /iPad|Tablet/i.test(navigator.userAgent) ? "tablet" : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "telefono" : "computer";
  fetch(`${cfg.supabase.url}/rest/v1/rpc/gz_track`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: cfg.supabase.key, Authorization: `Bearer ${cfg.supabase.key}` }, body: JSON.stringify({ p_path: location.pathname, p_ref: ref, p_sid: sid, p_device: device }) }).catch(() => {}); } } catch (e) {}
