// La Graziosa — richieste dal sito, primo accesso, notifiche push, e-mail e promemoria dell'agenda
// azioni: pubkey | request (pubblica) | claim (primo accesso) | test | reply | status | cron (ogni minuto, con token)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const DOMAIN = "lagraziosa.app"; // gli utenti accedono col nome utente: nome@lagraziosa.app è solo interno
const ADMIN_URL = "/admin/";

async function secret(name: string) { const { data } = await admin.from("gz_secrets").select("value").eq("name", name).maybeSingle(); return data?.value as string | undefined; }
async function vapid() {
  let pub = await secret("vapid_public"), priv = await secret("vapid_private");
  if (!pub || !priv) { const k = webpush.generateVAPIDKeys(); await admin.from("gz_secrets").upsert([{ name: "vapid_public", value: k.publicKey }, { name: "vapid_private", value: k.privateKey }]); pub = k.publicKey; priv = k.privateKey; }
  webpush.setVapidDetails("mailto:infomyvikon@gmail.com", pub, priv); return pub;
}
type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
async function push(subs: Sub[], payload: Record<string, unknown>) {
  await vapid(); let ok = 0;
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600, urgency: "high" }); ok++; await admin.from("gz_push_subs").update({ last_ok_at: new Date().toISOString() }).eq("id", s.id); }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await admin.from("gz_push_subs").delete().eq("id", s.id); console.error("push", c, (e as Error).message); }
  }
  return ok;
}
async function allSubs() { const { data } = await admin.from("gz_push_subs").select("*"); return (data || []) as Sub[]; }

// e-mail con Resend (facoltativa: serve la chiave "resend_key" in gz_secrets)
async function mail(to: string[], subject: string, text: string, replyTo?: string) {
  const key = await secret("resend_key"); if (!key || !to.length) return false;
  const from = (await secret("mail_from")) || "La Graziosa <onboarding@resend.dev>";
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to, subject, text, reply_to: replyTo || undefined }) });
  if (!r.ok) console.error("mail", r.status, await r.text()); return r.ok;
}
const clean = (v: unknown, n = 300) => String(v ?? "").replace(/[\u0000-\u0008\u000B-\u001F]/g, "").trim().slice(0, n);
const fmt = (iso: string) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const before = (m: number) => m === 0 ? "adesso" : m < 60 ? `tra ${m} min` : m < 1440 ? `tra ${Math.round(m / 60)} h` : m === 1440 ? "domani" : `tra ${Math.round(m / 1440)} giorni`;

