// La Graziosa · Gestione — andamento del sito, richieste con popup, ordini con distanza, clienti, agenda con 4 promemoria, notifiche push
const { url: SB_URL, key: SB_KEY } = window.GZ_CONFIG;
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: "gz-admin", autoRefreshToken: true } });
const DOMAIN = "lagraziosa.app", BUCKET = "graziosa-attivita";
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k === "style" && typeof v === "object") Object.entries(v).forEach(([sk, sv]) => sk.startsWith("--") ? el.style.setProperty(sk, sv) : (el.style[sk] = sv)); else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k in el && typeof v !== "string") el[k] = v; else el.setAttribute(k, v === true ? "" : v); } kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c))); }); return el; }
const svgUse = (id, cls) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); if (cls) s.setAttribute("class", cls); s.setAttribute("aria-hidden", "true"); const u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#" + id); s.append(u); return s; };
const icon = (d) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = d; return s; };
const IC = { sito: '<path d="M3 10l9-6 9 6v10H3z"/><path d="M9 20v-6h6v6"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', back: '<path d="M10 6l-6 6 6 6M4 12h16"/>', truck: '<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>', people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3 3 0 0 1 0 5.6M18 14.8c2 .7 3.2 2.4 3.2 5.2"/>', box: '<path d="M4 9h16l-1.4 9.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8zM8 9c0-3 1.6-5 4-5s4 2 4 5"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.2 14H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c.3.6 1 1 1.6 1H21a2 2 0 1 1 0 4h-.1c-.7 0-1.3.4-1.5 1z"/>' };
let toastT; const toast = (m) => { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2800); };
const api = async (action, extra = {}) => { const { data, error } = await sb.functions.invoke("gz-api", { body: { action, ...extra } }); if (error) { let d = {}; try { d = await error.context.json(); } catch (e) {} throw Object.assign(new Error(d.error || error.message), { code: d.error }); } return data; };
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const GG = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const ago = (iso) => { const s = (Date.now() - new Date(iso)) / 1000; if (s < 60) return "adesso"; if (s < 3600) return `${Math.floor(s / 60)} min fa`; if (s < 86400) return `${Math.floor(s / 3600)} h fa`; const d = new Date(iso); return `${d.getDate()} ${MESI[d.getMonth()].slice(0, 3)}`; };
const dataLunga = (d) => d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
const STATI = { nuova: "Ricevuta", vista: "Ricevuta", risposta: "Risposto", richiamare: "Da richiamare", completata: "Completata", annullata: "Annullata" };
const OSTATI = { da_preparare: "Da preparare", pronto: "Pronto", in_consegna: "In consegna", consegnato: "Consegnato", annullato: "Annullato" };
const REM_OPTS = [[null, "Nessuno"], [0, "All'ora dell'attività"], [5, "5 minuti prima"], [15, "15 minuti prima"], [30, "30 minuti prima"], [60, "1 ora prima"], [120, "2 ore prima"], [180, "3 ore prima"], [1440, "1 giorno prima"], [2880, "2 giorni prima"], [10080, "1 settimana prima"]];

let me = null, view = "andamento", newCount = 0, chan = null, unlocked = false, hiddenAt = 0;

// ---------------- accesso ----------------
function renderLogin(mode = "login", msg = "") {
  const err = h("p", { class: "err", role: "alert" }, msg);
  const user = h("input", { id: "u", autocomplete: "username", required: true, autocapitalize: "off", spellcheck: "false" });
  const pass = h("input", { id: "p", type: "password", autocomplete: mode === "login" ? "current-password" : "new-password", required: true, minLength: 8 });
  const pass2 = mode === "first" ? h("input", { id: "p2", type: "password", autocomplete: "new-password", required: true, minLength: 8 }) : null;
  const go = h("button", { class: "btn pri", type: "submit" }, mode === "login" ? "Entra" : "Attiva l’account");
  const form = h("form", { class: "login-card", onsubmit: async (e) => {
    e.preventDefault(); err.textContent = ""; go.disabled = true;
    const u = user.value.trim();
    try {
      if (mode === "first") {
        if (pass.value !== pass2.value) throw new Error("Le due password non coincidono.");
        await api("claim", { username: u, password: pass.value });
      }
      const { error } = await sb.auth.signInWithPassword({ email: `${u.toLowerCase()}@${DOMAIN}`, password: pass.value });
      if (error) throw new Error(mode === "login" ? "Nome utente o password non corretti." : error.message);
      unlocked = true; await start();
    } catch (x) {
      err.textContent = ({ UTENTE_SCONOSCIUTO: "Questo nome utente non esiste.", GIA_ATTIVO: "L’account è già attivo: usa «Entra».", PASSWORD_CORTA: "La password deve avere almeno 8 caratteri." })[x.code] || x.message; go.disabled = false;
    } } },
    svgUse("logo"), h("h1", {}, "Gestione"), h("p", { class: "sub" }, mode === "login" ? "Richieste, andamento del sito e agenda" : "Primo accesso o password azzerata: scegli la tua password"),
    h("label", { class: "field" }, h("span", {}, "Nome utente"), user),
    h("label", { class: "field" }, h("span", {}, mode === "login" ? "Password" : "Nuova password (almeno 8 caratteri)"), pass),
    pass2 && h("label", { class: "field" }, h("span", {}, "Ripeti la password"), pass2),
    err, go,
    h("button", { type: "button", class: "login-switch", onclick: () => renderLogin(mode === "login" ? "first" : "login") }, mode === "login" ? "Primo accesso o password azzerata? Imposta la password" : "Ho già la password"));
  $("#app").replaceChildren(h("div", { class: "login" }, form)); user.focus();
}

// ---------------- blocco con Face ID o impronta (protezione di questo dispositivo, non sostituisce la password) ----------------
const LOCK_KEY = "gz-lock";
const lockGet = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || "null"); } catch (e) { return null; } };
const lockOn = () => { const l = lockGet(); return !!(l && me && l.user === me.user_id); };
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function lockAvailable() { try { return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); } catch (e) { return false; } }
async function lockEnable() {
  const cred = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: "La Graziosa · Gestione" }, user: { id: new TextEncoder().encode(me.user_id), name: me.username, displayName: me.display_name },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000, attestation: "none" } });
  localStorage.setItem(LOCK_KEY, JSON.stringify({ id: b64u(cred.rawId), user: me.user_id }));
}
async function lockCheck() { const l = lockGet(); await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: "public-key", id: b64(l.id) }], userVerification: "required", timeout: 60000 } }); }
function renderLock() {
  closeLayer();
  const err = h("p", { class: "err", role: "alert" });
  const go = h("button", { class: "btn pri", type: "button", onclick: async () => { err.textContent = ""; go.disabled = true; try { await lockCheck(); unlocked = true; await start(); } catch (e) { err.textContent = "Non riconosciuto. Riprova, oppure entra con la password."; go.disabled = false; } } }, "Sblocca con Face ID o impronta");
  $("#app").replaceChildren(h("div", { class: "login" }, h("div", { class: "login-card" }, svgUse("logo"), h("h1", {}, "App bloccata"), h("p", { class: "sub" }, `Ciao ${me.display_name}, sblocca per continuare`), err, go,
    h("button", { type: "button", class: "login-switch", onclick: async () => { await sb.auth.signOut(); me = null; renderLogin(); } }, "Entra con la password"))));
  go.focus();
}

// ---------------- struttura ----------------
const TABS = () => [["andamento", "Andamento", IC.chart], ["richieste", "Richieste", IC.box], ["ordini", "Ordini", IC.truck], ["clienti", "Clienti", IC.people], ["agenda", "Agenda", IC.cal], ["sito", "Il sito", IC.sito], ["impostazioni", me.role === "tecnico" ? "Sistema" : "Impostazioni", IC.gear]];
function shell() {
  const side = h("nav", { class: "side", "aria-label": "Sezioni" }, h("div", { class: "brand" }, svgUse("logo"), "La Graziosa"),
    TABS().map(([id, label, ic]) => h("a", { class: "nav" + (view === id ? " on" : ""), href: "#" + id, "aria-current": view === id ? "page" : null }, icon(ic), label === "Impostazioni" ? h("span", {}, h("span", { class: "l-long" }, label), h("span", { class: "l-short" }, "Opzioni")) : h("span", {}, label), id === "richieste" && newCount ? h("b", {}, newCount) : null)),
    h("a", { class: "nav torna", href: "../" }, icon(IC.back), h("span", {}, "Torna al sito")));
  const main = h("main", { class: "main" }, h("div", { class: "top" }, svgUse("logo", "lg"), h("h1", { id: "vt" }, ""), h("div", { class: "who" }, h("b", {}, me.display_name), h("span", { class: "role" }, me.role === "tecnico" ? "Tecnico" : "Admin"))), h("div", { id: "view", class: "view" }));
  $("#app").replaceChildren(h("div", { class: "shell" }, side, main));
}
function setTitle(t) { $("#vt").textContent = t; document.title = `${t} · La Graziosa`; }
async function route() {
  if (!me) return;
  const [v, id] = (location.hash.slice(1) || "andamento").split("/");
  view = TABS().some((t) => t[0] === v) ? v : "andamento";
  shell(); const box = $("#view");
  try {
    if (view === "andamento") await viewStats(box);
    if (view === "richieste") await viewRequests(box, id);
    if (view === "ordini") await viewOrders(box, id);
    if (view === "clienti") await viewCustomers(box, id);
    if (view === "agenda") await viewAgenda(box, id);
    if (view === "impostazioni") await viewSettings(box);
    if (view === "sito") { const [, sub, pid] = location.hash.slice(1).split("/"); await viewSito(box, ["home", "mercato", "allevamento", "collaborazioni"].includes(sub) ? sub : "home", pid); }
  } catch (e) { console.error(e); box.replaceChildren(h("div", { class: "card" }, h("p", { class: "err" }, "Non riesco a caricare i dati. Controlla la connessione e riprova."), h("button", { class: "btn", onclick: route }, "Riprova"))); }
}
async function refreshBadge() { const { count } = await sb.from("gz_requests").select("id", { count: "exact", head: true }).eq("stato", "nuova"); newCount = count || 0; const a = document.querySelector('a.nav[href="#richieste"]'); if (a) { a.querySelector("b")?.remove(); if (newCount) a.append(h("b", {}, newCount)); } if (navigator.setAppBadge) navigator.setAppBadge(newCount).catch(() => {}); }

