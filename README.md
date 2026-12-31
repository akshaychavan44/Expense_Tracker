# Khade Khata

A phone-first khatabook for a kids' clothing shop: sales, supplier bills, payments, balances and
stock by size. The app works in English and Marathi, and entries can be spoken or typed.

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
- **Selling price of a size** is entered in Stock and fills in the amount of a sale when no price was
  typed or spoken. Each sale keeps its own amount, so a new price never changes past sales.
- **Total cost of stock** = cost price x pieces left, over every size; the selling value is the same with
  selling prices. Sizes without a price or a count are left out, and Stock says how many.
- **Profit** = what customers paid - cost price x pieces sold, per day of sale. Rent and other expenses are
  not in the app, so they are not taken off. Each sale keeps the cost price it was made at; a sale made
  before its size had a cost takes the first one entered. Pieces without a cost are left out and counted.
- A bill is marked paid by applying payments to the old balance first, then to the oldest bill.
- Paying more than is owed needs a confirmation and becomes an advance.
- Saying "today summary" lists what was sold and the pieces left now, and reads it aloud.
- Deleted entries are hidden and left out of totals, but stay in the database (`deleted_at`).

## Voice

Each mic records one kind of entry: a sale, new stock, a supplier's bill or payment, or a question. The
mic decides the kind, not the words. In Marathi, `src/lib/marathi.ts` first rewrites the sentence in
English words. The app asks aloud for what is missing (size and price of a sale,
size, pieces and cost price of new stock), and says what is left.

The browser turns speech into text. Simple, clear sentences are read by `src/lib/voice.ts` on the
phone. Anything else goes to Gemini (`GEMINI_API_KEY`) as text, with the product and supplier names.
Gemini only sorts words into fields or picks a question; all sums come from the database, and a price
that was not spoken is dropped. If Gemini fails, the phone's own reading is used. Each live build
prints a "Gemini check" with two made-up sentences, to save the Gemini limit for the shop.

## How to use this app

The home screen opens a guide with short practice lessons, in both languages. The lessons are in
`src/lib/guide.ts` and their pictures in `src/components/guide-scenes.tsx`. Change them when a screen
or button they show changes. Nothing in a lesson is saved.

## Backup

The Backup page downloads every record as one file, `khata-backup-<date>.json.gz`. The login is not in
it. Restoring a file adds back entries that are missing and leaves everything else as it is, so it is
safe to repeat, and it does not undo edits or deletions. The Excel file is for reading and cannot be
restored.

## The live site (Vercel and Neon)

Every push to `main` updates the live site. The build first brings the live database's tables up to
date, then builds the app (see `vercel.json`).

The Vercel project needs `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, which the Neon integration adds,
and `SETUP_CODE`, a secret you choose. It is asked for once, when the owner login is created.
