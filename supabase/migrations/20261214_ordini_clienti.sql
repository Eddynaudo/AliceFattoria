-- La Graziosa · stati delle richieste, clienti, ordini collegati alle richieste, impostazioni (indirizzo della fattoria)
alter table public.gz_requests drop constraint if exists gz_requests_stato_check;
update public.gz_requests set stato = case stato when 'confermata' then 'risposta' when 'consegnata' then 'completata' else stato end;
alter table public.gz_requests add constraint gz_requests_stato_check check (stato in ('nuova','vista','risposta','richiamare','completata','annullata'));

create table if not exists public.gz_settings (name text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.gz_customers (
  id uuid primary key default gen_random_uuid(), nome text not null check (length(nome) between 1 and 120),
  telefono text, email text, indirizzo text, zona_nome text, note text, lat double precision, lon double precision,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists gz_customers_tel on public.gz_customers (telefono);
create table if not exists public.gz_orders (
  id uuid primary key default gen_random_uuid(), numero bigint generated always as identity,
  request_id uuid references public.gz_requests(id) on delete set null,
  customer_id uuid references public.gz_customers(id) on delete set null,
  cliente_nome text not null, telefono text, items jsonb not null default '[]', indirizzo text, zona_nome text,
  consegna_il date, ora text, distanza_km numeric(6,1), lat double precision, lon double precision,
  stato text not null default 'da_preparare' check (stato in ('da_preparare','pronto','in_consegna','consegnato','annullato')),
  totale numeric(8,2), note text, created_by uuid, delivered_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists gz_orders_req on public.gz_orders (request_id);
create index if not exists gz_orders_cust on public.gz_orders (customer_id);
create index if not exists gz_orders_day on public.gz_orders (consegna_il);
drop trigger if exists gz_customers_touch on public.gz_customers; create trigger gz_customers_touch before update on public.gz_customers for each row execute function public.gz_touch();
drop trigger if exists gz_orders_touch on public.gz_orders; create trigger gz_orders_touch before update on public.gz_orders for each row execute function public.gz_touch();
alter table public.gz_settings enable row level security; alter table public.gz_customers enable row level security; alter table public.gz_orders enable row level security;
drop policy if exists gz_set_all on public.gz_settings; create policy gz_set_all on public.gz_settings for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
drop policy if exists gz_cust_all on public.gz_customers; create policy gz_cust_all on public.gz_customers for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
drop policy if exists gz_ord_all on public.gz_orders; create policy gz_ord_all on public.gz_orders for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
revoke all on public.gz_settings, public.gz_customers, public.gz_orders from anon;
grant select, insert, update, delete on public.gz_settings, public.gz_customers, public.gz_orders to authenticated;

-- allegati delle attività in agenda (foto, video, audio): bucket privato graziosa-attivita + tabella
create table if not exists public.gz_event_files (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.gz_events(id) on delete cascade,
  path text not null unique, name text not null, mime text, size bigint, created_by uuid, created_at timestamptz not null default now());
create index if not exists gz_event_files_ev on public.gz_event_files (event_id);
alter table public.gz_event_files enable row level security;
create policy gz_evf_all on public.gz_event_files for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
insert into storage.buckets(id, name, public, file_size_limit) values ('graziosa-attivita','graziosa-attivita',false,52428800) on conflict do nothing;
create policy "graziosa attivita leggi" on storage.objects for select to authenticated using (bucket_id = 'graziosa-attivita' and public.gz_is_staff());
create policy "graziosa attivita carica" on storage.objects for insert to authenticated with check (bucket_id = 'graziosa-attivita' and public.gz_is_staff());
create policy "graziosa attivita elimina" on storage.objects for delete to authenticated using (bucket_id = 'graziosa-attivita' and public.gz_is_staff());

-- incassi sugli ordini
alter table public.gz_orders add column if not exists incassato numeric(8,2) not null default 0, add column if not exists pagato_il timestamptz, add column if not exists metodo text;