// ---------------- andamento ----------------
const countUp = (el, n) => { const t0 = performance.now(), d = 700; const f = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(n * (1 - (1 - k) ** 3)).toLocaleString("it-IT"); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
async function viewStats(box) {
  setTitle("Andamento del sito");
  const { data: d, error } = await sb.rpc("gz_dashboard", { p_days: 30 }); if (error) throw error;
  const g = d.giorni || [], last7 = g.slice(-7), oggi = g.at(-1) || { visite: 0, persone: 0, richieste: 0 };
  const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
  const persone30 = sum(g, "persone"), rich30 = sum(g, "richieste"), conv = persone30 ? Math.round((rich30 / persone30) * 1000) / 10 : 0;
  const k = (label, n, small, hot) => { const s = h("strong", {}, "0"); setTimeout(() => countUp(s, n), 60); return h("div", { class: "kpi" + (hot ? " hot" : "") }, h("span", {}, label), s, h("small", {}, small)); };
  const max = Math.max(1, ...g.map((x) => x.visite));
  const chart = h("div", { class: "chart", style: { "--n": g.length } }, g.map((x, i) => { const dd = new Date(x.d + "T12:00:00"); return h("div", { class: "bar" + (i === g.length - 1 ? " today" : ""), "data-tip": `${dd.getDate()} ${MESI[dd.getMonth()].slice(0, 3)}: ${x.visite} visite, ${x.richieste} richieste` }, h("i", { style: { height: `${(x.visite / max) * 100}%`, animationDelay: `${i * 18}ms` } }), x.richieste ? h("em", { style: { bottom: `calc(${(x.visite / max) * 100}% + 4px)` } }) : null); }));
  const first = g[0] ? new Date(g[0].d + "T12:00:00") : new Date();
  const list = (arr, lab, val, empty) => { const m = Math.max(1, ...arr.map((x) => x[val])); return arr.length ? h("div", { class: "rows" }, arr.map((x, i) => h("div", { class: "row" }, h("span", {}, x[lab]), h("b", {}, x[val]), h("div", { class: "track" }, h("i", { style: { width: `${(x[val] / m) * 100}%`, animationDelay: `${i * 60}ms` } }))))) : h("p", { class: "empty" }, empty); };
  const dev = d.dispositivi || {}, devArr = Object.entries(dev).map(([k2, n]) => ({ k: ({ telefono: "Telefono", computer: "Computer", tablet: "Tablet" })[k2] || "Altro", n }));
  const st = d.stati || {};
  box.replaceChildren(
    h("div", { class: "kpis" }, k("Visite oggi", oggi.visite, `${oggi.persone} persone`), k("Persone in 7 giorni", sum(last7, "persone"), `${sum(last7, "visite")} visite`), k("Richieste in 30 giorni", rich30, `${conv}% di chi visita il sito`), k("Da gestire", (st.nuova || 0) + (st.vista || 0) + (st.richiamare || 0), `${st.nuova || 0} mai aperte · ${st.richiamare || 0} da richiamare`, true)),
    h("div", { class: "grid2" },
      h("section", { class: "card" }, h("h2", {}, "Visite e richieste, ultimi 30 giorni"), chart, h("div", { class: "axis" }, h("span", {}, `${first.getDate()} ${MESI[first.getMonth()].slice(0, 3)}`), h("span", {}, "oggi")), h("div", { class: "legend" }, h("span", {}, h("i"), "visite al giorno"), h("span", {}, h("i", { class: "r" }), "giorni con richieste"))),
      h("section", { class: "card" }, h("h2", {}, "Prodotti più richiesti"), list(d.prodotti || [], "nome", "qty", "Ancora nessuna richiesta in questo periodo."))),
    h("div", { class: "grid2", style: { marginTop: "14px" } },
      h("section", { class: "card" }, h("h2", {}, "Da dove arrivano"), list((d.fonti || []).map((x) => ({ ...x, fonte: x.fonte === "diretto" ? "Diretto o app" : x.fonte })), "fonte", "n", "Ancora nessuna visita registrata.")),
      h("section", { class: "card" }, h("h2", {}, "Zone e dispositivi"), list(d.zone || [], "zona", "n", "Nessuna zona ancora."), h("div", { style: { height: "14px" } }), list(devArr, "k", "n", ""))));
}

// ---------------- richieste ----------------
let filtro = "aperte";
const FILTRI = [["aperte", "Da gestire"], ["risposta", "Risposto"], ["richiamare", "Da richiamare"], ["completata", "Completate"], ["tutte", "Tutte"]];
const totPezzi = (q) => (q.items || []).reduce((a, i) => a + (i.qty || 0), 0);
async function viewRequests(box, openId) {
  setTitle("Richieste");
  let q = sb.from("gz_requests").select("*").order("created_at", { ascending: false }).limit(200);
  if (filtro === "aperte") q = q.in("stato", ["nuova", "vista"]); else if (filtro !== "tutte") q = q.eq("stato", filtro);
  const { data, error } = await q; if (error) throw error;
  box.replaceChildren(
    h("div", { class: "bar-top" }, h("div", { class: "chips", role: "group", "aria-label": "Filtra le richieste" }, FILTRI.map(([id, l]) => h("button", { class: "chip" + (filtro === id ? " on" : ""), "aria-pressed": filtro === id ? "true" : "false", onclick: () => { filtro = id; route(); } }, l))), h("button", { class: "btn", onclick: () => exportPanel("richieste") }, "Scarica")),
    data.length ? h("div", { class: "reqs" }, data.map((r, i) => h("button", { class: "req " + r.stato, style: { animationDelay: `${Math.min(i, 10) * 35}ms` }, onclick: () => (location.hash = "#richieste/" + r.id) },
      h("span", { class: "dot" }), h("div", {}, h("h3", {}, r.nome), (r.items || []).length ? [h("p", {}, `${totPezzi(r)} prodotti · ${r.zona_nome || "zona non indicata"}`), h("p", {}, (r.items || []).map((x) => x.nome).join(", "))] : [h("p", {}, h("b", { class: "tag-dom" }, "💬 Domanda")), h("p", { class: "dom-txt" }, r.note || "")], r.distanza_km != null ? h("p", { class: "geo-line" }, `📍 ${kmIt(r.distanza_km)} km · 🚗 ${r.tempo_auto_min} min · 🏍️ ${r.tempo_moto_min} min`) : null),
      h("div", { style: { display: "grid", justifyItems: "end", gap: "6px" } }, h("time", { datetime: r.created_at }, ago(r.created_at)), h("span", { class: "st " + r.stato }, STATI[r.stato]))))) : h("div", { class: "card" }, h("p", { class: "empty" }, filtro === "aperte" ? "Nessuna richiesta da gestire. Quando un cliente ne manda una, arriva qui con una notifica." : "Nessuna richiesta in questo elenco.")));
  if (openId) openRequest(openId);
}
function closeLayer() { $("#layer").replaceChildren(); document.body.style.overflow = ""; }
function layer(panel) { $("#layer").replaceChildren(h("div", { class: "veil", onclick: () => { closeLayer(); if (location.hash.split("/")[1]) history.replaceState(null, "", "#" + view); } }), panel); document.body.style.overflow = "hidden"; }
const intlPhone = (t) => { let d = String(t || "").replace(/[^\d+]/g, ""); if (d.startsWith("+")) return d.slice(1); if (d.startsWith("00")) return d.slice(2); return d.length >= 9 ? "39" + d : d; };
const kmIt = (n) => String(n).replace(".", ",");
const dest = (r) => r.lat != null ? `${r.lat},${r.lon}` : r.indirizzo || "";
const navLink = (r, modo) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest(r))}&travelmode=${modo}`;
// distanza e tempi dalla fattoria per la consegna: calcolati all'arrivo della richiesta; per le richieste vecchie si calcolano qui e si salvano
async function calcGeo(r, addr) {
  const g0 = !addr && r.lat != null ? { lat: r.lat, lon: r.lon } : null; const d = await distanza(addr || r.indirizzo, g0);
  if (d.errore || d.stima) { if (!d.errore) Object.assign(r, { lat: d.lat, lon: d.lon }); await sb.from("gz_requests").update({ geo_status: d.errore ? "non_trovato" : "senza_percorso", ...(d.lat ? { lat: d.lat, lon: d.lon } : {}) }).eq("id", r.id); r.geo_status = d.errore ? "non_trovato" : "senza_percorso"; return d.errore || "Percorso stradale non disponibile ora: riprova tra poco."; }
  const patch = { lat: d.lat, lon: d.lon, distanza_km: d.km, tempo_auto_min: d.auto, tempo_moto_min: d.moto, geo_status: "ok", ...(addr ? { indirizzo: addr } : {}) };
  const { error } = await sb.from("gz_requests").update(patch).eq("id", r.id); if (error) return "Non salvato: riprova"; Object.assign(r, patch); return "";
}
function geoCard(r) {
  if (!r.indirizzo && r.lat == null) return h("section", { class: "geo-card" }, h("h3", { class: "sec-t" }, "Consegna"), h("p", { class: "hint" }, "Il cliente non ha indicato un indirizzo di consegna."));
  const box = h("section", { class: "geo-card" });
  const draw = (msg) => {
    const head = h("h3", { class: "sec-t" }, "Consegna: distanza e tempi");
    const addr = h("p", { class: "geo-addr" }, h("a", { href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(r.indirizzo || dest(r)), target: "_blank", rel: "noopener" }, r.indirizzo || "—"));
    const fix = h("details", { class: "geo-fix" }, h("summary", {}, "Correggi l’indirizzo"), (() => { const inp = h("input", { value: r.indirizzo || "", maxLength: 300, placeholder: "Via, numero, paese" }); const b = h("button", { class: "btn", type: "button", onclick: async () => { if (inp.value.trim().length < 5) return toast("Scrivi l’indirizzo completo"); b.disabled = true; b.textContent = "Calcolo…"; const e = await calcGeo(r, inp.value.trim()); draw(e); if (!e) toast("Distanza aggiornata"); } }, "Ricalcola"); return h("div", { class: "btns" }, h("div", { style: { flex: "1 1 220px" } }, autoAddr(inp)), b); })());
    if (r.distanza_km == null) {
      box.replaceChildren(head, addr, h("p", { class: "hint" }, msg || (r.geo_status === "non_trovato" ? "Indirizzo non trovato sulla mappa: correggilo qui sotto." : "Calcolo distanza e tempi dalla fattoria…")), fix);
      if (!msg && r.geo_status !== "non_trovato" && r.indirizzo) calcGeo(r).then((e) => draw(e));
      return;
    }
    box.replaceChildren(...[head, addr,
      h("div", { class: "geo3" }, h("div", {}, h("b", {}, `${kmIt(r.distanza_km)} km`), h("span", {}, "dalla fattoria")), h("div", {}, h("b", {}, `🚗 ${r.tempo_auto_min} min`), h("span", {}, "in auto")), h("div", {}, h("b", {}, `🏍️ ${r.tempo_moto_min} min`), h("span", {}, "in moto"))),
      r.indirizzo_norm ? h("p", { class: "hint" }, r.indirizzo_norm.startsWith("civico") ? "✓ Civico trovato sulla mappa" : "Posizione della via: il civico è quello scritto dal cliente") : null,
      h("div", { class: "btns" }, h("a", { class: "btn pri", href: navLink(r, "driving"), target: "_blank", rel: "noopener" }, "🚗 Naviga in auto"), h("a", { class: "btn", href: navLink(r, "two-wheeler"), target: "_blank", rel: "noopener" }, "🏍️ Naviga in moto")),
      h("p", { class: "hint" }, "Tempi indicativi su strada, calcolati dall’indirizzo della fattoria in Impostazioni."), fix].filter(Boolean));
  };
  draw(); return box;
}
async function openRequest(id) {
  const [{ data: r }, { data: reps }, { data: ords }] = await Promise.all([sb.from("gz_requests").select("*").eq("id", id).maybeSingle(), sb.from("gz_replies").select("*").eq("request_id", id).order("created_at"), sb.from("gz_orders").select("id, numero, stato, consegna_il").eq("request_id", id).order("created_at")]);
  if (!r) return toast("Richiesta non trovata");
  if (r.stato === "nuova") { await sb.from("gz_requests").update({ stato: "vista" }).eq("id", id); r.stato = "vista"; refreshBadge(); }
  let mailOn = false; try { mailOn = (await api("status")).mail; } catch (e) {}
  const close = () => { closeLayer(); history.replaceState(null, "", "#richieste"); route(); };
  const setStato = async (s) => { const { error } = await sb.from("gz_requests").update({ stato: s }).eq("id", id); if (error) return toast("Non salvato: riprova"); toast(`Segnata come ${STATI[s].toLowerCase()}`); openRequest(id); };
  const first = r.nome.split(" ")[0];
  const prodotti = (r.items || []).map((x) => `${x.qty} ${x.nome}`).join(", ");
  const TPL = [["Confermo", `Ciao ${first}, ho ricevuto la tua richiesta (${prodotti}). È tutto disponibile: ti confermo prezzo e orario a breve. Grazie! Alice, La Graziosa`],
    ["Giorno di consegna", `Ciao ${first}, passo a consegnarti ${prodotti} ${r.zona_nome ? "nel giro di " + r.zona_nome.toLowerCase() : ""} il giorno ___ verso le ___. Il totale è ___ €. Va bene per te?`],
    ["Manca qualcosa", `Ciao ${first}, grazie per la richiesta! In questo momento ___ non è disponibile. Posso portarti il resto e tenere da parte ___ appena c'è?`]];
  if (!(r.items || []).length) TPL.splice(0, TPL.length, ["Rispondo", `Ciao ${first}, grazie per il messaggio! `], ["Ti richiamo", `Ciao ${first}, grazie per il messaggio: ti chiamo io ___ per parlarne. Alice, La Graziosa`], ["Visita in fattoria", `Ciao ${first}, certo! Puoi passare in fattoria il giorno ___ verso le ___. Ti aspetto! Alice, La Graziosa`]);
  const txt = h("textarea", { rows: 5, placeholder: "Scrivi la risposta al cliente…" });
  const risposto = async () => { if (["nuova", "vista", "richiamare"].includes(r.stato)) await sb.from("gz_requests").update({ stato: "risposta" }).eq("id", id); };
  const log = async (canale) => { if (!txt.value.trim()) return; await sb.from("gz_replies").insert({ request_id: id, author: me.user_id, author_name: me.display_name, canale, body: txt.value.trim() }); if (canale === "whatsapp" || canale === "email") await risposto(); };
  const consegna = h("input", { type: "date", value: r.consegna_il || "" });
  const panel = h("aside", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": "Richiesta di " + r.nome },
    h("div", { class: "panel-head" }, h("div", { style: { flex: 1 } }, h("h2", {}, r.nome), h("p", { class: "hint" }, new Date(r.created_at).toLocaleString("it-IT", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))), h("span", { class: "st " + r.stato }, STATI[r.stato]), h("button", { class: "x", "aria-label": "Chiudi", onclick: close }, "×")),
    (r.items || []).length ? h("section", {}, h("h3", { class: "sec-t" }, "Prodotti richiesti"), h("ul", { class: "items" }, (r.items || []).map((x) => h("li", {}, h("span", {}, x.nome, x.formato ? h("small", { class: "hint" }, " · " + x.formato) : null), h("b", {}, `${x.qty} ${x.unita || ""}`))))) : h("section", {}, h("h3", { class: "sec-t" }, "💬 Domanda dal sito"), h("blockquote", { class: "dom-msg" }, r.note || "—")),
    geoCard(r),
    h("dl", { class: "facts" }, h("dt", {}, "Zona"), h("dd", {}, r.zona_nome || "—"), 
      r.quando ? [h("dt", {}, "Quando"), h("dd", {}, r.quando)] : null, h("dt", {}, "Telefono"), h("dd", {}, r.telefono ? h("a", { href: "tel:" + r.telefono }, r.telefono) : "—"), h("dt", {}, "E-mail"), h("dd", {}, r.email ? h("a", { href: "mailto:" + r.email }, r.email) : "—"), r.note && (r.items || []).length ? [h("dt", {}, "Note"), h("dd", {}, r.note)] : null),
    h("section", {}, h("h3", { class: "sec-t" }, "Stato"), h("div", { class: "seg" }, ["vista", "risposta", "richiamare", "completata", "annullata"].map((s) => h("button", { class: r.stato === s || (s === "vista" && r.stato === "nuova") ? "on" : "", onclick: () => setStato(s) }, STATI[s])))),
    h("section", {}, h("h3", { class: "sec-t" }, "Ordine"),
      (ords || []).length ? h("div", { class: "btns" }, ords.map((o) => h("a", { class: "btn", href: "#ordini/" + o.id }, `Ordine n. ${o.numero} · ${OSTATI[o.stato]}`))) : h("p", { class: "hint" }, "Quando il cliente conferma, crea l’ordine: da lì segui la consegna fino a «consegnato»."),
      h("div", { class: "btns", style: { marginTop: "8px" } }, h("button", { class: "btn pri", onclick: async (e) => { e.target.disabled = true; try { const oid = await orderFromRequest(r, consegna.value); closeLayer(); location.hash = "#ordini/" + oid; } catch (x) { console.error(x); toast("Ordine non creato: riprova"); e.target.disabled = false; } } }, (ords || []).length ? "Crea un altro ordine" : "Crea ordine da questa richiesta"))),
    h("section", {}, h("h3", { class: "sec-t" }, "Consegna"), h("div", { class: "btns" }, h("label", { class: "field", style: { flex: "1 1 160px" } }, h("span", {}, "Giorno della consegna"), consegna),
      h("button", { class: "btn", style: { alignSelf: "end" }, onclick: async () => { if (!consegna.value) return toast("Scegli il giorno"); await sb.from("gz_requests").update({ consegna_il: consegna.value }).eq("id", id); editEvent(null, { title: `Consegna a ${r.nome}`, date: consegna.value, time: "09:00", place: r.indirizzo, notes: (r.items || []).map((x) => `${x.qty} × ${x.nome}`).join("\n"), request_id: id }); } }, "Metti in agenda"))),
    h("section", {}, h("h3", { class: "sec-t" }, "Rispondi"), h("div", { class: "tpl" }, TPL.map(([l, t]) => h("button", { onclick: () => { txt.value = t; txt.focus(); } }, l))), h("div", { class: "field", style: { marginTop: "8px" } }, txt),
      h("div", { class: "btns", style: { marginTop: "10px" } },
        r.telefono ? h("button", { class: "btn wa", onclick: async () => { await log("whatsapp"); window.open(`https://wa.me/${intlPhone(r.telefono)}?text=${encodeURIComponent(txt.value)}`, "_blank"); setTimeout(() => openRequest(id), 600); } }, "Invia su WhatsApp") : null,
        r.email ? h("button", { class: "btn pri", onclick: async (e) => { if (!txt.value.trim()) return toast("Scrivi prima la risposta"); if (mailOn) { e.target.disabled = true; try { await api("reply", { id, text: txt.value }); await risposto(); toast("E-mail inviata"); openRequest(id); } catch (x) { toast("E-mail non inviata"); e.target.disabled = false; } } else { await log("email"); location.href = `mailto:${r.email}?subject=${encodeURIComponent("La Graziosa: la tua richiesta")}&body=${encodeURIComponent(txt.value)}`; } } }, "Invia per e-mail") : null,
        r.telefono ? h("a", { class: "btn", href: "tel:" + r.telefono, onclick: () => sb.from("gz_replies").insert({ request_id: id, author: me.user_id, author_name: me.display_name, canale: "telefono", body: "Chiamata al cliente" }) }, "Chiama") : null,
        h("button", { class: "btn ghost", onclick: async () => { if (!txt.value.trim()) return toast("Scrivi la nota"); await log("nota"); toast("Nota salvata"); openRequest(id); } }, "Salva come nota"))),
    (reps || []).length ? h("section", {}, h("h3", { class: "sec-t" }, "Storico"), h("ul", { class: "log" }, reps.map((x) => h("li", {}, h("small", {}, `${({ whatsapp: "WhatsApp", email: "E-mail", telefono: "Telefono", nota: "Nota" })[x.canale]} · ${x.author_name || ""} · ${ago(x.created_at)}`), x.body)))) : null);
  layer(panel);
}

// popup quando arriva una richiesta (app aperta) — la notifica di sistema arriva comunque dal server
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.type = "sine"; [880, 1175].forEach((f, i) => o.frequency.setValueAtTime(f, a.currentTime + i * 0.16)); g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.25, a.currentTime + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.42); o.start(); o.stop(a.currentTime + 0.45); } catch (e) {} }
function popup(r) {
  beep(); if (navigator.vibrate) navigator.vibrate([160, 80, 160]);
  const n = totPezzi(r);
  const el = h("div", { class: "alert", role: "alertdialog", "aria-label": "Nuova richiesta" }, h("div", { class: "ico", "aria-hidden": "true" }, "🧺"), h("h3", {}, `Nuova richiesta da ${r.nome}`), h("p", {}, `${n} prodott${n === 1 ? "o" : "i"} · ${r.zona_nome || "zona da definire"}`),
    h("div", { class: "btns" }, h("button", { class: "btn ghost sm", onclick: () => el.remove() }, "Dopo"), h("button", { class: "btn pri sm", onclick: () => { el.remove(); location.hash = "#richieste/" + r.id; } }, "Apri")));
  document.body.append(el); setTimeout(() => el.isConnected && el.remove(), 20000);
}
function live() {
  if (chan) sb.removeChannel(chan);
  chan = sb.channel("gz-richieste").on("postgres_changes", { event: "INSERT", schema: "public", table: "gz_requests" }, (p) => { popup(p.new); refreshBadge(); if (view === "richieste" || view === "andamento") route(); }).subscribe();
}

