# CCAR-P Mock Exam

A local mock-test web application for **CCAR-P (Claude Certified AI Risk Professional)** exam preparation.
React 18 + Vite + Tailwind frontend, Node/Express backend, JSON file storage.

## Quick Start

```bash
npm run install:all     # Install root + server + client dependencies
npm start               # Build client, serve on http://localhost:4000
```

Place your CCAR-P PDF files in the `docs/` folder. On startup, the server imports all `*.pdf` files and skips duplicates (matched by SHA-256).

## Development

```bash
npm run dev:server      # API on :4000 (with hot reload)
npm run dev:client      # Vite on :5173, proxies /api -> 127.0.0.1:4000
```

## Scripts

| Script | Description |
|--------|-------------|
| `npm run install:all` | Install all dependencies (root, server, client) |
| `npm run dev:server` | Start API server with hot reload |
| `npm run dev:client` | Start Vite dev server |
| `npm run build` | Production build of client to `client/dist` |
| `npm start` | Build + serve on port 4000 |
| `npm run parse -- <pdf> [out.json]` | Run parser CLI, print summary + warnings |

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | Server port |
| `PDF_DIR` | `docs/` | Folder to scan for PDF files |
| `DATA_DIR` | `server/data` | Storage for parsed banks and bookmarks |
| `API_URL` | `http://127.0.0.1:4000` | API URL for dev client |

### Exam Settings

Edit `client/src/lib/config.js`:

```js
export const config = {
  durationMinutes: 120,      // Exam duration
  marksPerQuestion: 1,       // Points per correct answer
  negativeMarking: false,    // Enable negative marking
  negativeMarksPerWrong: 0,  // Deduction per wrong answer
  passPercent: 72,           // Pass mark (72% for CCAR-P)
  historyLimit: 30,          // Max history entries
};
```

## Features

### Test Mode
- Timed tests with auto-submit
- Question navigation (Previous/Next, keyboard shortcuts)
- Question palette (answered, unanswered, bookmarked)
- Instant feedback option with explanations
- Support for single-answer and multiple-answer questions

### Review & Analytics
- Detailed review with per-option explanations
- Performance analytics with charts (Chart.js)
- History of past attempts
- Export results to PDF

### Admin Panel (`/admin`)
- View all question banks
- Search and filter questions
- Parser warnings display
- Upload new PDFs
- Rescan PDF folder
- Manage bookmarks

### Other Features
- Dark mode (auto-detects OS preference)
- Persistent test state (survives page refresh)
- Category-based filtering
- Bookmark questions for focused practice

## PDF Parser

The application includes specialized parsers for CCAR-P exam materials.

### Supported Question Formats

| Format | Example | Description |
|--------|---------|-------------|
| D-format | `D1-01`, `D2-15` | Domain practice questions |
| V2-D format | `V2-D1-01` | Volume 2 questions |
| V3-D format | `V3-D1-01` | Volume 3 questions |
| Q-format | `Q1`, `Q70` | Mock exam questions |

### Parser Features

- **ccarp.js**: Primary parser for CCAR-P materials
  - Parses inline answers (`Answer: D`)
  - Extracts per-option explanations with verdicts (✓/✗)
  - Parses mock exam answer key tables
  - Handles multi-answer questions (`Select TWO`)
  - Extracts domain/category information

- **examHeist.js**: Position-based PDF layout parser
- **generic.js**: Text fallback parser

### Parser Warnings

| Warning | Description |
|---------|-------------|
| `MISSING_ANSWER` | No correct answer found |
| `NO_EXPLANATION` | No explanation text |
| `OPTION_COUNT` | Unusual number of options |
| `DUPLICATE` | Same question appears multiple times |
| `FORMAT_FALLBACK` | Used fallback parser |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/banks` | List all question banks |
| GET | `/api/banks/:id` | Get bank with questions |
| GET | `/api/banks/:id/questions` | Search/filter questions |
| DELETE | `/api/banks/:id` | Delete a bank |
| POST | `/api/banks/upload` | Upload PDF file |
| POST | `/api/rescan` | Rescan PDF folder |
| GET | `/api/test/setup` | Get test configuration |
| GET | `/api/test/questions` | Get questions for test |
| GET | `/api/bookmarks/:bankId` | Get bookmarks |
| PUT | `/api/bookmarks/:bankId/:questionId` | Toggle bookmark |

## Project Structure

```
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── lib/            # Utilities (api, config, scoring, session)
│   │   └── pages/          # Page components
│   └── ...
├── server/                 # Node.js backend
│   ├── src/
│   │   ├── parser/         # PDF parsers
│   │   │   ├── ccarp.js    # CCAR-P format parser
│   │   │   ├── examHeist.js
│   │   │   ├── generic.js
│   │   │   └── ...
│   │   ├── app.js          # Express routes
│   │   ├── storage.js      # JSON file storage
│   │   └── importer.js     # PDF import logic
│   └── ...
├── docs/                   # Place PDF files here
├── scripts/                # Utility scripts
└── ...
```

## Storage

All data is stored as JSON files in `DATA_DIR`:
- `index.json` - Bank metadata
- `banks/<id>.json` - Question data per bank
- `bookmarks.json` - User bookmarks

Writes are atomic (temp file + rename). To use a database, re-implement `server/src/storage.js`.

## Security Note

Admin endpoints are **unauthenticated**. Run on localhost only or add authentication for production use.

## License

MIT
