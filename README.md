# La Graziosa — sito con bottega (dimostrativo)

Repository: Eddynaudo/AliceFattoria. Indirizzo di prova (non indicizzato): https://eddynaudo.github.io/AliceFattoria/ — area di gestione: https://eddynaudo.github.io/AliceFattoria/admin/

Database: progetto Supabase «Valeria Lo Duca» (`refxabkztqrnfvcyqrgx`, contenitore «Siti e clienti»), tabelle `gz_*`, funzione `gz-api`.

Dominio: quando si collega, nel workflow `.github/workflows/deploy-pages.yml` togliere `SITE_BASE` e aggiungere `SITE_DOMAIN: www.dominio.it`.

- `site/` — il sito: `index.html`, `site.css`, `js/hero3d.js` (racconto 3D), `js/models.js` (modelli dei prodotti), `js/shop.js` (bottega e cassetta)
- `site/data/products.json` — prodotti e prezzi; `site/data/config.json` — WhatsApp, e-mail, spedizione
- `DESIGN.md` — colori, caratteri e principi
- `archivio/siti-2026-12/` — i siti Ama’ti Cocon e Genova Impianti con le aree Admin, archiviati

Build: `node build.mjs` → `dist/`.

## Foto e prodotti (dicembre 2026)
- Elenco prodotti in `site/data/products.json` (campo `foto`; i prodotti sono raggruppati per `categoria`).
- Foto vere della fattoria in `site/foto/` (ritagliate e alleggerite dagli originali di Alice).
- Dieci prodotti senza foto vera (taleggio, marmellata di cipolle, gusti, peperoncini, meloni, zucche, robiola liscia piccola, budino alla vaniglia, panna cotta, zafferano da 1 g) usano immagini indicative generate, salvate nel bucket Supabase `graziosa-foto` e segnate con `"illustrativa": true`: vanno sostituite appena ci sono le foto vere.

## Apertura e gestione (14 dicembre 2026)
- Il racconto 3D d’apertura è stato tolto: ora c’è una foto (`site/foto/fattoria.webp`, `fattoria-m.webp` per il telefono). Per cambiarla basta sostituire i due file.
- Gestione (`/admin/`): Andamento, Richieste (stati: ricevuta, risposto, da richiamare, completata, annullata), Ordini collegati alle richieste (da preparare → pronto → in consegna → consegnato, con indirizzo, giorno, ora e chilometri), Clienti (crea, modifica, elimina, nuovi ordini), Agenda, Opzioni.
- Distanza: indirizzo della fattoria in Opzioni (`gz_settings.fattoria`); ricerca indirizzi con Nominatim (OpenStreetMap) e chilometri su strada con OSRM; se il percorso non è disponibile, stima in linea d’aria × 1,3.
- Tabelle nuove: `gz_customers`, `gz_orders`, `gz_settings` (migrazione `supabase/migrations/20261214_ordini_clienti.sql`).
