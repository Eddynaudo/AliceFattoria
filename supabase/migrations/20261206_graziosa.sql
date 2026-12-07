-- La Graziosa: richieste, visite, agenda con promemoria, notifiche
create table if not exists public.gz_staff (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  display_name text not null,
  role text not null check (role in ('admin','tecnico')),
  user_id uuid unique references auth.users on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create or replace function public.gz_is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.gz_staff where user_id = auth.uid()) $$;

create table if not exists public.gz_secrets (name text primary key, value text not null);

create table if not exists public.gz_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  nome text not null, telefono text, email text,
  zona_id text, zona_nome text, indirizzo text not null, quando text, note text,
  items jsonb not null default '[]',
  privacy_ok boolean not null default false,
  stato text not null default 'nuova' check (stato in ('nuova','vista','confermata','consegnata','annullata')),
  consegna_il date,
  notified_at timestamptz,
  ip_hash text
);
create index if not exists gz_requests_created on public.gz_requests (created_at desc);

create table if not exists public.gz_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.gz_requests on delete cascade,
  author uuid, author_name text,
  canale text not null check (canale in ('whatsapp','email','telefono','nota')),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.gz_visits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  day date not null default (now() at time zone 'Europe/Rome')::date,
  path text, ref text, sid text, device text
);
create index if not exists gz_visits_day on public.gz_visits (day);
create index if not exists gz_visits_sid on public.gz_visits (sid, created_at);

create table if not exists public.gz_events (
  id uuid primary key default gen_random_uuid(),
  title text not null, notes text, place text,
  starts_at timestamptz not null, ends_at timestamptz,
  all_day boolean not null default false,
  request_id uuid references public.gz_requests on delete set null,
  done boolean not null default false,
  created_by uuid, created_at timestamptz not null default now()
);
create table if not exists public.gz_reminders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.gz_events on delete cascade,
  minutes_before int not null check (minutes_before between 0 and 43200),
  remind_at timestamptz not null,
  sent_at timestamptz,
  unique (event_id, minutes_before)
);
create index if not exists gz_reminders_due on public.gz_reminders (remind_at) where sent_at is null;

create table if not exists public.gz_push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null, ua text,
  created_at timestamptz not null default now(), last_ok_at timestamptz
);

-- promemoria: al massimo 5 per attività, orario calcolato dall'inizio dell'attività
create or replace function public.gz_reminder_set() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.gz_reminders where event_id = new.event_id and id <> new.id) >= 5 then raise exception 'Massimo 5 promemoria per attività'; end if;
  new.remind_at := (select starts_at from public.gz_events where id = new.event_id) - make_interval(mins => new.minutes_before);
  return new;
end $$;
drop trigger if exists gz_reminder_set on public.gz_reminders;
create trigger gz_reminder_set before insert or update of minutes_before on public.gz_reminders for each row execute function public.gz_reminder_set();
create or replace function public.gz_event_moved() returns trigger language plpgsql set search_path = public as $$
begin
  if new.starts_at is distinct from old.starts_at then
    update public.gz_reminders set remind_at = new.starts_at - make_interval(mins => minutes_before), sent_at = null where event_id = new.id;
  end if; return new;
end $$;
drop trigger if exists gz_event_moved on public.gz_events;
create trigger gz_event_moved after update on public.gz_events for each row execute function public.gz_event_moved();
create or replace function public.gz_touch() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists gz_touch on public.gz_requests;
create trigger gz_touch before update on public.gz_requests for each row execute function public.gz_touch();

-- sicurezza: solo lo staff legge e scrive; il pubblico passa dalla funzione e da gz_track
alter table public.gz_staff enable row level security;
alter table public.gz_secrets enable row level security;
alter table public.gz_requests enable row level security;
alter table public.gz_replies enable row level security;
alter table public.gz_visits enable row level security;
alter table public.gz_events enable row level security;
alter table public.gz_reminders enable row level security;
alter table public.gz_push_subs enable row level security;
create policy gz_staff_read on public.gz_staff for select to authenticated using (public.gz_is_staff());
create policy gz_req_read on public.gz_requests for select to authenticated using (public.gz_is_staff());
create policy gz_req_upd on public.gz_requests for update to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
create policy gz_rep_all on public.gz_replies for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
create policy gz_vis_read on public.gz_visits for select to authenticated using (public.gz_is_staff());
create policy gz_ev_all on public.gz_events for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
create policy gz_rem_all on public.gz_reminders for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
create policy gz_push_own on public.gz_push_subs for all to authenticated using (user_id = auth.uid() and public.gz_is_staff()) with check (user_id = auth.uid() and public.gz_is_staff());

