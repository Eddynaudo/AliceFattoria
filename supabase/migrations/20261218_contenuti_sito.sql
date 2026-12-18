-- Contenuti del sito modificabili dall'area admin (prodotti, foto «In fattoria», Mercato, Allevamento)
-- e registro degli errori per il Tecnico. Applicata al progetto «Valeria Lo Duca» il 18/12/2026.
create table if not exists public.gz_products (
  id text primary key,
  sezione text not null default 'fattoria' check (sezione in ('fattoria','mercato','allevamento')),
  nome text not null, categoria text, formato text, unita text, breve text, storia text, foto text,
  mesi int[] not null default '{1,2,3,4,5,6,7,8,9,10,11,12}',
  illustrativa boolean not null default false, disponibile boolean not null default true,
  richiedibile boolean not null default true, visibile boolean not null default true,
  ordine int not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.gz_album (id uuid primary key default gen_random_uuid(), foto text not null, didascalia text, alt text, ordine int not null default 0, created_at timestamptz not null default now());
create table if not exists public.gz_site (name text primary key, value jsonb not null default '{}', updated_at timestamptz not null default now());
create trigger gz_products_touch before update on public.gz_products for each row execute function public.gz_touch();
create trigger gz_site_touch before update on public.gz_site for each row execute function public.gz_touch();
alter table public.gz_products enable row level security;
alter table public.gz_album enable row level security;
alter table public.gz_site enable row level security;
create policy "prodotti pubblici" on public.gz_products for select to anon, authenticated using (visibile or public.gz_is_staff());
create policy "prodotti staff" on public.gz_products for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
create policy "album pubblico" on public.gz_album for select to anon, authenticated using (true);
create policy "album staff" on public.gz_album for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
create policy "sito pubblico" on public.gz_site for select to anon, authenticated using (true);
create policy "sito staff" on public.gz_site for all to authenticated using (public.gz_is_staff()) with check (public.gz_is_staff());
grant select on public.gz_products, public.gz_album, public.gz_site to anon;
grant select, insert, update, delete on public.gz_products, public.gz_album, public.gz_site to authenticated;
create policy "graziosa foto carica" on storage.objects for insert to authenticated with check (bucket_id = 'graziosa-foto' and public.gz_is_staff());
create policy "graziosa foto modifica" on storage.objects for update to authenticated using (bucket_id = 'graziosa-foto' and public.gz_is_staff());
create policy "graziosa foto elimina" on storage.objects for delete to authenticated using (bucket_id = 'graziosa-foto' and public.gz_is_staff());
insert into public.gz_site(name, value) values
  ('mercato', '{"visibile": false, "nome": "", "data": "", "orario": "", "indirizzo": "", "logo": "", "intro": ""}'),
  ('allevamento', '{"visibile": false, "titolo": "Allevamento", "intro": ""}')
on conflict (name) do nothing;
-- (i 26 prodotti di site/data/products.json e le 9 foto dell'album sono stati copiati nelle tabelle)

create table if not exists public.gz_errors (
  id bigint generated always as identity primary key, created_at timestamptz not null default now(),
  dove text, pagina text, messaggio text not null, dettaglio text, browser text, sid text
);
create index if not exists gz_errors_created on public.gz_errors(created_at desc);
alter table public.gz_errors enable row level security;
create policy "errori tecnico legge" on public.gz_errors for select to authenticated using (exists (select 1 from public.gz_staff where user_id = auth.uid() and role = 'tecnico'));
create policy "errori tecnico cancella" on public.gz_errors for delete to authenticated using (exists (select 1 from public.gz_staff where user_id = auth.uid() and role = 'tecnico'));
grant select, delete on public.gz_errors to authenticated;
-- funzione gz_log_error(dove, pagina, messaggio, dettaglio, browser, sid): vedi progetto (limite 20 ogni 10 minuti, senza doppioni, 90 giorni)

-- Collaborazioni e interviste: schede con più foto e un link facoltativo
alter table public.gz_products drop constraint if exists gz_products_sezione_check;
alter table public.gz_products add constraint gz_products_sezione_check check (sezione in ('fattoria','mercato','allevamento','collaborazioni'));
alter table public.gz_products add column if not exists foto_extra text[] not null default '{}';
alter table public.gz_products add column if not exists link text;
insert into public.gz_site(name, value) values ('collaborazioni', '{"visibile": false, "titolo": "Collaborazioni e interviste", "intro": ""}') on conflict (name) do nothing;

-- Aggiornamenti in diretta sul sito (senza ricaricare la pagina)
alter publication supabase_realtime add table public.gz_products, public.gz_site, public.gz_album;

-- Reset password dell'Admin: il Tecnico azzera, l'utente ne sceglie una nuova da «Primo accesso»
alter table public.gz_staff add column if not exists reset_richiesto boolean not null default false;