// ---------------- agenda ----------------
let mese = new Date(); mese.setDate(1); let giorno = ymd(new Date());
async function viewAgenda(box, openId) {
  setTitle("Agenda");
  const a = new Date(mese.getFullYear(), mese.getMonth(), 1), b = new Date(mese.getFullYear(), mese.getMonth() + 1, 1);
  const start = new Date(a); start.setDate(1 - ((a.getDay() + 6) % 7)); const end = new Date(start); end.setDate(start.getDate() + 42);
  const [{ data: evs, error }, { data: next }] = await Promise.all([
    sb.from("gz_events").select("*, gz_reminders(minutes_before), gz_event_files(id)").gte("starts_at", start.toISOString()).lt("starts_at", end.toISOString()).order("starts_at"),
    sb.from("gz_events").select("*").gte("starts_at", new Date(Date.now() - 3600e3).toISOString()).eq("done", false).order("starts_at").limit(6)]);
  if (error) throw error;
  const byDay = {}; evs.forEach((e) => (byDay[ymd(new Date(e.starts_at))] ||= []).push(e));
  const today = ymd(new Date());
  const cells = []; for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const k = ymd(d), n = (byDay[k] || []).length;
    cells.push(h("button", { class: "day" + (d.getMonth() !== mese.getMonth() ? " out" : "") + (k === today ? " today" : "") + (k === giorno ? " sel" : ""), "aria-label": `${dataLunga(d)}${n ? `, ${n} attività` : ""}`, "aria-pressed": k === giorno ? "true" : "false", onclick: () => { giorno = k; route(); } }, d.getDate(), h("span", { class: "dots" }, Array.from({ length: Math.min(n, 3) }, () => h("i"))))); }
  const evRow = (e) => { const d = new Date(e.starts_at); return h("button", { class: "ev" + (e.done ? " done" : ""), onclick: () => editEvent(e) }, h("time", {}, e.all_day ? "tutto" : hm(d)), h("h3", {}, e.title), h("p", {}, [e.place, (e.gz_reminders || []).length ? `🔔 ${(e.gz_reminders || []).length} promemoria` : null, (e.gz_event_files || []).length ? `📎 ${(e.gz_event_files || []).length}` : null].filter(Boolean).join(" · ") || " ")); };
  const sel = new Date(giorno + "T12:00:00"), dayEvs = byDay[giorno] || [];
  box.replaceChildren(h("div", { class: "ag" },
    h("section", { class: "card" }, h("div", { class: "cal-head" }, h("button", { class: "btn sm", "aria-label": "Mese precedente", onclick: () => { mese = new Date(mese.getFullYear(), mese.getMonth() - 1, 1); route(); } }, "‹"), h("h2", {}, `${MESI[mese.getMonth()]} ${mese.getFullYear()}`), h("button", { class: "btn sm", "aria-label": "Mese successivo", onclick: () => { mese = new Date(mese.getFullYear(), mese.getMonth() + 1, 1); route(); } }, "›"), h("button", { class: "btn sm", onclick: () => { mese = new Date(); mese.setDate(1); giorno = today; route(); } }, "Oggi")),
      h("div", { class: "cal" }, GG.map((g) => h("span", { class: "dow" }, g)), cells)),
    h("div", { style: { display: "grid", gap: "14px" } },
      h("section", { class: "card" }, h("div", { class: "cal-head" }, h("h2", { style: { textTransform: "none" } }, dataLunga(sel).replace(/^./, (c) => c.toUpperCase())), h("button", { class: "btn pri sm", onclick: () => editEvent(null, { date: giorno }) }, "+ Nuova attività")),
        dayEvs.length ? h("div", { class: "evs" }, dayEvs.map(evRow)) : h("p", { class: "empty" }, "Niente in programma.")),
      h("section", { class: "card" }, h("h2", {}, "Prossime attività"), (next || []).length ? h("div", { class: "evs" }, next.map((e) => { const d = new Date(e.starts_at); return h("button", { class: "ev", onclick: () => editEvent(e) }, h("time", {}, `${d.getDate()}/${d.getMonth() + 1}`), h("h3", {}, e.title), h("p", {}, `${dataLunga(d)}${e.all_day ? "" : " alle " + hm(d)}`)); })) : h("p", { class: "empty" }, "Nessuna attività in arrivo.")))));
  if (openId) { const { data: e } = await sb.from("gz_events").select("*, gz_reminders(minutes_before)").eq("id", openId).maybeSingle(); if (e) editEvent(e); }
}
async function editEvent(e, pre = {}) {
  if (e && !e.gz_reminders) { const { data } = await sb.from("gz_events").select("*, gz_reminders(minutes_before)").eq("id", e.id).single(); e = data; }
  const s = e ? new Date(e.starts_at) : null, en = e?.ends_at ? new Date(e.ends_at) : null;
  const f = { title: h("input", { value: e?.title || pre.title || "", required: true, maxLength: 120, placeholder: "Es. Consegne zona valle, mungitura, mercato…" }), date: h("input", { type: "date", value: s ? ymd(s) : pre.date || ymd(new Date()), required: true }),
    time: h("input", { type: "time", value: s ? hm(s) : pre.time || "09:00" }), end: h("input", { type: "time", value: en ? hm(en) : "" }), allDay: h("input", { type: "checkbox", checked: !!e?.all_day }),
    place: h("input", { value: e?.place || pre.place || "", maxLength: 200, placeholder: "Facoltativo" }), notes: h("textarea", { rows: 3, maxLength: 2000 }, e?.notes || pre.notes || "") };
  const cur = e ? (e.gz_reminders || []).map((r) => r.minutes_before).sort((a, b) => a - b) : [1440, 60];
  const rems = Array.from({ length: 4 }, (_, i) => h("select", { "aria-label": `Promemoria ${i + 1}` }, REM_OPTS.map(([v, l]) => h("option", { value: v ?? "", selected: (cur[i] ?? null) === v }, l))));
  // allegati: foto, video, file audio e registrazioni fatte sul momento
  const { data: filesDb } = e ? await sb.from("gz_event_files").select("*").eq("event_id", e.id).order("created_at") : { data: [] };
  const files = filesDb || [], pending = [], allegati = h("ul", { class: "files" });
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
  const tipo = (m) => (/^image/.test(m || "") ? "Foto" : /^video/.test(m || "") ? "Video" : /^audio/.test(m || "") ? "Audio" : "File");
  const drawFiles = () => allegati.replaceChildren(
    ...files.map((fl) => { const prev = h("div", { class: "prev" }); return h("li", {}, h("div", { class: "file-row" },
      h("button", { type: "button", class: "file-open", onclick: async () => { if (prev.childNodes.length) return prev.replaceChildren(); const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(fl.path, 3600); if (error) return toast("Non riesco ad aprirlo"); const u = data.signedUrl; prev.replaceChildren(/^image/.test(fl.mime || "") ? h("img", { src: u, alt: fl.name }) : /^video/.test(fl.mime || "") ? h("video", { src: u, controls: true, playsInline: true }) : /^audio/.test(fl.mime || "") ? h("audio", { src: u, controls: true }) : h("a", { href: u, target: "_blank", rel: "noopener" }, "Apri il file")); } }, h("b", {}, tipo(fl.mime)), h("span", {}, fl.name), h("small", {}, kb(fl.size || 0))),
      h("button", { type: "button", class: "file-x", "aria-label": "Elimina " + fl.name, onclick: async (x) => { const b = x.currentTarget; if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Elimina?"; return; } await sb.storage.from(BUCKET).remove([fl.path]); await sb.from("gz_event_files").delete().eq("id", fl.id); files.splice(files.indexOf(fl), 1); drawFiles(); } }, "×")), prev); }),
    ...pending.map((pf, i) => h("li", {}, h("div", { class: "file-row" }, h("div", { class: "file-open" }, h("b", {}, tipo(pf.type)), h("span", {}, pf.name), h("small", {}, kb(pf.size) + " · si carica quando salvi")), h("button", { type: "button", class: "file-x", "aria-label": "Togli " + pf.name, onclick: () => { pending.splice(i, 1); drawFiles(); } }, "×")))));
  const pick = h("input", { type: "file", multiple: true, accept: "image/*,video/*,audio/*", hidden: true, onchange: (x) => { for (const fl of x.target.files) { if (fl.size > 50 * 1048576) toast(`${fl.name}: troppo grande (massimo 50 MB)`); else pending.push(fl); } x.target.value = ""; drawFiles(); } });
  let rec = null, chunks = [], tick = null;
  const recBtn = h("button", { type: "button", class: "btn", onclick: async () => {
    if (rec) return rec.stop();
    try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); chunks = []; rec = new MediaRecorder(stream); const t0 = Date.now();
      rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
      rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); clearInterval(tick); const type = (rec.mimeType || "audio/webm").split(";")[0], ext = /mp4/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : "webm", d = new Date(); pending.push(new File(chunks, `registrazione-${ymd(d)}-${hm(d).replace(":", "")}.${ext}`, { type })); rec = null; recBtn.textContent = "Registra audio"; recBtn.classList.remove("rec"); drawFiles(); };
      rec.start(); recBtn.classList.add("rec"); recBtn.textContent = "Ferma la registrazione (0:00)"; tick = setInterval(() => { const sec = Math.floor((Date.now() - t0) / 1000); recBtn.textContent = `Ferma la registrazione (${Math.floor(sec / 60)}:${pad(sec % 60)})`; }, 500);
    } catch (x) { toast("Microfono non disponibile: consenti l’accesso al microfono."); } } }, "Registra audio");
  drawFiles();
  const err = h("p", { class: "err", role: "alert" });
  const save = h("button", { class: "btn pri", type: "submit" }, e ? "Salva" : "Crea attività");
  const form = h("form", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": e ? "Modifica attività" : "Nuova attività", onsubmit: async (ev) => {
    ev.preventDefault(); err.textContent = ""; save.disabled = true;
    try {
      const startD = new Date(`${f.date.value}T${f.allDay.checked ? "08:00" : f.time.value || "09:00"}:00`);
      const endD = !f.allDay.checked && f.end.value ? new Date(`${f.date.value}T${f.end.value}:00`) : null;
      if (endD && endD <= startD) throw new Error("L’ora di fine deve essere dopo l’inizio.");
      const row = { title: f.title.value.trim(), starts_at: startD.toISOString(), ends_at: endD ? endD.toISOString() : null, all_day: f.allDay.checked, place: f.place.value.trim() || null, notes: f.notes.value.trim() || null };
      let id = e?.id;
      if (id) { const { error } = await sb.from("gz_events").update(row).eq("id", id); if (error) throw error; }
      else { const { data, error } = await sb.from("gz_events").insert({ ...row, created_by: me.user_id, request_id: pre.request_id || null }).select("id").single(); if (error) throw error; id = data.id; }
      const mins = [...new Set(rems.map((x) => x.value).filter((v) => v !== "").map(Number))];
      await sb.from("gz_reminders").delete().eq("event_id", id);
      if (mins.length) { const { error } = await sb.from("gz_reminders").insert(mins.map((m) => ({ event_id: id, minutes_before: m, remind_at: new Date().toISOString() }))); if (error) throw error; }
      if (rec) { rec.stop(); await new Promise((r) => setTimeout(r, 300)); }
      let falliti = 0; if (pending.length) save.textContent = "Carico i file…";
      for (const pf of pending) { const safe = pf.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-80), path = `${id}/${crypto.randomUUID()}-${safe}`;
        const { error: ue } = await sb.storage.from(BUCKET).upload(path, pf, { contentType: pf.type || "application/octet-stream" }); if (ue) { console.error(ue); falliti++; continue; }
        await sb.from("gz_event_files").insert({ event_id: id, path, name: pf.name.slice(0, 160), mime: pf.type || null, size: pf.size, created_by: me.user_id }); }
      closeLayer(); giorno = f.date.value; const d = new Date(giorno + "T12:00:00"); mese = new Date(d.getFullYear(), d.getMonth(), 1);
      toast(falliti ? `Salvata, ma ${falliti} file non caricat${falliti === 1 ? "o" : "i"}: riprova` : mins.length ? `Salvata, con ${mins.length} promemoria` : "Attività salvata");
      if (view === "agenda") { history.replaceState(null, "", "#agenda"); route(); } else location.hash = "#agenda";
    } catch (x) { err.textContent = x.message || "Non salvata, riprova."; save.disabled = false; } } },
    h("div", { class: "panel-head" }, h("h2", {}, e ? "Attività" : "Nuova attività"), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: closeLayer }, "×")),
    h("label", { class: "field" }, h("span", {}, "Cosa"), f.title),
    h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Giorno"), f.date), h("label", { class: "check", style: { alignSelf: "end", minHeight: "44px" } }, f.allDay, "Tutto il giorno")),
    h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Dalle"), f.time), h("label", { class: "field" }, h("span", {}, "Alle (facoltativo)"), f.end)),
    h("label", { class: "field" }, h("span", {}, "Dove"), f.place),
    h("label", { class: "field" }, h("span", {}, "Note"), f.notes),
    h("section", {}, h("h3", { class: "sec-t" }, "Foto, video e audio"), allegati, pick,
      h("div", { class: "btns" }, h("button", { type: "button", class: "btn", onclick: () => pick.click() }, "Aggiungi foto, video o audio"), recBtn), h("p", { class: "hint" }, "Fino a 50 MB per file. Li vede solo chi entra in questa area.")),
    h("section", {}, h("h3", { class: "sec-t" }, "Promemoria con notifica sul telefono (fino a 4)"), h("div", { class: "rems" }, rems.map((r, i) => h("div", { class: "rem" }, h("b", {}, i + 1), r)))),
    err, h("div", { class: "btns" }, save,
      e ? h("button", { class: "btn", type: "button", onclick: async () => { await sb.from("gz_events").update({ done: !e.done }).eq("id", e.id); closeLayer(); toast(e.done ? "Riaperta" : "Fatto!"); route(); } }, e.done ? "Segna da fare" : "Segna come fatta") : null,
      e ? h("button", { class: "btn danger ghost", type: "button", onclick: async (x) => { if (x.target.dataset.ok !== "1") { x.target.dataset.ok = "1"; x.target.textContent = "Tocca di nuovo per eliminare"; return; } if (files.length) await sb.storage.from(BUCKET).remove(files.map((x) => x.path)); await sb.from("gz_events").delete().eq("id", e.id); closeLayer(); toast("Attività eliminata"); route(); } }, "Elimina") : null));
  layer(form); if (!e) f.title.focus();
}

// ---------------- distanza: indirizzo → coordinate (OpenStreetMap) → chilometri su strada ----------------
let farmCache;
async function farm() { if (farmCache !== undefined) return farmCache; const { data } = await sb.from("gz_settings").select("value").eq("name", "fattoria").maybeSingle(); return (farmCache = data?.value || null); }
async function geocode(addr) { try { const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=it&q=" + encodeURIComponent(addr), { headers: { "Accept-Language": "it" } }); const j = await r.json(); return j[0] ? { lat: +j[0].lat, lon: +j[0].lon } : null; } catch (e) { return null; } }
const linea = (a, b) => { const R = 6371, t = (x) => (x * Math.PI) / 180, dLa = t(b.lat - a.lat), dLo = t(b.lon - a.lon), q = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(q)); };
// restituisce { km, stima, lat, lon } oppure { errore }
async function distanza(addr, g0) {
  const f = await farm(); if (!f?.lat) return { errore: "Imposta prima l’indirizzo della fattoria in Impostazioni." };
  const g = g0 || (await geocode(addr)); if (!g) return { errore: "Indirizzo non trovato: controlla via, numero e paese." };
  try { const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${f.lon},${f.lat};${g.lon},${g.lat}?overview=false`); const j = await r.json(); if (j.routes?.[0]) { const min = j.routes[0].duration / 60; return { km: Math.round(j.routes[0].distance / 100) / 10, auto: Math.max(1, Math.round(min * 1.1 + 2)), moto: Math.max(1, Math.round(min + 1)), stima: false, ...g }; } } catch (e) {}
  return { km: Math.round(linea(f, g) * 13) / 10, stima: true, ...g };
}

// suggerimenti mentre si scrive l'indirizzo (Photon, su dati OpenStreetMap), con precedenza ai posti vicini alla fattoria
function autoAddr(input, onPick) {
  const box = h("ul", { class: "sugg", role: "listbox", hidden: true }); let t = null, ctl = null, ultimo = "";
  const chiudi = () => { box.hidden = true; box.replaceChildren(); };
  const testo = (p) => { const via = [p.street || p.name, p.housenumber].filter(Boolean).join(" "), paese = p.city || p.town || p.village || p.locality || p.district || ""; return [via !== paese ? via : "", [p.postcode, paese].filter(Boolean).join(" "), p.county && p.county !== paese ? p.county.replace(/^Provincia di /i, "") : ""].filter(Boolean).join(", "); };
  input.setAttribute("autocomplete", "off"); input.setAttribute("aria-autocomplete", "list");
  input.addEventListener("input", () => { clearTimeout(t); const q = input.value.trim(); if (q.length < 4) return chiudi();
    t = setTimeout(async () => { try { ctl?.abort(); ctl = new AbortController(); ultimo = q; const f = await farm();
      const r = await fetch(`https://photon.komoot.io/api/?limit=6&q=${encodeURIComponent(q)}${f?.lat ? `&lat=${f.lat}&lon=${f.lon}` : "&lat=44.4&lon=8.9"}`, { signal: ctl.signal }); const j = await r.json(); if (ultimo !== input.value.trim()) return;
      const visti = new Set(), voci = (j.features || []).filter((x) => x.properties?.countrycode === "IT").map((x) => ({ label: testo(x.properties), lat: x.geometry.coordinates[1], lon: x.geometry.coordinates[0] })).filter((x) => x.label && !visti.has(x.label) && visti.add(x.label)).slice(0, 5);
      if (!voci.length) return chiudi();
      box.replaceChildren(...voci.map((v) => h("li", { role: "option" }, h("button", { type: "button", onmousedown: (e) => e.preventDefault(), onclick: () => { input.value = v.label; chiudi(); onPick && onPick(v); } }, v.label)))); box.hidden = false;
    } catch (e) { if (e.name !== "AbortError") chiudi(); } }, 320); });
  input.addEventListener("blur", () => setTimeout(chiudi, 180)); input.addEventListener("keydown", (e) => { if (e.key === "Escape") chiudi(); });
  return h("div", { class: "addr" }, input, box);
}