-- conteggio visite anonimo (niente cookie, niente IP)
create or replace function public.gz_track(p_path text, p_ref text, p_sid text, p_device text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_sid is null or length(p_sid) < 8 then return; end if;
  if exists(select 1 from public.gz_visits where sid = left(p_sid, 40) and path = left(coalesce(p_path,'/'),120) and created_at > now() - interval '30 minutes') then return; end if;
  insert into public.gz_visits(path, ref, sid, device) values (left(coalesce(p_path,'/'),120), nullif(left(coalesce(p_ref,''),120),''), left(p_sid,40), left(coalesce(p_device,''),20));
end $$;
revoke all on function public.gz_track(text,text,text,text) from public;
grant execute on function public.gz_track(text,text,text,text) to anon, authenticated;

-- andamento del sito per la dashboard
create or replace function public.gz_dashboard(p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d0 date := (now() at time zone 'Europe/Rome')::date - (greatest(7, least(p_days, 365)) - 1); res jsonb;
begin
  if not public.gz_is_staff() then raise exception 'non autorizzato'; end if;
  select jsonb_build_object(
    'giorni', (select jsonb_agg(jsonb_build_object('d', g::date, 'visite', coalesce(v.n,0), 'persone', coalesce(v.u,0), 'richieste', coalesce(r.n,0)) order by g)
      from generate_series(d0, (now() at time zone 'Europe/Rome')::date, interval '1 day') g
      left join (select day, count(*) n, count(distinct sid) u from gz_visits where day >= d0 group by day) v on v.day = g::date
      left join (select (created_at at time zone 'Europe/Rome')::date d, count(*) n from gz_requests where created_at >= d0 group by 1) r on r.d = g::date),
    'prodotti', (select coalesce(jsonb_agg(x order by (x->>'qty')::int desc), '[]') from (select jsonb_build_object('nome', i->>'nome', 'qty', sum((i->>'qty')::int), 'richieste', count(*)) x from gz_requests, jsonb_array_elements(items) i where created_at >= d0 and stato <> 'annullata' group by i->>'nome' order by sum((i->>'qty')::int) desc limit 8) t),
    'zone', (select coalesce(jsonb_agg(jsonb_build_object('zona', z, 'n', n) order by n desc), '[]') from (select coalesce(zona_nome,'—') z, count(*) n from gz_requests where created_at >= d0 group by 1) t),
    'fonti', (select coalesce(jsonb_agg(jsonb_build_object('fonte', f, 'n', n) order by n desc), '[]') from (select coalesce(ref,'diretto') f, count(distinct sid) n from gz_visits where day >= d0 group by 1 order by 2 desc limit 6) t),
    'dispositivi', (select coalesce(jsonb_object_agg(coalesce(device,'?'), n), '{}') from (select device, count(distinct sid) n from gz_visits where day >= d0 group by 1) t),
    'stati', (select coalesce(jsonb_object_agg(stato, n), '{}') from (select stato, count(*) n from gz_requests group by 1) t)
  ) into res;
  return res;
end $$;
revoke all on function public.gz_dashboard(int) from public;
grant execute on function public.gz_dashboard(int) to authenticated;
revoke all on function public.gz_is_staff() from public;
grant execute on function public.gz_is_staff() to authenticated;

-- popup in tempo reale nell'app
do $$ begin alter publication supabase_realtime add table public.gz_requests; exception when others then null; end $$;

-- i due account (la password la sceglie ognuno al primo accesso)
insert into public.gz_staff (username, display_name, role) values ('Alice2026', 'Alice', 'admin'), ('Pietro88', 'Pietro', 'tecnico') on conflict (username) do nothing;
insert into public.gz_secrets (name, value) values ('cron_token', encode(gen_random_bytes(24), 'hex')) on conflict (name) do nothing;
