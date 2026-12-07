# La Graziosa — sito con bottega (dimostrativo)

Repository: Eddynaudo/AliceFattoria. Indirizzo di prova (non indicizzato): https://eddynaudo.github.io/AliceFattoria/ — area di gestione: https://eddynaudo.github.io/AliceFattoria/admin/

Database: progetto Supabase «Valeria Lo Duca» (`refxabkztqrnfvcyqrgx`, contenitore «Siti e clienti»), tabelle `gz_*`, funzione `gz-api`.

Dominio: quando si collega, nel workflow `.github/workflows/deploy-pages.yml` togliere `SITE_BASE` e aggiungere `SITE_DOMAIN: www.dominio.it`.

- `site/` — il sito: `index.html`, `site.css`, `js/hero3d.js` (racconto 3D), `js/models.js` (modelli dei prodotti), `js/shop.js` (bottega e cassetta)
- `site/data/products.json` — prodotti e prezzi; `site/data/config.json` — WhatsApp, e-mail, spedizione
- `DESIGN.md` — colori, caratteri e principi
- `archivio/siti-2026-12/` — i siti Ama’ti Cocon e Genova Impianti con le aree Admin, archiviati

Build: `node build.mjs` → `dist/`.