// ---------------- clienti ----------------
const soloCifre = (t) => String(t || "").replace(/\D/g, "").replace(/^(0039|39)(?=\d{9,})/, "");
async function findOrCreateCustomer(d) {
  const tel = soloCifre(d.telefono);
  if (tel) { const { data } = await sb.from("gz_customers").select("*").not("telefono", "is", null).limit(500); const hit = (data || []).find((c) => soloCifre(c.telefono) === tel); if (hit) return hit; }
  const { data, error } = await sb.from("gz_customers").insert({ nome: d.nome, telefono: d.telefono || null, email: d.email || null, indirizzo: d.indirizzo || null, zona_nome: d.zona_nome || null }).select("*").single(); if (error) throw error; return data;
}
let cercaCli = "";
async function viewCustomers(box, openId) {
  setTitle("Clienti");
  const [{ data, error }, { data: ords }] = await Promise.all([sb.from("gz_customers").select("*").order("nome").limit(1000), sb.from("gz_orders").select("customer_id, stato").limit(2000)]); if (error) throw error;
  const n = {}; (ords || []).forEach((o) => { if (o.customer_id) n[o.customer_id] = (n[o.customer_id] || 0) + 1; });
  const list = h("div", { class: "reqs" });
  const draw = () => { const q = cercaCli.trim().toLowerCase(), rows = data.filter((c) => !q || [c.nome, c.telefono, c.email, c.indirizzo, c.zona_nome].some((x) => (x || "").toLowerCase().includes(q)));
    list.replaceChildren(...(rows.length ? rows.map((c) => h("button", { class: "req", onclick: () => (location.hash = "#clienti/" + c.id) }, h("span", { class: "dot" }), h("div", {}, h("h3", {}, c.nome), h("p", {}, [c.telefono, c.zona_nome].filter(Boolean).join(" · ") || "Nessun recapito"), h("p", {}, c.indirizzo || "")), h("div", { style: { display: "grid", justifyItems: "end" } }, h("span", { class: "st" }, (n[c.id] || 0) === 1 ? "1 ordine" : `${n[c.id] || 0} ordini`)))) : [h("div", { class: "card" }, h("p", { class: "empty" }, data.length ? "Nessun cliente con questo nome." : "Ancora nessun cliente. Si aggiungono da soli quando crei un ordine da una richiesta, oppure con «Nuovo cliente»."))])); };
  const cerca = h("input", { type: "search", placeholder: "Cerca per nome, telefono, paese…", value: cercaCli, "aria-label": "Cerca cliente", oninput: (e) => { cercaCli = e.target.value; draw(); } });
  box.replaceChildren(h("div", { class: "bar-top" }, h("div", { class: "field", style: { flex: "1 1 220px" } }, cerca), h("button", { class: "btn", onclick: () => exportPanel("clienti") }, "Scarica"), h("button", { class: "btn pri", onclick: () => editCustomer(null) }, "+ Nuovo cliente")), list); draw();
  if (openId) { const c = data.find((x) => x.id === openId); if (c) editCustomer(c); }
}
async function editCustomer(c) {
  const f = { nome: h("input", { value: c?.nome || "", required: true, maxLength: 120 }), telefono: h("input", { type: "tel", value: c?.telefono || "", maxLength: 40 }), email: h("input", { type: "email", value: c?.email || "", maxLength: 160 }),
    indirizzo: h("input", { id: "cli-addr", value: c?.indirizzo || "", maxLength: 200, placeholder: "Via, numero, paese" }), zona: h("input", { value: c?.zona_nome || "", maxLength: 80, placeholder: "Facoltativo" }), note: h("textarea", { rows: 3, maxLength: 2000 }, c?.note || "") };
  const err = h("p", { class: "err", role: "alert" }), save = h("button", { class: "btn pri", type: "submit" }, c ? "Salva" : "Crea cliente");
  const { data: ords } = c ? await sb.from("gz_orders").select("id, numero, stato, consegna_il, created_at").eq("customer_id", c.id).order("created_at", { ascending: false }).limit(30) : { data: [] };
  const chiudi = () => { closeLayer(); history.replaceState(null, "", "#clienti"); route(); };
  const form = h("form", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": c ? "Cliente " + c.nome : "Nuovo cliente", onsubmit: async (ev) => {
    ev.preventDefault(); err.textContent = ""; save.disabled = true;
    const row = { nome: f.nome.value.trim(), telefono: f.telefono.value.trim() || null, email: f.email.value.trim() || null, indirizzo: f.indirizzo.value.trim() || null, zona_nome: f.zona.value.trim() || null, note: f.note.value.trim() || null };
    if (c && row.indirizzo !== c.indirizzo) { row.lat = null; row.lon = null; }
    const { error } = c ? await sb.from("gz_customers").update(row).eq("id", c.id) : await sb.from("gz_customers").insert(row);
    if (error) { err.textContent = "Non salvato, riprova."; save.disabled = false; return; } toast(c ? "Cliente salvato" : "Cliente creato"); chiudi(); } },
    h("div", { class: "panel-head" }, h("h2", {}, c ? c.nome : "Nuovo cliente"), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: chiudi }, "×")),
    h("label", { class: "field" }, h("span", {}, "Nome e cognome"), f.nome),
    h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Telefono"), f.telefono), h("label", { class: "field" }, h("span", {}, "E-mail"), f.email)),
    h("div", { class: "field" }, h("label", { for: "cli-addr" }, "Indirizzo di consegna"), autoAddr(f.indirizzo)), h("label", { class: "field" }, h("span", {}, "Zona"), f.zona), h("label", { class: "field" }, h("span", {}, "Note"), f.note),
    c ? h("section", {}, h("h3", { class: "sec-t" }, "Contatta"), h("div", { class: "btns" }, c.telefono ? h("a", { class: "btn wa", href: `https://wa.me/${intlPhone(c.telefono)}`, target: "_blank", rel: "noopener" }, "WhatsApp") : null, c.telefono ? h("a", { class: "btn", href: "tel:" + c.telefono }, "Chiama") : null, c.email ? h("a", { class: "btn", href: "mailto:" + c.email }, "E-mail") : null)) : null,
    c ? h("section", {}, h("h3", { class: "sec-t" }, "Ordini di questo cliente"), (ords || []).length ? h("ul", { class: "items" }, ords.map((o) => h("li", {}, h("a", { href: "#ordini/" + o.id }, `Ordine n. ${o.numero}${o.consegna_il ? " · " + new Date(o.consegna_il + "T12:00:00").toLocaleDateString("it-IT") : ""}`), h("b", {}, OSTATI[o.stato])))) : h("p", { class: "hint" }, "Ancora nessun ordine."),
      h("div", { class: "btns", style: { marginTop: "8px" } }, h("button", { class: "btn", type: "button", onclick: () => { closeLayer(); editOrder(null, { customer: c }); } }, "+ Nuovo ordine per questo cliente"))) : null,
    err, h("div", { class: "btns" }, save, c ? h("button", { class: "btn danger ghost", type: "button", onclick: async (x) => { if (x.target.dataset.ok !== "1") { x.target.dataset.ok = "1"; x.target.textContent = "Tocca di nuovo per eliminare"; return; } const { error } = await sb.from("gz_customers").delete().eq("id", c.id); if (error) return toast("Non eliminato"); toast("Cliente eliminato"); chiudi(); } }, "Elimina cliente") : null));
  layer(form); if (!c) f.nome.focus();
}

