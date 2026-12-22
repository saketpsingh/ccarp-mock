# CLAUDE.md

Local mock-test app for the Anthropic-Professional exam. See README.md for features and API.

## Commands

```bash
npm run install:all          # root + server + client deps
npm start                    # build client, serve client + API on :4000
npm run dev:server           # API with node --watch
npm run dev:client           # Vite :5173 (proxies /api to 127.0.0.1:4000, override with API_URL)
npm run build                # client -> client/dist
npm run parse -- <pdf> out.json   # parser only: prints counts/warnings, writes JSON
node scripts/check-client-logic.mjs   # scoring/session sanity checks (no test framework in repo)
```

Env: `PORT` (4000), `PDF_DIR` (folder above project), `DATA_DIR` (`server/data`).
There is no linter or test runner configured.

## Architecture

- `server/` – Node 18+ ESM, Express.
  - `src/storage.js` – **all persistence** (JSON files, atomic writes, serialised write queue, LRU cache of 5 banks).
    Keep it that way so storage can be swapped. Nothing else may touch `DATA_DIR`.
  - `src/importer.js` – parse + store a PDF; dedupe by SHA-256; `scanDir()` runs at startup and on `POST /api/rescan`.
  - `src/app.js` – routes; serves `client/dist` with SPA fallback when it exists. `src/index.js` – listen + startup scan.
  - `src/parser/` – `extract.js` (pdf.js lines with x/y/font) → `examHeist.js` (layout-specific) or `generic.js`
    (text fallback) → `util.js` (`validate()` produces warnings). `index.js: parsePdf()` picks the parser; `cli.js` is the CLI.
- `client/` – React 18 + Vite + Tailwind (`darkMode: 'class'`), react-router.
  - `src/lib/config.js` – exam rules (duration, marking, pass mark). `scoring.js` – answer checking/score math.
    `session.js` – localStorage session/progress/history. `storage.js` – safe localStorage wrapper. `api.js` – fetch client.
  - `src/pages/` – Start, Test, Result, Review, Analytics (lazy: Chart.js), History, Admin.
  - `components/` – `QuestionCard` (shared by Test and Review), `Palette`, `Theme`.

## Conventions and gotchas

- Question shape: `{id, number, type: single|multiple|matrix, text, options[{key,text}], answers[keys], explanation,
  optionNotes{key:{correct,text}}, category, rows[] (matrix only)}`. Ids are content hashes (duplicates get `-<number>`).
- Option letters in the UI are **positional**; explanations attach by option `key`, so option shuffling is safe.
- Test state is split in localStorage: `mocktest.session` (questions, written once, holds `endsAt`) and
  `mocktest.progress` (answers/visited/current/time, written on every change). The countdown derives from `endsAt`.
- History stores compact per-question items only; Review re-hydrates questions from the server by bank id,
  so it needs the bank to still exist.
- The server binds `127.0.0.1` and admin endpoints have no auth by design.
- Parsing a different PDF layout: use `scripts/inspect-layout.mjs <pdf> <page...>` to see text x/y/font, then add a parser
  next to `examHeist.js` and register it in `parser/index.js`.