// distanza e tempi dalla fattoria (OSRM, strade di OpenStreetMap). Auto: traffico e parcheggio; moto: più agile.
async function routeFromFarm(lat: number, lon: number) {
  const { data } = await admin.from("gz_settings").select("value").eq("name", "fattoria").maybeSingle();
  const f = data?.value as { lat?: number; lon?: number } | undefined; if (!f?.lat || !f?.lon) return null;
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${f.lon},${f.lat};${lon},${lat}?overview=false`, { signal: c.signal }); clearTimeout(t);
    if (!r.ok) return null; const j = await r.json(); const x = j.routes?.[0]; if (!x) return null; const min = x.duration / 60;
    return { distanza_km: Math.round(x.distance / 100) / 10, tempo_auto_min: Math.max(1, Math.round(min * 1.1 + 2)), tempo_moto_min: Math.max(1, Math.round(min * 1.0 + 1)) };
  } catch (_) { return null; }
}
const viaggio = (q: Record<string, any>) => q.distanza_km != null ? `${String(q.distanza_km).replace(".", ",")} km · auto ${q.tempo_auto_min} min · moto ${q.tempo_moto_min} min` : "";
function requestText(q: Record<string, any>) {
  const items = (q.items || []).map((i: any) => `• ${i.qty} × ${i.nome}${i.formato ? " (" + i.formato + ")" : ""}`).join("\n");
  return `${items ? "Nuova richiesta dal sito" : "Nuovo messaggio dal sito"}\n\n${items || "«" + (q.note || "") + "»"}\n\nZona: ${q.zona_nome || "-"}\nIndirizzo: ${q.indirizzo || "-"}\n${q.distanza_km != null ? "Distanza: " + viaggio(q) + "\n" : ""}${q.quando ? "Quando: " + q.quando + "\n" : ""}\nNome: ${q.nome}\nTelefono: ${q.telefono || "-"}\nE-mail: ${q.email || "-"}\n${q.note ? "Note: " + q.note + "\n" : ""}\nApri l'app per rispondere.`;
}
async function notifyRequest(id: string) {
  const { data: q } = await admin.from("gz_requests").update({ notified_at: new Date().toISOString() }).eq("id", id).is("notified_at", null).select("*").maybeSingle();
  if (!q) return 0;
  const n = (q.items || []).reduce((a: number, i: any) => a + (i.qty || 0), 0);
  const dom = !n;
  const sent = await push(await allSubs(), { title: dom ? `💬 Messaggio da ${q.nome}` : `🧺 Nuova richiesta da ${q.nome}`, body: dom ? `${String(q.note || "").slice(0, 110)}${q.distanza_km != null ? " · " + viaggio(q) : ""}` : `${n} prodott${n === 1 ? "o" : "i"} · ${q.distanza_km != null ? viaggio(q) : q.zona_nome || "zona da definire"}`, url: `${ADMIN_URL}#richieste/${q.id}`, tag: "req-" + q.id });
  const to = ((await secret("notify_emails")) || "").split(",").map((s) => s.trim()).filter(Boolean);
  await mail(to, dom ? `Nuovo messaggio da ${q.nome}` : `Nuova richiesta da ${q.nome}`, requestText(q), q.email || undefined);
  return sent;
}
async function staffFromJwt(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(jwt); if (!u?.user) return null;
  const { data: st } = await admin.from("gz_staff").select("id, user_id, username, display_name, role").eq("user_id", u.user.id).maybeSingle();
  return st;
}
async function runCron() {
  const now = new Date().toISOString(), subs = await allSubs(); let sent = 0;
  const { data: due } = await admin.from("gz_reminders").select("id, minutes_before, gz_events(id, title, starts_at, place, done)").is("sent_at", null).lte("remind_at", now).gte("remind_at", new Date(Date.now() - 6 * 3600e3).toISOString()).limit(50);
  for (const r of due || []) {
    await admin.from("gz_reminders").update({ sent_at: now }).eq("id", r.id);
    const a = (r as any).gz_events; if (!a || a.done) continue;
    sent += await push(subs, { title: `⏰ ${a.title}`, body: `${before(r.minutes_before)} · ${fmt(a.starts_at)}${a.place ? " · " + a.place : ""}`, url: `${ADMIN_URL}#agenda/${a.id}`, tag: "rem-" + r.id });
  }
  await admin.from("gz_reminders").update({ sent_at: now }).is("sent_at", null).lt("remind_at", new Date(Date.now() - 6 * 3600e3).toISOString());
  const { data: reqs } = await admin.from("gz_requests").select("id").is("notified_at", null).limit(20);
  for (const q of reqs || []) sent += await notifyRequest(q.id);
  return { reminders: (due || []).length, requests: (reqs || []).length, sent };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    if (action === "pubkey") return json({ key: await vapid() });

    if (action === "request") { // dal sito pubblico
      if (body.sito) return json({ ok: true }); // campo trappola per i robot
      const items = (Array.isArray(body.items) ? body.items : []).slice(0, 30).map((i: any) => ({ id: clean(i.id, 60), nome: clean(i.nome, 80), formato: clean(i.formato, 80), unita: clean(i.unita, 30), qty: Math.max(1, Math.min(50, Number(i.qty) || 1)) })).filter((i: any) => i.nome);
      const q = { nome: clean(body.nome, 80), telefono: clean(body.telefono, 40), email: clean(body.email, 120).toLowerCase(), zona_id: clean(body.zona_id, 40), zona_nome: clean(body.zona_nome, 120), indirizzo: clean(body.indirizzo, 300), quando: clean(body.quando, 200), note: clean(body.note, 1000), items, privacy_ok: !!body.privacy };
      const tipo = items.length ? "richiesta" : "domanda";
      if (q.nome.length < 2 || !q.privacy_ok || (!q.telefono && !q.email)) return json({ error: "DATI_MANCANTI" }, 400);
      if (tipo === "domanda" && q.note.length < 3) return json({ error: "DATI_MANCANTI" }, 400);
      const lat = Number(body.lat), lon = Number(body.lon), geo: Record<string, unknown> = {};
      if (body.lat != null && body.lon != null && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
        Object.assign(geo, { lat, lon, indirizzo_norm: clean(body.indirizzo_norm, 300) || null, geo_status: "ok" });
        const rt = await routeFromFarm(lat, lon); if (rt) Object.assign(geo, rt); else geo.geo_status = "senza_percorso";
      }
      if (q.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.email)) q.email = "";
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "";
      const ipHash = ip ? Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "graziosa")))).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("") : null;
      if (ipHash) { const { count } = await admin.from("gz_requests").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 15 * 60e3).toISOString()); if ((count || 0) >= 5) return json({ error: "TROPPE_RICHIESTE" }, 429); }
      const { data, error } = await admin.from("gz_requests").insert({ ...q, indirizzo: q.indirizzo || null, tipo, ...geo, ip_hash: ipHash }).select("id").single();
      if (error) throw error;
      await notifyRequest(data.id);
      if (q.email) await mail([q.email], tipo === "domanda" ? "Abbiamo ricevuto il tuo messaggio — La Graziosa" : "Abbiamo ricevuto la tua richiesta — La Graziosa", tipo === "domanda" ? `Ciao ${q.nome},\n\nil tuo messaggio è arrivato. Ti rispondo al più presto.\n\n«${q.note}»\n\nA presto,\nLa Graziosa` : `Ciao ${q.nome},\n\nla tua richiesta è arrivata. Ti rispondo al più presto con disponibilità, prezzo e giorno della consegna.\n\n${items.map((i: any) => `• ${i.qty} × ${i.nome}`).join("\n")}\n\nA presto,\nLa Graziosa`);
      return json({ ok: true, id: data.id });
    }

    if (action === "claim") { // primo accesso: chi ha il nome utente sceglie la propria password
      const username = clean(body.username, 40), password = String(body.password || "");
      if (password.length < 8) return json({ error: "PASSWORD_CORTA" }, 400);
      const { data: st } = await admin.from("gz_staff").select("id, user_id, username, reset_richiesto").ilike("username", username).maybeSingle();
      if (!st) return json({ error: "UTENTE_SCONOSCIUTO" }, 404);
      if (st.user_id && st.reset_richiesto) { // password azzerata dal Tecnico: si sceglie la nuova, l'account resta lo stesso
        const { data: upd } = await admin.from("gz_staff").update({ reset_richiesto: false, claimed_at: new Date().toISOString() }).eq("id", st.id).eq("reset_richiesto", true).select("id").maybeSingle();
        if (!upd) return json({ error: "GIA_ATTIVO" }, 409);
        const { error } = await admin.auth.admin.updateUserById(st.user_id, { password });
        if (error) { await admin.from("gz_staff").update({ reset_richiesto: true }).eq("id", st.id); throw error; }
        return json({ ok: true, email: `${st.username.toLowerCase()}@${DOMAIN}` });
      }
      if (st.user_id) return json({ error: "GIA_ATTIVO" }, 409);
      const { data: u, error } = await admin.auth.admin.createUser({ email: `${st.username.toLowerCase()}@${DOMAIN}`, password, email_confirm: true });
      if (error) throw error;
      const { data: upd } = await admin.from("gz_staff").update({ user_id: u.user.id, claimed_at: new Date().toISOString() }).eq("id", st.id).is("user_id", null).select("id").maybeSingle();
      if (!upd) { await admin.auth.admin.deleteUser(u.user.id); return json({ error: "GIA_ATTIVO" }, 409); }
      return json({ ok: true, email: `${st.username.toLowerCase()}@${DOMAIN}` });
    }

    if (action === "cron") {
      const tok = req.headers.get("x-cron-token"); if (!tok || tok !== (await secret("cron_token"))) return json({ error: "FORBIDDEN" }, 403);
      return json(await runCron());
    }

    const st = await staffFromJwt(req); if (!st) return json({ error: "UNAUTHORIZED" }, 401);
    if (action === "test") { const { data } = await admin.from("gz_push_subs").select("*").eq("user_id", st.user_id); const n = await push((data || []) as Sub[], { title: "🔔 Notifiche attive", body: `Ciao ${st.display_name}, le richieste arriveranno qui.`, url: ADMIN_URL, tag: "test" }); return json({ ok: true, sent: n }); }
    if (action === "status") { const [{ data: staff }, { count }] = await Promise.all([admin.from("gz_staff").select("username, display_name, role, claimed_at"), admin.from("gz_push_subs").select("id", { count: "exact", head: true })]); return json({ mail: !!(await secret("resend_key")), notify_emails: (await secret("notify_emails")) || "", staff, devices: count || 0 }); }
    if (action === "reply") { // risposta via e-mail al cliente, registrata nella richiesta
      const { data: q } = await admin.from("gz_requests").select("id, nome, email").eq("id", clean(body.id, 60)).maybeSingle();
      if (!q?.email) return json({ error: "NO_EMAIL" }, 400);
      const text = clean(body.text, 4000); if (text.length < 2) return json({ error: "VUOTO" }, 400);
      const ok = await mail([q.email], "La Graziosa — risposta alla tua richiesta", text);
      if (!ok) return json({ error: "MAIL_NON_CONFIGURATA" }, 400);
      await admin.from("gz_replies").insert({ request_id: q.id, author: st.user_id, author_name: st.display_name, canale: "email", body: text });
      return json({ ok: true });
    }
    return json({ error: "AZIONE" }, 400);
  } catch (e) { console.error(e); return json({ error: "ERRORE", detail: (e as Error).message }, 500); }
});
