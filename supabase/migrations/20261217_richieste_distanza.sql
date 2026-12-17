-- Richieste: posizione dell'indirizzo di consegna, distanza e tempi dalla fattoria
alter table public.gz_requests
  add column if not exists lat double precision,
  add column if not exists lon double precision,
  add column if not exists indirizzo_norm text,
  add column if not exists distanza_km numeric(7,1),
  add column if not exists tempo_auto_min integer,
  add column if not exists tempo_moto_min integer,
  add column if not exists geo_status text;
