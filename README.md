# Claude Certified Architect Professional - Mock Test

A local mock-test web app built from a question-bank PDF (`Anthropic-CCAR-P.pdf`, 126 questions).
React 18 + Vite + Tailwind on the front, Node/Express on the back, JSON files for storage.

## Quick start

```bash
npm run install:all     # root + server + client dependencies
npm start               # builds the client, serves everything on http://localhost:4000
```

On startup the server imports every new `*.pdf` from `PDF_DIR` (default: the folder **above** this project) and
skips PDFs it has already imported (matched by SHA-256 of the file).

Development (two terminals, hot reload):

```bash
npm run dev:server      # API on :4000 (node --watch)
npm run dev:client      # Vite on :5173, proxies /api -> 127.0.0.1:4000
```

| Script | What it does |
|---|---|
| `install:all` | install root, `server/` and `client/` dependencies |
| `dev:server` / `dev:client` | dev servers |
| `build` | production build of the client into `client/dist` |
| `start` | `build`, then serve client + API on :4000 |
| `parse -- <pdf> [out.json]` | run the parser alone and print a summary + warnings |

> **Port 4000 busy?** The server binds `127.0.0.1`. If another app already listens on `:4000` (on Windows a
> wildcard listener can coexist with ours and `localhost` may resolve to it), start with another port:
> `PORT=4001 npm --prefix server start` and, for dev, `API_URL=http://127.0.0.1:4001 npm run dev:client`.

## Configuration

| Where | Setting | Default |
|---|---|---|
| env | `PORT` | `4000` |
| env | `PDF_DIR` | folder above the project |
| env | `DATA_DIR` | `server/data` |
| env (dev client) | `API_URL` | `http://127.0.0.1:4000` |
| `client/src/lib/config.js` | `durationMinutes` | **120** (assumption) |
| | `marksPerQuestion` / `negativeMarking` / `negativeMarksPerWrong` | **1 / false / 0.25** (assumption) |
| | `passPercent` | **null** = no pass mark; set a number to enable PASS/FAIL everywhere |
| | `historyLimit` | 30 |

The duration, marking scheme and pass mark were not specified for this exam, so the values above are placeholders.
Edit `config.js` and rebuild (`npm run build`).

## Features

- **Start**: category dropdown (default *All categories*), randomize questions / options, only-bookmarked.
  Always uses the **first** bank and every question in the chosen category.
- **Test**: one question at a time, Previous/Next, keyboard (← →, A–E; Enter submits multi-answer),
  palette (Current / Answered / Not Answered / Not Visited + bookmark star), live stats.
  Instant feedback locks the answer and shows your answer, the correct answer, per-option explanations and Correct/Incorrect.
  Multi-answer questions use checkboxes + **Submit answer**; matrix (HOTSPOT) questions need every row answered.
- **Timer**: stores an absolute `endsAt` timestamp, so refreshing never resets it; auto-submits at 0.
- **Result / Review / Analytics / History**: result tiles + PDF export (jsPDF), filtered and paginated review,
  four charts (Chart.js, lazy-loaded), last 30 attempts.
- **Persistence**: the running test is in `localStorage` (safe wrappers: blocked or full storage never crashes the app).
  Bookmarks are saved **per bank on the server**.
- **Admin** (`/admin`): upload PDF, rescan folder, delete bank, preview/search/filter questions, parser warnings,
  clear bookmarks (per bank or all). **Admin endpoints are unauthenticated: run on localhost only.**
- Dark mode (toggle in header; remembers choice, follows OS by default).

## API

All under `/api`, JSON unless noted.

| Method & path | Purpose |
|---|---|
| `GET /health` | liveness + `pdfDir` |
| `GET /banks` | bank index (metadata, category counts, warning count) |
| `GET /banks/:id` | full bank incl. questions and parser warnings |
| `GET /banks/:id/questions?q=&category=&page=&limit=` | search / filter / page questions |
| `DELETE /banks/:id` | delete bank and its bookmarks |
| `POST /banks/upload` | multipart field `file` (PDF). Returns `{status: imported\|duplicate\|failed, ...}` |
| `POST /rescan` | import new PDFs from `PDF_DIR` |
| `GET /test/setup` | first bank, categories with counts, bookmarked count |
| `GET /test/questions?category=&bookmarked=1` | questions for a test (first bank) |
| `GET /bookmarks/:bankId` | bookmarked question ids |
| `PUT /bookmarks/:bankId/:questionId` | body `{bookmarked: true\|false}` |
| `DELETE /bookmarks/:bankId` · `DELETE /bookmarks` | clear one bank / all |

## Storage

`server/src/storage.js` is the **only** module that touches persistence. Files in `DATA_DIR`:
`index.json` (bank metadata), `banks/<id>.json` (one per bank), `bookmarks.json`. Writes are atomic
(temp file + rename) and serialised; reads go through an LRU cache of 5 banks.
To move to a database, re-implement the exports of `storage.js`.

## Parsing notes

`server/src/parser/`:

- `extract.js` – pdf.js text items with x/y positions and fonts (via `pdf-parse`'s bundled pdf.js).
- `examHeist.js` – **format-specific parser** for this PDF. Found by inspecting the layout:
  stem lines start at x≈31, options at x≈46, `Answer:`/`Explanation:` blocks at x≈42, and a page footer
  `Question: N Exam Heist` is injected at arbitrary points (dropped). A new question starts at the first stem-column
  line after explanation lines. Per-option explanations (`A. … Correct/Incorrect …`) are kept per option key,
  so they stay correct when options are shuffled.
  Answers come from `Answer: DE` (multi-answer supported), with `Final Answer:` / `Correct answers:` and the
  per-option Correct/Incorrect verdicts as fallbacks and a cross-check.
- `generic.js` – plain-text fallback (`Question N`, `A.`/`A)` options, `Answer:`, `Explanation:`, optional `Category:`),
  used automatically when the layout isn't recognised or the specific parse looks unreliable.
- `util.js` – text joining (re-glues hyphenated wraps), stable question ids, and **warnings**:
  `MISSING_ANSWER`, `OPTION_COUNT` (not 4–5 options), `ANSWER_NOT_IN_OPTIONS`, `ANSWER_MISMATCH`
  (answer line vs explanation verdicts), `NO_EXPLANATION`, `SHORT_STEM`, `DUPLICATE`, `COUNT_MISMATCH`, `FORMAT_FALLBACK`.
  Warnings show up in Admin.

Things specific to this PDF:

- **No categories exist in the PDF**, so every question is `Uncategorized` (the dropdown will show just that).
  The generic parser picks up `Category:` / `Topic:` / `Domain:` lines when a PDF has them.
- **7 HOTSPOT questions** (Q72–Q78) have no options; they are statements to classify (Yes/No, or a named layer/stage).
  They are stored as `type: "matrix"` and scored all-or-nothing.
- 3 questions repeat earlier ones verbatim (86 = 85, 124 = 81, 126 = 125). They are kept (the PDF declares 126
  questions) but flagged `DUPLICATE`.
