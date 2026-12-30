# Khade Khata

A phone-first khatabook for a kids' clothing shop: sales, supplier bills, payments, balances and
stock by size. Entries can be spoken in English or typed.

## Run it on this computer

```
npm install
npm run dev
```

Open http://localhost:3000. The first visit asks you to create the owner login.
Voice needs Chrome, a microphone and the internet.

`npm run dev` also starts a local PostgreSQL. Its data is kept in `.khade-khata` in your user folder,
outside this project, because OneDrive syncing would damage a running database.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Runs the tests, using a separate `khata_test` database |
| `npm run typecheck`, `npm run lint` | Checks the code |
| `npm run db:generate` | Writes a new migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Applies migrations to `DATABASE_URL` |

## How the numbers work

- **Owed to a supplier** = old balance + bills - payments. It is never stored; the
  `supplier_balances` view works it out, so edits and deletes always correct it.
- **Stock of a size** = bought - sold + adjustments, from the `variant_stock` view. A size shows
  "Not counted" until it is bought or counted in the app.
- A bill is marked paid by applying payments to the old balance first, then to the oldest bill.
- Paying more than is owed needs a confirmation and becomes an advance.
- Saying "today summary" lists what was sold and the pieces left now, and reads it aloud.
- Deleted entries are hidden and left out of totals, but stay in the database (`deleted_at`).

## Going live (Vercel and Neon)

Set `DATABASE_URL` (Neon pooled), `DATABASE_URL_UNPOOLED` (Neon direct) and `SETUP_CODE` (a secret you
choose; it is asked for once, when creating the owner login). Run `npm run db:migrate` against Neon
before the first visit.
