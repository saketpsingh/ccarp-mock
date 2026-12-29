import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as storage from './storage.js';
import { READ_ONLY } from './storage.js';
import { importPdf, scanDir, PDF_DIR } from './importer.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const catOf = (q) => q.category || 'Uncategorized';

export function createApp() {
  const app = express();
  app.use(express.json());
  const api = express.Router();

  api.get('/health', (req, res) => res.json({ ok: true, pdfDir: PDF_DIR }));

  // ---- banks -------------------------------------------------------------------------
  api.get('/banks', wrap(async (req, res) => {
    const banks = await storage.listBanks();
    const defaultBankId = await storage.getDefaultBankId();
    res.json({ banks, defaultBankId: defaultBankId || banks[0]?.id || null, readOnly: READ_ONLY });
  }));

  api.get('/banks/:id', wrap(async (req, res) => {
    const bank = await storage.getBank(req.params.id);
    if (!bank) return res.status(404).json({ error: 'Bank not found' });
    res.json(bank);
  }));

  // Paged, filterable question listing for the Admin preview.
  api.get('/banks/:id/questions', wrap(async (req, res) => {
    const bank = await storage.getBank(req.params.id);
    if (!bank) return res.status(404).json({ error: 'Bank not found' });
    const { category, q, page = 1, limit = 20 } = req.query;
    const needle = String(q || '').toLowerCase();
    let list = bank.questions;
    if (category) list = list.filter((x) => catOf(x) === category);
    if (needle)
      list = list.filter((x) => `${x.text} ${x.options.map((o) => o.text).join(' ')} ${x.explanation}`.toLowerCase().includes(needle));
    const lim = Math.min(100, Math.max(1, Number(limit) || 20));
    const pg = Math.max(1, Number(page) || 1);
    res.json({ total: list.length, page: pg, limit: lim, questions: list.slice((pg - 1) * lim, pg * lim) });
  }));

  api.delete('/banks/:id', wrap(async (req, res) => {
    const ok = await storage.deleteBank(req.params.id);
    res.status(ok ? 200 : 404).json({ ok });
  }));

  api.post('/banks/:id/set-default', wrap(async (req, res) => {
    const ok = await storage.setDefaultBank(req.params.id);
    res.status(ok ? 200 : 404).json({ ok });
  }));

  api.post('/banks/upload', upload.single('file'), wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded (field name: file)' });
    if (!/\.pdf$/i.test(req.file.originalname)) return res.status(400).json({ error: 'Only PDF files are accepted' });
    const result = await importPdf(req.file.buffer, req.file.originalname, 'upload');
    res.status(result.status === 'failed' ? 422 : 200).json(result);
  }));

  api.post('/rescan', wrap(async (req, res) => res.json(await scanDir())));

  // ---- test --------------------------------------------------------------------------
  // Helper to get bank by ID or fall back to default
  async function getTestBank(bankId) {
    if (bankId) {
      const bank = await storage.getBank(bankId);
      if (bank) return bank;
    }
    return storage.getFirstBank();
  }

  api.get('/test/setup', wrap(async (req, res) => {
    const bank = await getTestBank(req.query.bankId);
    if (!bank) return res.json({ bank: null, categories: [], bookmarked: 0 });
    const categories = {};
    const typeCounts = { single: 0, multiple: 0, matrix: 0 };
    for (const q of bank.questions) {
      categories[catOf(q)] = (categories[catOf(q)] || 0) + 1;
      if (q.type in typeCounts) typeCounts[q.type]++;
    }
    const bm = await storage.getBookmarks(bank.id);
    res.json({
      bank: { id: bank.id, name: bank.name, questionCount: bank.questions.length },
      categories: Object.entries(categories).map(([name, count]) => ({ name, count })),
      typeCounts,
      bookmarked: bm.filter((id) => bank.questions.some((q) => q.id === id)).length,
    });
  }));

  api.get('/test/questions', wrap(async (req, res) => {
    const bank = await getTestBank(req.query.bankId);
    if (!bank) return res.status(404).json({ error: 'No question bank imported yet' });
    let list = bank.questions;
    if (req.query.category) list = list.filter((q) => catOf(q) === req.query.category);
    if (req.query.questionType === 'single') list = list.filter((q) => q.type === 'single');
    else if (req.query.questionType === 'multiple') list = list.filter((q) => q.type === 'multiple');
    const bookmarks = await storage.getBookmarks(bank.id);
    if (req.query.bookmarked === '1' || req.query.bookmarked === 'true') list = list.filter((q) => bookmarks.includes(q.id));
    res.json({ bankId: bank.id, bankName: bank.name, questions: list, bookmarks });
  }));

  // ---- bookmarks ---------------------------------------------------------------------
  api.get('/bookmarks/:bankId', wrap(async (req, res) => res.json({ ids: await storage.getBookmarks(req.params.bankId) })));

  api.put('/bookmarks/:bankId/:questionId', wrap(async (req, res) => {
    const ids = await storage.setBookmark(req.params.bankId, req.params.questionId, req.body?.bookmarked !== false);
    res.json({ ids });
  }));

  api.delete('/bookmarks/:bankId', wrap(async (req, res) => {
    await storage.clearBookmarks(req.params.bankId);
    res.json({ ok: true });
  }));

  api.delete('/bookmarks', wrap(async (req, res) => {
    await storage.clearBookmarks(null);
    res.json({ ok: true });
  }));

  // ---- search (across all banks) ---------------------------------------------------------
  api.get('/search', wrap(async (req, res) => {
    const { q, category, bankId, page = 1, limit = 25 } = req.query;
    const needle = String(q || '').toLowerCase().trim();
    if (!needle) return res.json({ total: 0, page: 1, limit: 25, results: [] });

    const banks = await storage.listBanks();
    const results = [];

    for (const bankMeta of banks) {
      if (bankId && bankMeta.id !== bankId) continue;
      const bank = await storage.getBank(bankMeta.id);
      if (!bank) continue;

      for (const question of bank.questions) {
        if (category && catOf(question) !== category) continue;
        const searchable = `${question.text} ${question.options.map((o) => o.text).join(' ')} ${question.explanation || ''}`.toLowerCase();
        if (searchable.includes(needle)) {
          results.push({
            bankId: bank.id,
            bankName: bank.name,
            question: {
              ...question,
              category: catOf(question),
            },
          });
        }
      }
    }

    const lim = Math.min(100, Math.max(1, Number(limit) || 25));
    const pg = Math.max(1, Number(page) || 1);
    const start = (pg - 1) * lim;
    res.json({
      total: results.length,
      page: pg,
      limit: lim,
      results: results.slice(start, start + lim),
    });
  }));

  // ---- all categories (for search filter) ------------------------------------------------
  api.get('/categories', wrap(async (req, res) => {
    const banks = await storage.listBanks();
    const categorySet = new Set();
    for (const bankMeta of banks) {
      if (bankMeta.categories) {
        Object.keys(bankMeta.categories).forEach((c) => categorySet.add(c));
      }
    }
    res.json([...categorySet].sort());
  }));

  api.use((req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/api', api);

  // ---- built client (production) -------------------------------------------------------
  const dist = path.resolve(here, '..', '..', 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: err.message || 'Server error' });
  });
  return app;
}
