// Genova Impianti — notifiche push sul cellulare
// azioni: pubkey (pubblica), test (utente staff), msg (nuovo messaggio interno, chiamata dal mittente), cron (ogni minuto con token)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function secret(name: string) {
  const { data } = await admin.from("idro_secrets").select("value").eq("name", name).maybeSingle();
  return data?.value as string | undefined;
}
async function vapid() {
  let pub = await secret("vapid_public"), priv = await secret("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await admin.from("idro_secrets").upsert([{ name: "vapid_public", value: k.publicKey }, { name: "vapid_private", value: k.privateKey }]);
    pub = k.publicKey; priv = k.privateKey;
  }
  webpush.setVapidDetails("mailto:genovaimpianti@libero.it", pub, priv);
  return pub;
}

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
async function sendTo(subs: Sub[], payload: Record<string, unknown>) {
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: "high" });
      ok++;
      await admin.from("idro_push_subs").update({ last_ok_at: new Date().toISOString() }).eq("id", s.id);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("idro_push_subs").delete().eq("id", s.id);
      console.error("push error", code, (e as Error).message);
    }
  }
  return ok;
}
const fmt = (iso: string) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const before = (m: number | null) => m == null ? "" : m === 0 ? "adesso" : m < 60 ? `tra ${m} min` : m < 1440 ? `tra ${Math.round(m / 60)} h` : m === 1440 ? "domani" : `tra ${Math.round(m / 1440)} giorni`;
const KIND_TXT: Record<string, string> = { foto: "📷 Foto", audio: "🎙 Messaggio vocale", video: "🎬 Video", file: "📎 File" };

// Notifica un messaggio a tutti i partecipanti tranne il mittente (una volta sola)
async function notifyMessage(id: string, subs: Sub[]) {
  const { data: m } = await admin.from("idro_messages").update({ notified_at: new Date().toISOString() }).eq("id", id).is("notified_at", null)
    .select("id, thread_id, sender, body, kind").maybeSingle();
  if (!m) return 0;
  const [{ data: th }, { data: staff }, { data: mem }] = await Promise.all([
    admin.from("idro_threads").select("id, kind, title").eq("id", m.thread_id).single(),
    admin.from("idro_staff").select("user_id, display_name, active"),
    admin.from("idro_thread_members").select("user_id").eq("thread_id", m.thread_id),
  ]);
  const active = (staff || []).filter((s) => s.active).map((s) => s.user_id);
  const targets = th?.kind === "team" ? active : (mem || []).map((x) => x.user_id).filter((u) => active.includes(u));
  const who = (staff || []).find((s) => s.user_id === m.sender)?.display_name || "Collega";
  const text = m.body ? String(m.body).slice(0, 140) : KIND_TXT[m.kind] || "Nuovo messaggio";
  const title = th?.kind === "diretto" ? `💬 ${who}` : `💬 ${who} · ${th?.title || "Team"}`;
  return await sendTo(subs.filter((s) => s.user_id !== m.sender && targets.includes(s.user_id)), { title, body: text, url: `/idraulica/admin/#messaggi/${m.thread_id}`, tag: "msg-" + m.thread_id });
}

async function runCron() {
  await vapid();
  const { data: subsAll } = await admin.from("idro_push_subs").select("*");
  const subs = (subsAll || []) as Sub[];
  const { data: staff } = await admin.from("idro_staff").select("user_id, role, active");
  const office = (staff || []).filter((s) => s.active && s.role !== "dipendente").map((s) => s.user_id);
  const now = new Date().toISOString();
  let sent = 0;
  const { data: due } = await admin.from("idro_reminders").select("id, minutes_before, remind_at, idro_activities(id, title, kind, starts_at, place, assigned_to, done)")
    .is("sent_at", null).lte("remind_at", now).gte("remind_at", new Date(Date.now() - 6 * 3600e3).toISOString()).limit(50);
  for (const r of due || []) {
    const a = (r as any).idro_activities;
    await admin.from("idro_reminders").update({ sent_at: now }).eq("id", r.id);
    if (!a || a.done) continue;
    const target = a.assigned_to ? subs.filter((s) => s.user_id === a.assigned_to) : subs;
    sent += await sendTo(target, { title: `⏰ ${a.title}`, body: `${before(r.minutes_before) ? before(r.minutes_before) + " · " : ""}${fmt(a.starts_at)}${a.place ? " · " + a.place : ""}`, url: `/idraulica/admin/#agenda/${a.id}`, tag: "rem-" + r.id });
  }
  await admin.from("idro_reminders").update({ sent_at: now }).is("sent_at", null).lt("remind_at", new Date(Date.now() - 6 * 3600e3).toISOString());
  const { data: reqs } = await admin.from("idro_requests").select("id, name, service, city, urgency").is("notified_at", null).limit(20);
  for (const q of reqs || []) {
    await admin.from("idro_requests").update({ notified_at: now }).eq("id", q.id);
    sent += await sendTo(subs.filter((s) => office.includes(s.user_id)), { title: `${q.urgency === "urgente" ? "🚨 Richiesta URGENTE" : "📩 Nuova richiesta"} dal sito`, body: `${q.name} · ${q.service || "Richiesta"}${q.city ? " · " + q.city : ""}`, url: "/idraulica/admin/#richieste", tag: "req-" + q.id });
  }
  // messaggi rimasti senza notifica (es. app chiusa subito dopo l'invio)
  const { data: msgs } = await admin.from("idro_messages").select("id").is("notified_at", null).lt("created_at", new Date(Date.now() - 20e3).toISOString()).gte("created_at", new Date(Date.now() - 3600e3).toISOString()).limit(30);
  for (const m of msgs || []) sent += await notifyMessage(m.id, subs);
  await admin.from("idro_messages").update({ notified_at: now }).is("notified_at", null).lt("created_at", new Date(Date.now() - 3600e3).toISOString());
  return { reminders: (due || []).length, requests: (reqs || []).length, messages: (msgs || []).length, sent };
}

async function staffFromJwt(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return null;
  const { data: st } = await admin.from("idro_staff").select("user_id, display_name, active").eq("user_id", u.user.id).maybeSingle();
  return st && st.active ? st : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action || "cron";
    if (action === "pubkey") return json({ key: await vapid() });
    if (action === "cron") {
      const tok = req.headers.get("x-cron-token");
      if (!tok || tok !== (await secret("cron_token"))) return json({ error: "FORBIDDEN" }, 403);
      return json(await runCron());
    }
    if (action === "msg") {
      const st = await staffFromJwt(req);
      if (!st) return json({ error: "UNAUTHORIZED" }, 401);
      const { data: m } = await admin.from("idro_messages").select("id, sender").eq("id", String(body.id || "")).maybeSingle();
      if (!m || m.sender !== st.user_id) return json({ error: "FORBIDDEN" }, 403);
      await vapid();
      const { data: subs } = await admin.from("idro_push_subs").select("*");
      return json({ sent: await notifyMessage(m.id, (subs || []) as Sub[]) });
    }
    if (action === "test") {
      const st = await staffFromJwt(req);
      if (!st) return json({ error: "UNAUTHORIZED" }, 401);
      await vapid();
      const { data: subs } = await admin.from("idro_push_subs").select("*").eq("user_id", st.user_id);
      const n = await sendTo((subs || []) as Sub[], { title: "✅ Notifiche attive", body: `Ciao ${st.display_name}, da ora promemoria, messaggi e richieste arrivano qui.`, url: "/idraulica/admin/#agenda", tag: "test" });
      return json({ devices: (subs || []).length, sent: n });
    }
    return json({ error: "UNKNOWN_ACTION" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