// ---------------- ordini ----------------
let filtroOrd = "aperti";
const FILTRI_ORD = [["aperti", "Da consegnare"], ["consegnato", "Consegnati"], ["incassare", "Da incassare"], ["tutti", "Tutti"]];
const euro = (n) => Number(n || 0).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
const resta = (o) => (o.totale == null || o.stato === "annullato" ? 0 : Math.max(0, Math.round((Number(o.totale) - Number(o.incassato || 0)) * 100) / 100));
let catalogoCache; const catalogo = async () => (catalogoCache ||= sb.from("gz_products").select("id, nome, formato, unita, categoria, sezione").eq("richiedibile", true).neq("sezione", "allevamento").order("ordine").then(({ data, error }) => { if (error || !data?.length) throw error || new Error("vuoto"); return data.map((x) => ({ ...x, categoria: x.sezione === "mercato" ? "Al mercato" : x.categoria || "Altri prodotti" })); }).catch(() => fetch("/data/products.json").then((r) => r.json())).catch(() => { catalogoCache = null; return []; }));
const righe = (items) => (items || []).map((x) => `${x.qty} ${x.nome}`).join("\n");
const daRighe = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(\d+)\s*[x×]?\s+(.+)$/i); return m ? { qty: +m[1], nome: m[2].trim() } : { qty: 1, nome: l }; });
async function orderFromRequest(r, giorno) {
  const c = await findOrCreateCustomer({ nome: r.nome, telefono: r.telefono, email: r.email, indirizzo: r.indirizzo, zona_nome: r.zona_nome });
  const { data, error } = await sb.from("gz_orders").insert({ request_id: r.id, customer_id: c.id, cliente_nome: r.nome, telefono: r.telefono || null, items: (r.items || []).map((x) => ({ qty: x.qty, nome: x.nome, formato: x.formato || null, unita: x.unita || null })), indirizzo: r.indirizzo || null, zona_nome: r.zona_nome || null, consegna_il: giorno || r.consegna_il || null, note: r.note || null, created_by: me.user_id }).select("id").single();
  if (error) throw error; return data.id;
}
async function viewOrders(box, openId) {
  setTitle("Ordini");
  const { data: tutti, error } = await sb.from("gz_orders").select("*").order("created_at", { ascending: false }).limit(2000); if (error) throw error;
  const vivi = tutti.filter((o) => o.stato !== "annullato"), ora = new Date(), delMese = (iso) => { if (!iso) return false; const d = new Date(iso); return d.getFullYear() === ora.getFullYear() && d.getMonth() === ora.getMonth(); };
  const incMese = vivi.filter((o) => delMese(o.pagato_il)).reduce((a, o) => a + Number(o.incassato || 0), 0), incTot = vivi.reduce((a, o) => a + Number(o.incassato || 0), 0), daInc = vivi.reduce((a, o) => a + resta(o), 0), senzaPrezzo = vivi.filter((o) => o.totale == null).length;
  const debitori = Object.values(vivi.filter((o) => resta(o) > 0).reduce((m, o) => { const k = o.customer_id || o.cliente_nome; (m[k] ||= { nome: o.cliente_nome, tot: 0, ordini: [] }); m[k].tot += resta(o); m[k].ordini.push(o); return m; }, {})).sort((a, b) => b.tot - a.tot);
  const data = filtroOrd === "aperti" ? tutti.filter((o) => ["da_preparare", "pronto", "in_consegna"].includes(o.stato)).sort((a, b) => (a.consegna_il || "9999").localeCompare(b.consegna_il || "9999")) : filtroOrd === "consegnato" ? tutti.filter((o) => o.stato === "consegnato").sort((a, b) => (b.delivered_at || "").localeCompare(a.delivered_at || "")) : filtroOrd === "incassare" ? tutti.filter((o) => resta(o) > 0) : tutti;
  const kk = (label, val, small, hot) => h("div", { class: "kpi" + (hot ? " hot" : "") }, h("span", {}, label), h("strong", {}, val), h("small", {}, small));
  const quando = (o) => o.consegna_il ? new Date(o.consegna_il + "T12:00:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }) + (o.ora ? " · " + o.ora : "") : "giorno da decidere";
  const km = data.filter((o) => o.distanza_km != null && o.stato !== "annullato").reduce((a, o) => a + Number(o.distanza_km), 0);
  box.replaceChildren(
    h("div", { class: "bar-top" }, h("div", { class: "chips", role: "group", "aria-label": "Filtra gli ordini" }, FILTRI_ORD.map(([id, l]) => h("button", { class: "chip" + (filtroOrd === id ? " on" : ""), "aria-pressed": filtroOrd === id ? "true" : "false", onclick: () => { filtroOrd = id; route(); } }, l))), h("button", { class: "btn", onclick: () => exportPanel("ordini") }, "Scarica"), h("button", { class: "btn pri", onclick: () => editOrder(null) }, "+ Nuovo ordine")),
    h("div", { class: "kpis" }, kk("Incassato questo mese", euro(incMese), MESI[ora.getMonth()]), kk("Incassato in tutto", euro(incTot), `su ${vivi.filter((o) => Number(o.incassato) > 0).length} ordin${vivi.filter((o) => Number(o.incassato) > 0).length === 1 ? "e" : "i"}`), kk("Da incassare", euro(daInc), `${debitori.length} client${debitori.length === 1 ? "e" : "i"}`, daInc > 0), kk("Senza prezzo", String(senzaPrezzo), "ordini a cui manca il totale")),
    debitori.length ? h("section", { class: "card", style: { marginBottom: "14px" } }, h("h2", {}, "Chi deve ancora pagare"), h("ul", { class: "items" }, debitori.map((d) => h("li", {}, h("span", {}, h("b", {}, d.nome), h("small", { class: "hint" }, " · " + d.ordini.map((o) => `n. ${o.numero}`).join(", ")), " ", d.ordini.length === 1 ? h("a", { href: "#ordini/" + d.ordini[0].id }, "apri") : null), h("b", {}, euro(d.tot)))))) : null,
    data.length && filtroOrd === "aperti" ? h("p", { class: "hint", style: { margin: "0 0 10px" } }, `${data.length} da consegnare${km ? ` · ${km.toLocaleString("it-IT", { maximumFractionDigits: 1 })} km di sola andata in tutto` : ""}`) : null,
    data.length ? h("div", { class: "reqs" }, data.map((o, i) => h("button", { class: "req o-" + o.stato, style: { animationDelay: `${Math.min(i, 10) * 35}ms` }, onclick: () => (location.hash = "#ordini/" + o.id) },
      h("span", { class: "dot" }), h("div", {}, h("h3", {}, `${o.cliente_nome}`), h("p", {}, `n. ${o.numero} · ${quando(o)}${o.distanza_km != null ? ` · ${String(o.distanza_km).replace(".", ",")} km` : ""}`), h("p", {}, [o.indirizzo, (o.items || []).map((x) => `${x.qty} ${x.nome}`).join(", ")].filter(Boolean).join(" — "))),
      h("div", { style: { display: "grid", justifyItems: "end", gap: "6px" } }, h("span", { class: "st o-" + o.stato }, OSTATI[o.stato]), o.totale != null ? h("span", { class: "st " + (resta(o) > 0 ? "o-pronto" : "o-consegnato") }, resta(o) > 0 ? `da incassare ${euro(resta(o))}` : `pagato ${euro(o.totale)}`) : null)))) : h("div", { class: "card" }, h("p", { class: "empty" }, filtroOrd === "aperti" ? "Nessun ordine da consegnare. Si creano da una richiesta («Crea ordine») o da qui con «Nuovo ordine»." : "Nessun ordine in questo elenco.")));
  if (openId) { const { data: o } = await sb.from("gz_orders").select("*").eq("id", openId).maybeSingle(); if (o) editOrder(o); }
}
async function editOrder(o, pre = {}) {
  const { data: clienti } = await sb.from("gz_customers").select("id, nome, telefono, indirizzo, zona_nome").order("nome").limit(1000);
  const c0 = pre.customer || null; let stato = o?.stato || "da_preparare", geo = o ? { lat: o.lat, lon: o.lon } : {};
  const f = { cliente: h("select", { required: true }, h("option", { value: "" }, "Scegli il cliente…"), (clienti || []).map((c) => h("option", { value: c.id, selected: (o?.customer_id || c0?.id) === c.id }, c.nome))),
    indirizzo: h("input", { id: "ord-addr", value: o?.indirizzo || c0?.indirizzo || "", maxLength: 200, placeholder: "Via, numero, paese" }),
    giorno: h("input", { type: "date", value: o?.consegna_il || "" }), ora: h("input", { type: "time", value: o?.ora || "" }), km: h("input", { type: "number", step: "0.1", min: "0", max: "999", inputMode: "decimal", value: o?.distanza_km ?? "" }),
    totale: h("input", { type: "number", step: "0.01", min: "0", inputMode: "decimal", value: o?.totale ?? "", placeholder: "Es. 24,50" }), incassato: h("input", { type: "number", step: "0.01", min: "0", inputMode: "decimal", value: o?.incassato ? o.incassato : "", placeholder: "0" }),
    metodo: h("select", {}, [["", "—"], ["contanti", "Contanti"], ["bonifico", "Bonifico"], ["carta", "Carta o POS"], ["altro", "Altro"]].map(([v, l]) => h("option", { value: v, selected: (o?.metodo || "") === v }, l))), note: h("textarea", { rows: 2, maxLength: 2000 }, o?.note || "") };
  // prodotti: tendina con il listino del sito + elenco con le quantità
  const listino = await catalogo(); let items = (o?.items || []).map((x) => ({ qty: Number(x.qty) || 1, nome: x.nome, formato: x.formato || null, unita: x.unita || null }));
  const scelti = h("ul", { class: "scelti", "aria-live": "polite" });
  const add = (pr) => { const hit = items.find((x) => x.nome === pr.nome && (x.formato || null) === (pr.formato || null)); if (hit) hit.qty = Math.min(99, hit.qty + 1); else items.push({ qty: 1, nome: pr.nome, formato: pr.formato || null, unita: pr.unita || null }); drawItems(); };
  const drawItems = () => scelti.replaceChildren(...(items.length ? items.map((it, i) => h("li", {}, h("div", { class: "s-nome" }, h("b", {}, it.nome), it.formato ? h("small", {}, it.formato) : null),
    h("div", { class: "qty" }, h("button", { type: "button", "aria-label": `Uno in meno di ${it.nome}`, onclick: () => { if (it.qty <= 1) items.splice(i, 1); else it.qty--; drawItems(); } }, "−"), h("output", {}, it.qty), h("button", { type: "button", "aria-label": `Uno in più di ${it.nome}`, onclick: () => { it.qty = Math.min(99, it.qty + 1); drawItems(); } }, "+")),
    h("button", { type: "button", class: "file-x", "aria-label": `Togli ${it.nome}`, onclick: () => { items.splice(i, 1); drawItems(); } }, "×"))) : [h("li", { class: "vuoto" }, "Nessun prodotto: sceglilo dalla tendina qui sopra.")]));
  const cats = [...new Set(listino.map((x) => x.categoria))];
  const tendina = h("select", { "aria-label": "Aggiungi un prodotto", onchange: (x) => { const pr = listino.find((y) => y.id === x.target.value); if (pr) add(pr); x.target.value = ""; } }, h("option", { value: "" }, listino.length ? "Aggiungi un prodotto…" : "Listino non disponibile: scrivi il prodotto qui sotto"),
    cats.map((c) => h("optgroup", { label: c }, listino.filter((x) => x.categoria === c).map((x) => h("option", { value: x.id }, `${x.nome}${x.formato ? " · " + x.formato : ""}`)))));
  const altro = h("input", { placeholder: "Altro prodotto non in elenco", maxLength: 80, "aria-label": "Altro prodotto", onkeydown: (x) => { if (x.key === "Enter") { x.preventDefault(); altroBtn.click(); } } });
  const altroBtn = h("button", { type: "button", class: "btn", onclick: () => { const t = altro.value.trim(); if (!t) return; add({ nome: t }); altro.value = ""; } }, "Aggiungi");
  drawItems();
  f.cliente.addEventListener("change", () => { const c = (clienti || []).find((x) => x.id === f.cliente.value); if (c && !f.indirizzo.value) f.indirizzo.value = c.indirizzo || ""; });
  const kmNote = h("p", { class: "hint", "aria-live": "polite" }, o?.distanza_km != null ? "Chilometri di sola andata dalla fattoria." : "");
  let scelto = null;
  const calc = h("button", { class: "btn", type: "button", onclick: async () => { if (!f.indirizzo.value.trim()) return toast("Scrivi prima l’indirizzo"); calc.disabled = true; kmNote.textContent = "Calcolo…"; const a = f.indirizzo.value.trim(), d = await distanza(a, scelto && scelto.label === a ? scelto : null); calc.disabled = false; if (d.errore) { kmNote.textContent = d.errore; return; } f.km.value = d.km; geo = { lat: d.lat, lon: d.lon }; kmNote.textContent = d.stima ? `Circa ${String(d.km).replace(".", ",")} km (stima in linea d’aria, la strada non era disponibile).` : `${String(d.km).replace(".", ",")} km su strada dalla fattoria, sola andata.`; } }, "Calcola distanza");
  const seg = h("div", { class: "seg" }); const drawSeg = () => seg.replaceChildren(...Object.keys(OSTATI).map((s) => h("button", { type: "button", class: stato === s ? "on" : "", onclick: () => { stato = s; drawSeg(); } }, OSTATI[s]))); drawSeg();
  const err = h("p", { class: "err", role: "alert" }), save = h("button", { class: "btn pri", type: "submit" }, o ? "Salva" : "Crea ordine");
  const chiudi = () => { closeLayer(); history.replaceState(null, "", "#ordini"); if (view === "ordini") route(); else location.hash = "#ordini"; };
  const salva = async (nuovoStato) => {
    err.textContent = ""; const cli = (clienti || []).find((x) => x.id === f.cliente.value); if (!cli) { err.textContent = "Scegli il cliente (o crealo prima in Clienti)."; return false; }
    if (!items.length) { err.textContent = "Aggiungi almeno un prodotto."; return false; }
    const st = nuovoStato || stato, addr = f.indirizzo.value.trim() || null, inc = f.incassato.value === "" ? 0 : Number(f.incassato.value);
    if (f.totale.value !== "" && inc > Number(f.totale.value) + 0.001) { err.textContent = "L’incassato non può superare il totale."; return false; }
    const row = { customer_id: cli.id, cliente_nome: cli.nome, telefono: cli.telefono || o?.telefono || null, items, indirizzo: addr, zona_nome: o?.zona_nome || cli.zona_nome || null, consegna_il: f.giorno.value || null, ora: f.ora.value || null, distanza_km: f.km.value === "" ? null : Number(f.km.value), lat: geo.lat ?? null, lon: geo.lon ?? null, stato: st, totale: f.totale.value === "" ? null : Number(f.totale.value), incassato: inc, metodo: f.metodo.value || null, pagato_il: inc > 0 ? (o?.pagato_il && Number(o.incassato) === inc ? o.pagato_il : new Date().toISOString()) : null, note: f.note.value.trim() || null, delivered_at: st === "consegnato" ? (o?.delivered_at || new Date().toISOString()) : null };
    const { error } = o ? await sb.from("gz_orders").update(row).eq("id", o.id) : await sb.from("gz_orders").insert({ ...row, created_by: me.user_id });
    if (error) { console.error(error); err.textContent = "Non salvato, riprova."; return false; }
    if (st === "consegnato" && o?.request_id) await sb.from("gz_requests").update({ stato: "completata" }).eq("id", o.request_id);
    return true;
  };
  const form = h("form", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": o ? "Ordine n. " + o.numero : "Nuovo ordine", onsubmit: async (ev) => { ev.preventDefault(); save.disabled = true; if (await salva()) { toast("Ordine salvato"); chiudi(); } else save.disabled = false; } },
    h("div", { class: "panel-head" }, h("div", { style: { flex: 1 } }, h("h2", {}, o ? `Ordine n. ${o.numero}` : "Nuovo ordine"), o ? h("p", { class: "hint" }, `Creato ${ago(o.created_at)}${o.delivered_at ? " · consegnato " + new Date(o.delivered_at).toLocaleString("it-IT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : ""}`) : null), o ? h("span", { class: "st o-" + o.stato }, OSTATI[o.stato]) : null, h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: chiudi }, "×")),
    o?.request_id ? h("p", { class: "hint" }, h("a", { href: "#richieste/" + o.request_id }, "Apri la richiesta da cui nasce questo ordine")) : null,
    h("label", { class: "field" }, h("span", {}, "Cliente"), f.cliente),
    h("section", {}, h("h3", { class: "sec-t" }, "Prodotti"), h("div", { class: "field" }, tendina), scelti, h("div", { class: "altro" }, h("div", { class: "field" }, altro), altroBtn)),
    h("section", {}, h("h3", { class: "sec-t" }, "Dove e quando"), h("div", { class: "field" }, h("label", { for: "ord-addr" }, "Indirizzo di consegna"), autoAddr(f.indirizzo, (v) => { scelto = v; calc.click(); })), h("p", { class: "hint" }, "Inizia a scrivere: compaiono gli indirizzi tra cui scegliere, e i chilometri si calcolano da soli."),
      h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Giorno"), f.giorno), h("label", { class: "field" }, h("span", {}, "Ora"), f.ora)),
      h("div", { class: "btns", style: { alignItems: "end" } }, h("label", { class: "field", style: { flex: "0 1 130px" } }, h("span", {}, "Chilometri"), f.km), calc, o?.indirizzo ? h("a", { class: "btn", href: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(o.indirizzo), target: "_blank", rel: "noopener" }, "Apri il percorso") : null), kmNote),
    h("section", {}, h("h3", { class: "sec-t" }, "A che punto è"), seg),
    h("section", {}, h("h3", { class: "sec-t" }, "Incasso"), h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Totale in euro"), f.totale), h("label", { class: "field" }, h("span", {}, "Già incassato"), f.incassato)),
      h("div", { class: "btns", style: { alignItems: "end" } }, h("label", { class: "field", style: { flex: "0 1 170px" } }, h("span", {}, "Come ha pagato"), f.metodo), h("button", { class: "btn", type: "button", onclick: () => { if (f.totale.value === "") return toast("Scrivi prima il totale"); f.incassato.value = f.totale.value; toast("Segnato come pagato: ricordati di salvare"); } }, "Pagato tutto"))),
    h("label", { class: "field" }, h("span", {}, "Note"), f.note),
    err, h("div", { class: "btns" }, save,
      o && o.stato !== "consegnato" ? h("button", { class: "btn ok", type: "button", onclick: async (x) => { x.target.disabled = true; if (await salva("consegnato")) { toast("Consegnato!"); chiudi(); } else x.target.disabled = false; } }, "Segna consegnato") : null,
      o?.consegna_il ? h("button", { class: "btn", type: "button", onclick: () => { closeLayer(); editEvent(null, { title: `Consegna a ${o.cliente_nome}`, date: o.consegna_il, time: o.ora || "09:00", place: o.indirizzo, notes: righe(o.items), request_id: o.request_id }); } }, "Metti in agenda") : null,
      o?.telefono ? h("a", { class: "btn wa", href: `https://wa.me/${intlPhone(o.telefono)}`, target: "_blank", rel: "noopener" }, "WhatsApp") : null,
      o ? h("button", { class: "btn danger ghost", type: "button", onclick: async (x) => { if (x.target.dataset.ok !== "1") { x.target.dataset.ok = "1"; x.target.textContent = "Tocca di nuovo per eliminare"; return; } const { error } = await sb.from("gz_orders").delete().eq("id", o.id); if (error) return toast("Non eliminato"); toast("Ordine eliminato"); chiudi(); } }, "Elimina") : null));
  layer(form);
}

// ---------------- scarica i dati (Excel o CSV) ----------------
const giornoIt = (iso) => (iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("it-IT") : "");
const cella = (v) => { if (v == null) return ""; if (typeof v === "number") return v; const t = String(v); return /^[=+\-@\t\r]/.test(t) ? "'" + t : t; }; // niente formule dai testi scritti dai clienti
const prodottiTxt = (items) => (items || []).map((x) => `${x.qty} ${x.nome}`).join(", ");
async function exportRows(cosa) {
  if (cosa === "richieste") { const { data, error } = await sb.from("gz_requests").select("*").order("created_at", { ascending: false }).limit(5000); if (error) throw error;
    return [["Data", "Nome", "Telefono", "E-mail", "Zona", "Indirizzo", "Km", "Auto (min)", "Moto (min)", "Prodotti", "Quando", "Note", "Stato"], ...data.map((r) => [giornoIt(r.created_at), r.nome, r.telefono, r.email, r.zona_nome, r.indirizzo, r.distanza_km, r.tempo_auto_min, r.tempo_moto_min, prodottiTxt(r.items), r.quando, r.note, STATI[r.stato] || r.stato])]; }
  const { data: ord, error } = await sb.from("gz_orders").select("*").order("numero", { ascending: false }).limit(5000); if (error) throw error;
  if (cosa === "ordini") return [["N.", "Creato il", "Cliente", "Telefono", "Prodotti", "Indirizzo", "Zona", "Consegna il", "Ora", "Km", "Stato", "Totale €", "Incassato €", "Da incassare €", "Come ha pagato", "Pagato il", "Consegnato il", "Note"],
    ...ord.map((o) => [o.numero, giornoIt(o.created_at), o.cliente_nome, o.telefono, prodottiTxt(o.items), o.indirizzo, o.zona_nome, giornoIt(o.consegna_il), o.ora, o.distanza_km == null ? "" : Number(o.distanza_km), OSTATI[o.stato], o.totale == null ? "" : Number(o.totale), Number(o.incassato || 0), resta(o), o.metodo, giornoIt(o.pagato_il), giornoIt(o.delivered_at), o.note])];
  const { data: cli, error: e2 } = await sb.from("gz_customers").select("*").order("nome").limit(5000); if (e2) throw e2;
  return [["Nome", "Telefono", "E-mail", "Indirizzo", "Zona", "Note", "Ordini", "Totale ordini €", "Incassato €", "Da incassare €"], ...cli.map((c) => { const suoi = ord.filter((o) => o.customer_id === c.id && o.stato !== "annullato");
    return [c.nome, c.telefono, c.email, c.indirizzo, c.zona_nome, c.note, suoi.length, suoi.reduce((a, o) => a + Number(o.totale || 0), 0), suoi.reduce((a, o) => a + Number(o.incassato || 0), 0), suoi.reduce((a, o) => a + resta(o), 0)]; })];
}
const scarica = (blob, nome) => { const a = h("a", { href: URL.createObjectURL(blob), download: nome }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
let xlsxLoad; const loadXlsx = () => (xlsxLoad ||= new Promise((ok, no) => { const sc = h("script", { src: "/admin/vendor/xlsx.mini.min.js", onload: () => ok(window.XLSX), onerror: () => { xlsxLoad = null; no(new Error("xlsx")); } }); document.head.append(sc); }));
const NOMI = { richieste: "Richieste", ordini: "Ordini", clienti: "Clienti" };
async function exportData(cosa, fmt) {
  const parti = cosa === "tutto" ? ["richieste", "ordini", "clienti"] : [cosa], oggi = ymd(new Date());
  const fogli = []; for (const p of parti) fogli.push([p, (await exportRows(p)).map((r) => r.map(cella))]);
  if (fmt === "csv") { fogli.forEach(([p, rows], i) => setTimeout(() => scarica(new Blob(["﻿" + rows.map((r) => r.map((v) => { const t = typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[";\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `graziosa-${p}-${oggi}.csv`), i * 700)); return fogli.length; }
  const X = await loadXlsx(), wb = X.utils.book_new();
  fogli.forEach(([p, rows]) => { const ws = X.utils.aoa_to_sheet(rows); ws["!cols"] = rows[0].map((_, c) => ({ wch: Math.min(46, Math.max(10, ...rows.slice(0, 200).map((r) => String(r[c] ?? "").length + 2))) })); X.utils.book_append_sheet(wb, ws, NOMI[p]); });
  scarica(new Blob([X.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `graziosa-${cosa}-${oggi}.xlsx`); return fogli.length;
}
function exportPanel(sez) {
  const go = (cosa, fmt) => async (e) => { e.target.disabled = true; try { const n = await exportData(cosa, fmt); toast(fmt === "csv" && n > 1 ? "Scarico 3 file CSV" : "File scaricato"); } catch (x) { console.error(x); toast("Non riesco a scaricare: riprova"); } e.target.disabled = false; };
  layer(h("aside", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": "Scarica i dati" },
    h("div", { class: "panel-head" }, h("h2", { style: { flex: 1 } }, "Scarica i dati"), h("button", { class: "x", "aria-label": "Chiudi", onclick: closeLayer }, "×")),
    h("section", {}, h("h3", { class: "sec-t" }, NOMI[sez]), h("div", { class: "btns" }, h("button", { class: "btn pri", onclick: go(sez, "xlsx") }, "Excel"), h("button", { class: "btn", onclick: go(sez, "csv") }, "CSV"))),
    h("section", {}, h("h3", { class: "sec-t" }, "Tutto insieme: richieste, ordini e clienti"), h("div", { class: "btns" }, h("button", { class: "btn pri", onclick: go("tutto", "xlsx") }, "Excel, un file con 3 fogli"), h("button", { class: "btn", onclick: go("tutto", "csv") }, "CSV, 3 file"))),
    h("p", { class: "hint" }, "I file contengono nomi, telefoni e indirizzi dei clienti: tienili al sicuro e non inoltrarli.")));
}

// ---------------- notifiche e impostazioni ----------------
const b64 = (s) => { const p = "=".repeat((4 - (s.length % 4)) % 4), raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };
async function swReg() { if (!("serviceWorker" in navigator)) return null; return navigator.serviceWorker.register("/admin/sw.js", { scope: "/admin/" }); }
async function pushOn() {
  if (!("PushManager" in window) || !("Notification" in window)) throw new Error(/iPhone|iPad/.test(navigator.userAgent) ? "Su iPhone aggiungi prima l’app alla schermata Home (Condividi → Aggiungi alla schermata Home), poi aprila da lì." : "Questo browser non supporta le notifiche.");
  const perm = await Notification.requestPermission(); if (perm !== "granted") throw new Error("Notifiche non consentite: abilitale nelle impostazioni del telefono.");
  const reg = await swReg(); await navigator.serviceWorker.ready;
  const { key } = await api("pubkey");
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
  const j = sub.toJSON();
  const { error } = await sb.from("gz_push_subs").upsert({ user_id: me.user_id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 160) }, { onConflict: "endpoint" });
  if (error) throw error; return true;
}
async function pushState() { try { const reg = await navigator.serviceWorker?.getRegistration("/admin/"); return !!(reg && (await reg.pushManager.getSubscription()) && Notification.permission === "granted"); } catch (e) { return false; } }
async function viewSettings(box) {
  setTitle(me.role === "tecnico" ? "Sistema" : "Impostazioni");
  const on = await pushState();
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const notif = h("section", { class: "card" }, h("h2", {}, "Notifiche su questo telefono"), h("span", { class: "pill" + (on ? " ok" : "") }, on ? "Attive: le richieste e i promemoria arrivano qui" : "Non attive"),
    h("p", { class: "hint" }, "Quando un cliente manda una richiesta, arriva una notifica anche con l’app chiusa. Se l’app è aperta compare anche un avviso con suono."),
    h("div", { class: "btns" }, h("button", { class: "btn pri", onclick: async (e) => { e.target.disabled = true; try { await pushOn(); await api("test"); toast("Ti ho mandato una notifica di prova"); route(); } catch (x) { toast(x.message); e.target.disabled = false; } } }, on ? "Manda una notifica di prova" : "Attiva le notifiche")));
  const inst = h("section", { class: "card" }, h("h2", {}, "Installa l’app sul telefono"), standalone ? h("p", {}, "Stai già usando l’app installata.") : [
    h("p", {}, h("b", {}, "iPhone: "), "apri questa pagina con Safari, tocca Condividi e poi «Aggiungi alla schermata Home». Aprila dall’icona e attiva le notifiche."),
    h("p", {}, h("b", {}, "Android: "), "apri con Chrome, tocca i tre puntini e poi «Installa app».")]);
  const out = h("section", { class: "card" }, h("h2", {}, "Account"), h("p", {}, `Sei entrato come ${me.username} (${me.role === "tecnico" ? "Tecnico" : "Admin"}).`), h("div", { class: "btns" }, h("a", { class: "btn", href: "../" }, "Torna al sito"), h("button", { class: "btn", onclick: async () => { await sb.auth.signOut(); me = null; unlocked = false; renderLogin(); } }, "Esci")));
  const sede = await farm(); const sedeIn = h("input", { value: sede?.indirizzo || "", placeholder: "Via, numero, paese", maxLength: 200 });
  const sedeCard = h("section", { class: "card" }, h("h2", {}, "Da dove partono le consegne"), h("p", { class: "hint" }, "L’indirizzo della fattoria serve a calcolare i chilometri di ogni consegna."),
    h("label", { class: "field" }, h("span", {}, "Indirizzo della fattoria"), sedeIn), sede?.lat ? h("span", { class: "pill ok" }, "Posizione trovata") : h("span", { class: "pill" }, "Da impostare"),
    h("div", { class: "btns" }, h("button", { class: "btn pri", onclick: async (e) => { const a = sedeIn.value.trim(); if (!a) return toast("Scrivi l’indirizzo"); e.target.disabled = true; const g = await geocode(a); if (!g) { toast("Indirizzo non trovato: aggiungi paese e provincia"); e.target.disabled = false; return; } const { error } = await sb.from("gz_settings").upsert({ name: "fattoria", value: { indirizzo: a, lat: g.lat, lon: g.lon } }); if (error) { toast("Non salvato"); e.target.disabled = false; return; } farmCache = undefined; toast("Indirizzo salvato"); route(); } }, "Salva indirizzo")));
  const parts = [notif, inst, sedeCard];
  try { const s = await api("status");
    parts.push(h("section", { class: "card" }, h("h2", {}, "Stato del sistema"), h("ul", { class: "users" },
      h("li", {}, h("span", {}, "Telefoni con notifiche"), h("b", {}, s.devices)),
      h("li", {}, h("span", {}, "Copia delle richieste per e-mail"), h("span", { class: "pill" + (s.mail ? " ok" : "") }, s.mail ? `Attiva${s.notify_emails ? " · " + s.notify_emails : ""}` : "Da collegare")),
      (s.staff || []).map((u) => h("li", {}, h("span", {}, `${u.username} · ${u.role === "tecnico" ? "Tecnico" : "Admin"}`), h("span", { class: "pill" + (u.claimed_at ? " ok" : "") }, u.claimed_at ? "Account attivo" : "Primo accesso da fare")))))); } catch (e) {}
  const bioOk = await lockAvailable(), bioOn = lockOn();
  const sicurezza = h("section", { class: "card" }, h("h2", {}, "Face ID o impronta"), h("span", { class: "pill" + (bioOn ? " ok" : "") }, bioOn ? "Attivo su questo dispositivo" : "Non attivo"),
    h("p", { class: "hint" }, bioOk ? "Quando è attivo, ogni volta che apri l’app (o torni dopo qualche minuto) ti chiede il volto o l’impronta. Vale solo per questo dispositivo e non sostituisce la password." : "Questo dispositivo o questo browser non ha Face ID o impronta disponibili. Su iPhone installa prima l’app nella schermata Home."),
    bioOk || bioOn ? h("div", { class: "btns" }, h("button", { class: "btn" + (bioOn ? "" : " pri"), onclick: async (e) => { e.target.disabled = true; try { if (bioOn) { localStorage.removeItem(LOCK_KEY); toast("Blocco disattivato"); } else { await lockEnable(); unlocked = true; toast("Blocco attivato"); } route(); } catch (x) { toast("Non attivato: riprova"); e.target.disabled = false; } } }, bioOn ? "Disattiva" : "Attiva Face ID o impronta")) : null);
  const pw = { old: h("input", { type: "password", autocomplete: "current-password", required: true }), n1: h("input", { type: "password", autocomplete: "new-password", required: true, minLength: 8 }), n2: h("input", { type: "password", autocomplete: "new-password", required: true, minLength: 8 }) };
  const pwErr = h("p", { class: "err", role: "alert" }), pwGo = h("button", { class: "btn pri", type: "submit" }, "Cambia password");
  const cambio = h("form", { class: "card", onsubmit: async (ev) => { ev.preventDefault(); pwErr.textContent = "";
    if (pw.n1.value !== pw.n2.value) { pwErr.textContent = "Le due password nuove non coincidono."; return; }
    if (pw.n1.value.length < 8) { pwErr.textContent = "La nuova password deve avere almeno 8 caratteri."; return; }
    if (pw.n1.value === pw.old.value) { pwErr.textContent = "La nuova password deve essere diversa da quella attuale."; return; }
    pwGo.disabled = true;
    const { error: e1 } = await sb.auth.signInWithPassword({ email: `${me.username.toLowerCase()}@${DOMAIN}`, password: pw.old.value });
    if (e1) { pwErr.textContent = "La password attuale non è corretta."; pwGo.disabled = false; return; }
    const { error: e2 } = await sb.auth.updateUser({ password: pw.n1.value });
    if (e2) { pwErr.textContent = "Password non cambiata: " + (/weak|short/i.test(e2.message) ? "è troppo semplice." : "riprova."); pwGo.disabled = false; return; }
    pw.old.value = pw.n1.value = pw.n2.value = ""; pwGo.disabled = false; toast("Password cambiata"); } },
    h("h2", {}, "Cambia password"), h("label", { class: "field" }, h("span", {}, "Password attuale"), pw.old), h("label", { class: "field" }, h("span", {}, "Nuova password (almeno 8 caratteri)"), pw.n1), h("label", { class: "field" }, h("span", {}, "Ripeti la nuova password"), pw.n2), pwErr, h("div", { class: "btns" }, pwGo));
  parts.push(sicurezza, cambio);
  parts.push(out);
  if (me.role === "tecnico") parts.unshift(await tecnicoCard());
  box.replaceChildren(h("div", { class: "set" }, parts));
}

// ---------------- avvio ----------------
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  const { data: st } = await sb.from("gz_staff").select("id, user_id, username, display_name, role").eq("user_id", session.user.id).maybeSingle();
  if (!st) { await sb.auth.signOut(); return renderLogin("login", "Questo account non è abilitato."); }
  me = st; if (lockOn() && !unlocked) return renderLock();
  await refreshBadge(); live(); swReg().catch(() => {}); route();
}
addEventListener("hashchange", () => { closeLayer(); route(); });
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.type === "open") location.hash = new URL(e.data.url, location.origin).hash; if (e.data?.type === "push") refreshBadge(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { hiddenAt = Date.now(); return; } if (!me) return; if (lockOn() && unlocked && hiddenAt && Date.now() - hiddenAt > 3 * 60 * 1000) { unlocked = false; return renderLock(); } if (unlocked || !lockOn()) refreshBadge(); });
start();

// ================= il sito: Schermata Home, Mercato, Allevamento =================
// ogni modifica che va sul sito passa da «Confermi?»
function conferma(titolo, righe = [], ok = "Sì, pubblica") {
  return new Promise((res) => {
    const chiudi = (v) => { box.remove(); res(v); };
    const box = h("div", { class: "conf-veil", onclick: (e) => { if (e.target === box) chiudi(false); } },
      h("div", { class: "conf", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "conf-t" },
        h("p", { class: "conf-q", id: "conf-t" }, "Confermi?"), h("p", { class: "conf-what" }, titolo),
        righe.length ? h("ul", {}, righe.filter(Boolean).map((r) => h("li", {}, r))) : null,
        h("div", { class: "btns" }, h("button", { class: "btn ghost", type: "button", onclick: () => chiudi(false) }, "No, torna indietro"), h("button", { class: "btn pri", type: "button", onclick: () => chiudi(true) }, ok))));
    document.body.append(box); box.querySelector(".btn.pri").focus();
  });
}
// foto dal telefono o dal computer: ridotta a 1600 px e salvata in webp nel bucket pubblico
const FOTO_BUCKET = "graziosa-foto";
async function riduci(file, max = 1600) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error("Questo file non è una foto che riesco ad aprire (usa JPG, PNG o WEBP).");
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob((b) => ok(b), "image/webp", 0.82)) || await new Promise((ok) => c.toBlob((b) => ok(b), "image/jpeg", 0.85));
}
async function caricaFoto(file, cartella) {
  const blob = await riduci(file), ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `sito/${cartella}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await sb.storage.from(FOTO_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
  if (error) throw new Error("Foto non caricata: " + error.message);
  return sb.storage.from(FOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}
async function togliFoto(url) { const m = String(url || "").match(/\/graziosa-foto\/(sito\/.+)$/); if (m) await sb.storage.from(FOTO_BUCKET).remove([m[1]]).catch(() => {}); }
const fotoSrc = (u) => !u ? "" : u.startsWith("/") ? "/" + u.slice(1) : u;
// scelta della foto con anteprima
function fotoPicker(attuale, etichetta = "Foto") {
  let file = null, via = false;
  const img = h("img", { alt: "", src: fotoSrc(attuale) || null, hidden: !attuale });
  const vuoto = h("span", { class: "fp-vuoto", hidden: !!attuale }, "Nessuna foto");
  const inp = h("input", { type: "file", accept: "image/*", hidden: true, onchange: () => { const f = inp.files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast("Scegli una foto"); file = f; via = false; img.src = URL.createObjectURL(f); img.hidden = false; vuoto.hidden = true; } });
  const el = h("div", { class: "field" }, h("span", {}, etichetta), h("div", { class: "fp" }, h("div", { class: "fp-pic" }, img, vuoto),
    h("div", { class: "fp-btns" }, h("button", { type: "button", class: "btn pri sm", onclick: () => inp.click() }, "📷 Scegli o scatta"), h("button", { type: "button", class: "btn ghost sm", onclick: () => { file = null; via = true; img.hidden = true; vuoto.hidden = false; } }, "Togli foto"), inp)));
  return { el, cambiata: () => !!file || via, async valore(cartella) { if (file) return await caricaFoto(file, cartella); if (via) return null; return attuale || null; } };
}
// più foto una accanto all'altra (collaborazioni): la prima è quella principale
function multiFoto(attuali) {
  let lista = attuali.map((u) => ({ u })); const tolte = [];
  const grid = h("div", { class: "mf" });
  const draw = () => grid.replaceChildren(...lista.map((x, i) => h("figure", { class: "mf-it" }, h("img", { src: x.f ? x.prev : fotoSrc(x.u), alt: "" }), i === 0 ? h("em", {}, "Principale") : null,
    h("div", { class: "mf-btn" }, i ? h("button", { type: "button", "aria-label": "Sposta prima", onclick: () => { [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]]; draw(); } }, "←") : null, h("button", { type: "button", "aria-label": "Togli questa foto", onclick: () => { const [r] = lista.splice(i, 1); if (r.u) tolte.push(r.u); draw(); } }, "×")))),
    h("button", { type: "button", class: "mf-add", onclick: () => inp.click() }, h("b", {}, "+"), h("span", {}, "Aggiungi foto")));
  const inp = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => { [...inp.files].filter((f) => /^image\//.test(f.type)).forEach((f) => lista.push({ f, prev: URL.createObjectURL(f) })); inp.value = ""; draw(); } });
  draw();
  return { el: h("div", { class: "field" }, h("span", {}, "Foto (anche più di una, si vedono una accanto all’altra)"), grid, inp), cambiata: () => tolte.length > 0 || lista.some((x) => x.f), tolte: () => tolte,
    async valori(cartella) { const out = []; for (const x of lista) out.push(x.f ? await caricaFoto(x.f, cartella) : x.u); return out; } };
}
const UNITA = ["forme", "pezzi", "vasetti", "confezioni", "kg", "cestini", "cassette", "mazzi"];
const NOMI_SEZ = { fattoria: "Schermata Home", mercato: "Mercato", allevamento: "Allevamento", collaborazioni: "Collaborazioni" };
const slug = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "prodotto";

async function viewSito(box, sub = "home", openId) {
  setTitle("Il sito");
  const tabs = h("div", { class: "chips sito-tabs", role: "tablist", "aria-label": "Parti del sito" }, [["home", "Schermata Home"], ["mercato", "Mercato"], ["allevamento", "Allevamento"], ["collaborazioni", "Collaborazioni"]].map(([id, l]) => h("a", { class: "chip" + (sub === id ? " on" : ""), role: "tab", "aria-selected": sub === id ? "true" : "false", href: "#sito/" + id }, l)));
  const body = h("div", { class: "sito-body" });
  box.replaceChildren(h("div", { class: "bar-top" }, tabs, h("a", { class: "btn sm", href: "../" + (sub === "home" ? "" : "#" + sub), target: "_blank", rel: "noopener" }, "Vedi il sito ↗")), body);
  const { data: rows, error } = await sb.from("gz_products").select("*").order("ordine").order("nome"); if (error) throw error;
  const { data: siteRows } = await sb.from("gz_site").select("*"); const SITO = Object.fromEntries((siteRows || []).map((x) => [x.name, x.value || {}]));
  if (sub !== "home") return sitoSezione(body, sub, rows.filter((p) => p.sezione === sub), SITO[sub] || {}, openId);
  // ----- Schermata Home: prodotti della lavagna + foto «In fattoria»
  const prod = rows.filter((p) => p.sezione === "fattoria"), cats = [...new Set(prod.map((p) => p.categoria || "Senza categoria"))];
  const { data: album } = await sb.from("gz_album").select("*").order("ordine");
  body.append(
    h("section", { class: "card" }, h("div", { class: "sec-head" }, h("div", {}, h("h2", {}, "Prodotti in vetrina"), h("p", { class: "hint" }, `${prod.length} prodotti · ${prod.filter((p) => p.disponibile === false).length} non disponibili · tocca un prodotto per cambiarlo`)), h("button", { class: "btn pri", onclick: () => editProdotto(null, "fattoria", prod) }, "+ Nuovo prodotto")),
      cats.map((c) => h("div", { class: "pr-cat" }, h("h3", { class: "sec-t" }, c), h("div", { class: "pr-grid" }, prod.filter((p) => (p.categoria || "Senza categoria") === c).map((p) => tile(p, prod)))))),
    albumCard(album || []));
  if (openId) { const p = prod.find((x) => x.id === openId); if (p) editProdotto(p, "fattoria", prod); }
}
function tile(p, lista) {
  return h("button", { class: "pr-tile" + (p.disponibile === false ? " off" : "") + (p.visibile === false ? " hid" : ""), onclick: () => editProdotto(p, p.sezione, lista) },
    h("span", { class: "pr-pic" }, p.foto ? h("img", { src: fotoSrc(p.foto), alt: "", loading: "lazy" }) : h("span", {}, "📷")),
    h("span", { class: "pr-txt" }, h("b", {}, p.nome), h("small", {}, p.formato || p.breve || ""), p.visibile === false ? h("em", { class: "pill" }, "Nascosto") : p.disponibile === false ? h("em", { class: "pill warn" }, "Non disponibile") : null));
}
async function editProdotto(p, sezione, lista) {
  const nuovo = !p; p = p || { sezione, nome: "", categoria: sezione === "fattoria" ? (lista[0]?.categoria || "") : null, formato: "", unita: "pezzi", breve: "", storia: "", foto: null, mesi: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], disponibile: true, visibile: true, richiedibile: sezione !== "allevamento" };
  const fattoria = sezione === "fattoria", collab = sezione === "collaborazioni", alleva = sezione === "allevamento" || collab;
  const foto = collab ? multiFoto([p.foto, ...(p.foto_extra || [])].filter(Boolean)) : fotoPicker(p.foto, alleva ? "Foto" : "Foto del prodotto");
  const cats = [...new Set(lista.map((x) => x.categoria).filter(Boolean))];
  const f = {
    nome: h("input", { value: p.nome, required: true, maxLength: 80, placeholder: collab ? "Es. Intervista su Il Secolo XIX" : alleva ? "Es. Le capre camosciate" : "Es. Robiola di capra" }),
    link: h("input", { type: "url", value: p.link || "", maxLength: 400, placeholder: "https://… (articolo, video, pagina del collaboratore)" }),
    categoria: h("input", { value: p.categoria || "", maxLength: 60, list: "gz-cats" }),
    formato: h("input", { value: p.formato || "", maxLength: 80, placeholder: "Es. vasetto da 200 g" }),
    unita: h("select", {}, UNITA.map((u) => h("option", { value: u, selected: (p.unita || "pezzi") === u }, u))),
    breve: h("input", { value: p.breve || "", maxLength: 140, placeholder: collab ? "Es. «Dicembre 2026 · con la cantina Rossi»" : alleva ? "Una riga, es. «Sono nate a marzo»" : "Una riga che si legge sulla scheda" }),
    storia: h("textarea", { rows: 4, maxLength: 1500 }, p.storia || ""),
  };
  const mesi = new Set(p.mesi || []); const mesiBox = h("div", { class: "seg mesi" });
  const drawMesi = () => mesiBox.replaceChildren(...MESI.map((m, i) => h("button", { type: "button", class: mesi.has(i + 1) ? "on" : "", "aria-pressed": mesi.has(i + 1) ? "true" : "false", onclick: () => { mesi.has(i + 1) ? mesi.delete(i + 1) : mesi.add(i + 1); drawMesi(); } }, m.slice(0, 3))), h("button", { type: "button", class: "tutto", onclick: () => { if (mesi.size === 12) mesi.clear(); else for (let i = 1; i <= 12; i++) mesi.add(i); drawMesi(); } }, mesi.size === 12 ? "Nessuno" : "Tutto l’anno")); drawMesi();
  const sw = (val, label, hint) => { const i = h("input", { type: "checkbox", checked: val }); return { i, el: h("label", { class: "sw" }, i, h("span", { class: "sw-ui", "aria-hidden": "true" }), h("span", {}, h("b", {}, label), hint ? h("small", {}, hint) : null)) }; };
  const disp = sw(p.disponibile !== false, "Disponibile", "Spento: sul sito compare «Al momento non disponibile» e non si può chiedere");
  const vis = sw(p.visibile !== false, "Visibile sul sito", "Spento: resta qui, ma sul sito non si vede");
  const rich = sw(p.richiedibile !== false, "Si può aggiungere alle richieste", "Il cliente lo trova tra i prodotti da chiedere");
  const err = h("p", { class: "err", role: "alert" }), save = h("button", { class: "btn pri", type: "submit" }, nuovo ? "Pubblica" : "Salva e pubblica");
  const chiudi = () => { closeLayer(); route(); };
  // Per un elemento già pubblicato, «Visibile» e «Disponibile» valgono subito
  if (!nuovo) for (const [k, s, on, off] of [["visibile", vis, "Visibile sul sito!", "Nascosto dal sito"], ["disponibile", disp, "Di nuovo disponibile!", "«Al momento non disponibile»"]]) {
    s.i.onchange = async () => { const v = s.i.checked; s.i.disabled = true; err.textContent = "";
      const { error } = await sb.from("gz_products").update({ [k]: v }).eq("id", p.id);
      if (error) { s.i.checked = !v; err.textContent = "Non riuscito: " + error.message; logErr(k + " prodotto", error.message); } else { p[k] = v; festa(v, v ? on : off); }
      s.i.disabled = false; };
    s.el.querySelector("small").textContent += " · Vale subito.";
  }
  const form = h("form", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": nuovo ? "Nuovo" : p.nome, onsubmit: async (ev) => {
    ev.preventDefault(); err.textContent = "";
    const row = { sezione, nome: f.nome.value.trim(), breve: f.breve.value.trim() || null, storia: f.storia.value.trim() || null, visibile: vis.i.checked, disponibile: alleva ? true : disp.i.checked, richiedibile: alleva ? false : fattoria ? true : rich.i.checked };
    if (fattoria) Object.assign(row, { categoria: f.categoria.value.trim() || "Altri prodotti", formato: f.formato.value.trim() || null, unita: f.unita.value, mesi: [...mesi].sort((a, b) => a - b) });
    if (collab) { const l = f.link.value.trim(); if (l && !/^https?:\/\/\S+\.\S+/.test(l)) return (err.textContent = "Il link deve iniziare con https://"); row.link = l || null; }
    if (sezione === "mercato") Object.assign(row, { formato: f.formato.value.trim() || null, unita: f.unita.value });
    if (row.nome.length < 2) return (err.textContent = "Scrivi il titolo.");
    if (fattoria && !row.mesi.length) return (err.textContent = "Scegli almeno un mese in cui c’è.");
    const cambi = nuovo ? [`Nuovo in «${NOMI_SEZ[sezione]}»: ${row.nome}`] : [row.nome !== p.nome ? `Titolo: «${p.nome}» → «${row.nome}»` : null, foto.cambiata() ? "Foto cambiata" : null, (row.breve || "") !== (p.breve || "") || (row.storia || "") !== (p.storia || "") ? "Testo cambiato" : null, !alleva && row.disponibile !== (p.disponibile !== false) ? (row.disponibile ? "Torna disponibile" : "Diventa «Al momento non disponibile»") : null, row.visibile !== (p.visibile !== false) ? (row.visibile ? "Torna visibile sul sito" : "Nascosto dal sito") : null].filter(Boolean);
    if (!(await conferma(nuovo ? "Pubblico sul sito:" : `Salvo le modifiche a «${p.nome}» e le pubblico sul sito.`, cambi.length ? cambi : ["Nessun cambiamento importante"]))) return;
    save.disabled = true; save.textContent = "Pubblico…";
    try {
      if (collab) { const arr = await foto.valori(sezione); row.foto = arr[0] || null; row.foto_extra = arr.slice(1); } else row.foto = await foto.valore(sezione);
      if (nuovo) { row.id = `${slug(row.nome)}-${Date.now().toString(36).slice(-4)}`; row.ordine = (Math.max(0, ...lista.map((x) => x.ordine || 0)) + 10); }
      const { error } = nuovo ? await sb.from("gz_products").insert(row) : await sb.from("gz_products").update(row).eq("id", p.id);
      if (error) throw error;
      if (collab) foto.tolte().forEach(togliFoto); else if (!nuovo && foto.cambiata() && p.foto && p.foto !== row.foto) togliFoto(p.foto);
      toast(nuovo ? "Pubblicato sul sito" : "Modifiche pubblicate"); chiudi();
    } catch (x) { err.textContent = x.message || "Non salvato, riprova."; save.disabled = false; save.textContent = nuovo ? "Pubblica" : "Salva e pubblica"; }
  } },
    h("div", { class: "panel-head" }, h("h2", {}, nuovo ? (collab ? "Nuova collaborazione" : alleva ? "Nuova scheda" : "Nuovo prodotto") : p.nome), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: chiudi }, "×")),
    h("p", { class: "hint" }, `In «${NOMI_SEZ[sezione]}»`),
    foto.el,
    h("label", { class: "field" }, h("span", {}, "Titolo"), f.nome),
    fattoria ? h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Categoria"), f.categoria, h("datalist", { id: "gz-cats" }, cats.map((c) => h("option", { value: c })))), h("label", { class: "field" }, h("span", {}, "Formato"), f.formato)) : null,
    sezione === "mercato" ? h("label", { class: "field" }, h("span", {}, "Formato (facoltativo)"), f.formato) : null,
    !alleva ? h("label", { class: "field" }, h("span", {}, "Si chiede a"), f.unita) : null,
    h("label", { class: "field" }, h("span", {}, alleva ? "Sottotitolo (facoltativo)" : "Descrizione breve"), f.breve),
    collab ? h("label", { class: "field" }, h("span", {}, "Link all’articolo o all’intervista (facoltativo)"), f.link) : null,
    h("label", { class: "field" }, h("span", {}, alleva ? "Descrizione" : "Descrizione lunga (nella scheda)"), f.storia),
    fattoria ? h("div", { class: "field" }, h("span", {}, "Mesi in cui c’è"), mesiBox) : null,
    h("div", { class: "sws" }, !alleva ? disp.el : null, sezione === "mercato" ? rich.el : null, vis.el),
    err, h("div", { class: "btns" }, save, !nuovo ? h("button", { class: "btn danger ghost", type: "button", onclick: async () => {
      if (!(await conferma(`Elimino «${p.nome}» dal sito.`, ["Non si potrà recuperare.", p.foto && /\/sito\//.test(p.foto) ? "Anche la sua foto viene cancellata." : null], "Sì, elimina"))) return;
      const { error } = await sb.from("gz_products").delete().eq("id", p.id); if (error) return toast("Non eliminato, riprova"); [p.foto, ...(p.foto_extra || [])].forEach(togliFoto); toast("Eliminato dal sito"); chiudi(); } }, "Elimina") : null));
  layer(form);
}
function albumCard(album) {
  let ordine = album.slice(), cambiato = false;
  const grid = h("div", { class: "al-grid" }), salvaOrd = h("button", { class: "btn pri", hidden: true, onclick: async () => {
    if (!(await conferma("Pubblico il nuovo ordine delle foto «In fattoria».", ordine.map((a, i) => `${i + 1}. ${a.didascalia || "foto senza didascalia"}`)))) return;
    for (const [i, a] of ordine.entries()) await sb.from("gz_album").update({ ordine: (i + 1) * 10 }).eq("id", a.id);
    toast("Ordine pubblicato"); route(); } }, "Pubblica il nuovo ordine");
  const sposta = (i, d) => { const j = i + d; if (j < 0 || j >= ordine.length) return; [ordine[i], ordine[j]] = [ordine[j], ordine[i]]; cambiato = true; draw(); };
  const draw = () => { salvaOrd.hidden = !cambiato; grid.replaceChildren(...ordine.map((a, i) => h("figure", { class: "al-item" }, h("button", { type: "button", class: "al-pic", onclick: () => editAlbum(a), "aria-label": "Modifica la foto " + (a.didascalia || "") }, h("img", { src: fotoSrc(a.foto), alt: "", loading: "lazy" })),
    h("figcaption", {}, a.didascalia || h("i", {}, "senza didascalia")), h("div", { class: "al-mv" }, h("button", { type: "button", "aria-label": "Sposta prima", disabled: !i, onclick: () => sposta(i, -1) }, "←"), h("button", { type: "button", "aria-label": "Sposta dopo", disabled: i === ordine.length - 1, onclick: () => sposta(i, 1) }, "→"))))); };
  draw();
  const multi = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: async () => {
    const files = [...multi.files].filter((f) => /^image\//.test(f.type)); multi.value = ""; if (!files.length) return;
    if (!(await conferma(`Aggiungo ${files.length} ${files.length === 1 ? "foto" : "foto"} a «In fattoria» e le pubblico sul sito.`, files.map((f) => f.name)))) return;
    toast("Carico le foto…"); let n = 0, base = Math.max(0, ...album.map((a) => a.ordine || 0));
    for (const f of files) { try { const url = await caricaFoto(f, "album"); base += 10; const { error } = await sb.from("gz_album").insert({ foto: url, ordine: base }); if (!error) n++; } catch (x) { toast(x.message); } }
    toast(`${n} foto pubblicate`); route(); } });
  return h("section", { class: "card" }, h("div", { class: "sec-head" }, h("div", {}, h("h2", {}, "Foto «In fattoria»"), h("p", { class: "hint" }, "Tocca una foto per cambiarla, scrivere la didascalia o eliminarla. Con le frecce cambi l’ordine.")), h("button", { class: "btn pri", onclick: () => multi.click() }, "+ Aggiungi foto"), multi), grid, salvaOrd);
}
function editAlbum(a) {
  const foto = fotoPicker(a.foto, "Foto"), did = h("input", { value: a.didascalia || "", maxLength: 80, placeholder: "Es. Al pascolo, la sera" }), alt = h("input", { value: a.alt || "", maxLength: 160, placeholder: "Cosa si vede, per chi non vede la foto" });
  const err = h("p", { class: "err", role: "alert" }), save = h("button", { class: "btn pri", type: "submit" }, "Salva e pubblica"); const chiudi = () => { closeLayer(); route(); };
  layer(h("form", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": "Foto in fattoria", onsubmit: async (ev) => {
    ev.preventDefault(); if (!foto.cambiata() && did.value.trim() === (a.didascalia || "") && alt.value.trim() === (a.alt || "")) return chiudi();
    if (!(await conferma("Pubblico la foto modificata in «In fattoria».", [foto.cambiata() ? "Foto cambiata" : null, did.value.trim() !== (a.didascalia || "") ? `Didascalia: «${did.value.trim() || "nessuna"}»` : null]))) return;
    save.disabled = true; try { const url = await foto.valore("album"); if (!url) throw new Error("Scegli una foto: una foto dell’album non può restare vuota."); const { error } = await sb.from("gz_album").update({ foto: url, didascalia: did.value.trim() || null, alt: alt.value.trim() || null }).eq("id", a.id); if (error) throw error; if (url !== a.foto) togliFoto(a.foto); toast("Foto pubblicata"); chiudi(); } catch (x) { err.textContent = x.message; save.disabled = false; } } },
    h("div", { class: "panel-head" }, h("h2", {}, "Foto «In fattoria»"), h("button", { class: "x", type: "button", "aria-label": "Chiudi", onclick: chiudi }, "×")),
    foto.el, h("label", { class: "field" }, h("span", {}, "Didascalia"), did), h("label", { class: "field" }, h("span", {}, "Descrizione per chi non vede (facoltativa)"), alt), err,
    h("div", { class: "btns" }, save, h("button", { class: "btn danger ghost", type: "button", onclick: async () => { if (!(await conferma("Elimino questa foto da «In fattoria».", ["Non si potrà recuperare."], "Sì, elimina"))) return; const { error } = await sb.from("gz_album").delete().eq("id", a.id); if (error) return toast("Non eliminata"); togliFoto(a.foto); toast("Foto eliminata"); chiudi(); } }, "Elimina foto"))));
}
async function sitoSezione(body, sez, items, val, openId) {
  const merc = sez === "mercato", collab = sez === "collaborazioni";
  const vis = h("input", { type: "checkbox", checked: !!val.visibile, onchange: async () => {
    // Il pulsante di visualizzazione pubblica subito, senza «Salva»
    err.textContent = ""; const on = vis.checked;
    if (merc && on && !(val.nome || "").trim()) { vis.checked = false; return (err.textContent = "Prima scrivi il nome del mercato e premi «Salva e pubblica», poi accendi la sezione."); }
    vis.disabled = true;
    try { const { data: cur } = await sb.from("gz_site").select("value").eq("name", sez).maybeSingle();
      const nv = { ...(cur?.value || val), visibile: on }; const { error } = await sb.from("gz_site").upsert({ name: sez, value: nv }); if (error) throw error;
      val.visibile = on; festa(on, on ? (merc ? "Mercato visibile nella home!" : collab ? "Collaborazioni visibili sul sito!" : "Allevamento visibile sul sito!") : (merc ? "Mercato nascosto" : collab ? "Collaborazioni nascoste" : "Allevamento nascosto")); }
    catch (x) { vis.checked = !on; err.textContent = "Non riuscito: " + (x.message || "riprova"); logErr("visibilità " + sez, x.message); }
    vis.disabled = false; } });
  const f = merc ? { nome: h("input", { value: val.nome || "", maxLength: 80, placeholder: "Es. Mercato contadino di Novi Ligure" }), data: h("input", { type: "date", value: val.data || "" }), orario: h("input", { value: val.orario || "", maxLength: 40, placeholder: "Es. dalle 8 alle 13" }), indirizzo: h("input", { id: "merc-addr", value: val.indirizzo || "", maxLength: 160, placeholder: "Piazza, via, paese" }), intro: h("textarea", { rows: 3, maxLength: 600 }, val.intro || "") }
    : { titolo: h("input", { value: val.titolo || (collab ? "Collaborazioni e interviste" : "Allevamento"), maxLength: 60 }), intro: h("textarea", { rows: 3, maxLength: 800 }, val.intro || "") };
  const logo = merc ? fotoPicker(val.logo, "Logo del mercato") : null;
  const err = h("p", { class: "err", role: "alert" }), save = h("button", { class: "btn pri", type: "submit" }, "Salva e pubblica");
  const form = h("form", { class: "card", onsubmit: async (ev) => {
    ev.preventDefault(); err.textContent = "";
    const nv = { ...val, visibile: vis.checked, intro: f.intro.value.trim() };
    if (merc) Object.assign(nv, { nome: f.nome.value.trim(), data: f.data.value, orario: f.orario.value.trim(), indirizzo: f.indirizzo.value.trim() }); else nv.titolo = f.titolo.value.trim() || (collab ? "Collaborazioni e interviste" : "Allevamento");
    if (merc && nv.visibile && !nv.nome) return (err.textContent = "Scrivi il nome del mercato prima di mostrarlo sul sito.");
    const righe = [nv.visibile !== !!val.visibile ? (nv.visibile ? (merc ? "La sezione Mercato compare nella home" : collab ? "Il tasto «Collaborazioni» compare in alto a destra" : "Il tasto «L’allevamento» compare accanto a «Prodotti»") : "La sezione viene nascosta dal sito") : nv.visibile ? "Resta visibile sul sito" : "Resta nascosta dal sito",
      merc ? [nv.nome, dataLungaIso(nv.data), nv.orario, nv.indirizzo].filter(Boolean).join(" · ") : nv.titolo, logo?.cambiata() ? "Logo cambiato" : null];
    if (!(await conferma(`Salvo e pubblico «${NOMI_SEZ[sez]}».`, righe))) return;
    save.disabled = true;
    try { if (merc) { nv.logo = await logo.valore("mercato"); if (logo.cambiata() && val.logo && val.logo !== nv.logo) togliFoto(val.logo); }
      const { error } = await sb.from("gz_site").upsert({ name: sez, value: nv }); if (error) throw error; toast("Pubblicato"); route(); }
    catch (x) { err.textContent = x.message || "Non salvato"; save.disabled = false; }
  } },
    h("h2", {}, merc ? "Il mercato" : collab ? "La pagina Collaborazioni e interviste" : "La pagina Allevamento"),
    h("label", { class: "sw big" }, vis, h("span", { class: "sw-ui", "aria-hidden": "true" }), h("span", {}, h("b", {}, merc ? "Mostra la sezione Mercato nella home" : collab ? "Mostra il tasto «Collaborazioni» sul sito" : "Mostra il tasto «L’allevamento» sul sito"), h("small", {}, (merc ? "Compare tra «Chi sono» e «Scrivimi»." : collab ? "Compare in alto a destra, tra i pulsanti, e apre la pagina con collaborazioni e interviste." : "Compare accanto a «Prodotti» e apre la pagina con le foto.") + " Vale subito, senza premere «Salva»."))),
    merc ? [logo.el, h("label", { class: "field" }, h("span", {}, "Nome del mercato"), f.nome), h("div", { class: "two" }, h("label", { class: "field" }, h("span", {}, "Data"), f.data), h("label", { class: "field" }, h("span", {}, "Orario"), f.orario)),
      h("div", { class: "field" }, h("label", { for: "merc-addr" }, "Indirizzo"), autoAddr(f.indirizzo))] : h("label", { class: "field" }, h("span", {}, "Titolo della pagina"), f.titolo),
    h("label", { class: "field" }, h("span", {}, merc ? "Due righe per i clienti (facoltative)" : "Introduzione (facoltativa)"), f.intro), err, h("div", { class: "btns" }, save));
  body.append(form,
    h("section", { class: "card" }, h("div", { class: "sec-head" }, h("div", {}, h("h2", {}, merc ? "Prodotti al mercato" : collab ? "Collaborazioni e interviste" : "Le schede"), h("p", { class: "hint" }, merc ? "Foto, titolo e testo. Puoi decidere se si possono aggiungere alle richieste." : collab ? "Per ognuna: titolo, sottotitolo, descrizione, una o più foto e, se c’è, il link all’articolo." : "Foto, titolo e descrizione degli animali.")), h("button", { class: "btn pri", onclick: () => editProdotto(null, sez, items) }, merc ? "+ Nuovo prodotto" : collab ? "+ Nuova collaborazione" : "+ Nuova scheda")),
      items.length ? h("div", { class: "pr-grid" }, items.map((p) => tile(p, items))) : h("p", { class: "hint" }, merc ? "Ancora nessun prodotto: aggiungi il primo con la foto." : collab ? "Ancora nessuna collaborazione: aggiungi la prima." : "Ancora nessuna scheda: aggiungi la prima con la foto.")));
  if (openId) { const p = items.find((x) => x.id === openId); if (p) editProdotto(p, sez, items); }
}
const dataLungaIso = (d) => d ? new Date(d + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) : "";

// ================= Festa: conferma visiva quando si accende/spegne qualcosa sul sito =================
function applauso() { try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = festa.ac ||= new A(); if (c.state === "suspended") c.resume();
  const len = c.sampleRate * 0.06, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  for (let k = 0; k < 14; k++) { const t = c.currentTime + k * 0.07 + Math.random() * 0.04, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = "bandpass"; f.frequency.value = 1100 + Math.random() * 900; f.Q.value = 0.8; g.gain.value = 0.35 * (1 - k / 16); src.connect(f).connect(g).connect(c.destination); src.start(t); } } catch (e) {} }
function festa(on, testo) {
  const ridotto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelector(".festa")?.remove();
  const cv = h("canvas", { class: "festa-cv" }), msg = h("div", { class: "festa-msg" + (on ? "" : " spento") }, h("span", { class: "festa-ico", "aria-hidden": "true" }, on ? "🎉" : "👏"), h("b", {}, testo), h("small", {}, on ? "I clienti lo vedono subito" : "Sparito dal sito, subito"));
  const box = h("div", { class: "festa", role: "status", "aria-live": "polite" }, cv, msg); document.body.append(box);
  applauso();
  if (navigator.vibrate) try { navigator.vibrate(on ? [30, 40, 30] : 25); } catch (e) {}
  setTimeout(() => box.classList.add("via"), 1900); setTimeout(() => box.remove(), 2400);
  if (ridotto) return;
  const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio, x = cv.getContext("2d"), dpr = devicePixelRatio;
  const col = on ? ["#e8b04a", "#7a9a3a", "#c0562b", "#f4e3b5", "#4f6b2a", "#d98c2b"] : ["#b9b2a3", "#8c8576", "#d8d1c2"];
  const P = Array.from({ length: on ? 140 : 50 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .2, y: H * .55, vx: (Math.random() - .5) * 22 * dpr, vy: (-Math.random() * 26 - 10) * dpr, r: (4 + Math.random() * 6) * dpr, a: Math.random() * 6, va: (Math.random() - .5) * .4, c: col[Math.random() * col.length | 0], q: Math.random() < .5 }));
  const t0 = performance.now(); (function f(t) { const k = (t - t0) / 2200; if (k > 1 || !box.isConnected) return; x.clearRect(0, 0, W, H); x.globalAlpha = Math.min(1, (1 - k) * 2);
    for (const p of P) { p.vy += .9 * dpr; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c;
      if (p.q) x.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); else { x.beginPath(); x.arc(0, 0, p.r / 1.6, 0, 7); x.fill(); } x.restore(); }
    requestAnimationFrame(f); })(t0);
}

// ================= Tecnico: errori e controlli =================
function logErr(msg, det) { try { sb.rpc("gz_log_error", { p_dove: "admin", p_pagina: location.hash, p_msg: String(msg).slice(0, 500), p_det: String(det || "").slice(0, 2000), p_browser: navigator.userAgent.slice(0, 200), p_sid: (me?.username || "?") + "-" + (sessionStorage.gzs ||= Math.random().toString(36).slice(2)) }).then(() => {}, () => {}); } catch (e) {} }
addEventListener("error", (e) => { if (e.message) logErr(e.message, `${e.filename || ""}:${e.lineno || ""} ${e.error?.stack || ""}`); });
addEventListener("unhandledrejection", (e) => logErr("Promise: " + (e.reason?.message || e.reason), e.reason?.stack));
async function tecnicoCard() {
  const box = h("section", { class: "card" }, h("h2", {}, "Controllo tecnico"), h("p", { class: "hint" }, "Controllo in corso…"));
  (async () => {
    const t0 = performance.now();
    const [er, pr, al, rq, si, fat] = await Promise.all([
      sb.from("gz_errors").select("*").order("created_at", { ascending: false }).limit(200),
      sb.from("gz_products").select("id, sezione, foto, disponibile, visibile"),
      sb.from("gz_album").select("id", { count: "exact", head: true }),
      sb.from("gz_requests").select("created_at").order("created_at", { ascending: false }).limit(1),
      api("status").catch((e) => ({ errore: e.message })),
      sb.from("gz_settings").select("value").eq("name", "fattoria").maybeSingle()]);
    const ms = Math.round(performance.now() - t0), prods = pr.data || [], errs = er.data || [];
    const ck = (ok, testo, nota) => h("li", { class: ok ? "ok" : "ko" }, h("b", {}, ok ? "✓" : "!"), h("span", {}, testo, nota ? h("small", {}, nota) : null));
    const senzaFoto = prods.filter((p) => !p.foto).length;
    const gruppi = {}; errs.forEach((e) => { const k = (e.dove || "") + "|" + e.messaggio; (gruppi[k] ||= { ...e, n: 0, ultimo: e.created_at }).n++; });
    const lista = Object.values(gruppi).sort((a, b) => new Date(b.ultimo) - new Date(a.ultimo));
    box.replaceChildren(h("h2", {}, "Controllo tecnico"),
      h("ul", { class: "checks" },
        ck(!er.error && !pr.error, `Database raggiungibile (${ms} ms)`),
        ck(prods.length > 0, `${prods.length} prodotti sul sito`, `${prods.filter((p) => p.sezione === "fattoria").length} in home · ${prods.filter((p) => p.sezione === "mercato").length} al mercato · ${prods.filter((p) => p.sezione === "allevamento").length} allevamento`),
        ck(!senzaFoto, senzaFoto ? `${senzaFoto} prodotti senza foto` : "Tutti i prodotti hanno la foto"),
        ck((al.count || 0) > 0, `${al.count || 0} foto in «In fattoria»`),
        ck(!!fat.data?.value?.lat && (fat.data.value.indirizzo || "").length > 15, "Indirizzo della fattoria per le distanze", fat.data?.value?.indirizzo ? `Ora: «${fat.data.value.indirizzo}»${(fat.data.value.indirizzo || "").length <= 15 ? " — troppo generico, km e tempi partono da lì" : ""}` : "Non impostato"),
        ck(!si.errore, si.errore ? "Funzione del server: non risponde" : "Funzione del server attiva", si.errore || `${si.devices || 0} dispositivi con le notifiche · e-mail ${si.mail ? "attive" : "non configurate"}`),
        ck(true, rq.data?.[0] ? "Ultima richiesta ricevuta " + ago(rq.data[0].created_at) : "Nessuna richiesta ancora")),
      h("div", { class: "sec-head" }, h("h3", { class: "sec-t" }, `Errori degli ultimi 90 giorni (${errs.length})`), errs.length ? h("button", { class: "btn sm ghost", onclick: async () => { if (!(await conferma("Segno tutti gli errori come risolti (li cancello dal registro).", [], "Sì, cancella"))) return; await sb.from("gz_errors").delete().gte("id", 0); toast("Registro svuotato"); route(); } }, "Segna tutti risolti") : null),
      lista.length ? h("ul", { class: "errs" }, lista.slice(0, 40).map((e) => h("li", {}, h("details", {}, h("summary", {}, h("span", { class: "pill" + (e.dove === "admin" ? " warn" : "") }, e.dove === "admin" ? "Area admin" : e.dove === "server" ? "Server" : "Sito"), h("b", {}, e.messaggio), h("small", {}, `${e.n > 1 ? e.n + " volte · " : ""}ultima ${ago(e.ultimo)} · ${e.pagina || ""}`)),
        h("pre", {}, [e.dettaglio, e.browser].filter(Boolean).join("\n\n")))))) : h("p", { class: "hint" }, "Nessun errore registrato: tutto liscio."));
  })().catch((e) => box.replaceChildren(h("h2", {}, "Controllo tecnico"), h("p", { class: "err" }, "Controllo non riuscito: " + e.message)));
  return box;
}
