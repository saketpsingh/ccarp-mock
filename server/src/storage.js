// All persistence lives here (JSON files). To move to a database later, re-implement this
// module's exports; nothing else touches the filesystem for data.
//
// Layout under DATA_DIR:
//   index.json          [{ id, name, hash, source, parser, pages, importedAt, questionCount, categories, warningCount }]
//   banks/<id>.json     { ...meta, questions: [...], warnings: [...] }
//   bookmarks.json      { [bankId]: [questionId, ...] }
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(here, '..', 'data'));
const BANKS_DIR = path.join(DATA_DIR, 'banks');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');
const BOOKMARKS_FILE = path.join(DATA_DIR, 'bookmarks.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const CACHE_SIZE = 5;

// Read-only mode for serverless environments (Vercel)
export const READ_ONLY = process.env.VERCEL === '1' || process.env.READ_ONLY === '1';

// ---- helpers -------------------------------------------------------------------------
async function atomicWrite(file, data) {
  if (READ_ONLY) {
    console.warn(`[storage] Skipping write (read-only mode): ${path.basename(file)}`);
    return;
  }
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data));
    await fs.rename(tmp, file);
  } catch (e) {
    console.warn(`[storage] Write failed (${e.code}): ${path.basename(file)}`);
  }
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}

// Serialise all writes so read-modify-write cycles on index/bookmarks cannot interleave.
let chain = Promise.resolve();
const exclusive = (fn) => {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
};

// ---- LRU cache of banks ---------------------------------------------------------------
const cache = new Map();
function cacheGet(id) {
  if (!cache.has(id)) return undefined;
  const v = cache.get(id);
  cache.delete(id);
  cache.set(id, v);
  return v;
}
function cacheSet(id, bank) {
  cache.delete(id);
  cache.set(id, bank);
  while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
}

const safeId = (id) => /^[a-f0-9]{8,64}$/.test(id);

// ---- banks ----------------------------------------------------------------------------
export async function listBanks() {
  return readJson(INDEX_FILE, []);
}

export async function getBank(id) {
  if (!safeId(id)) return null;
  const hit = cacheGet(id);
  if (hit) return hit;
  const bank = await readJson(path.join(BANKS_DIR, `${id}.json`), null);
  if (bank) cacheSet(id, bank);
  return bank;
}

export async function getFirstBank() {
  const defaultId = await getDefaultBankId();
  if (defaultId) {
    const bank = await getBank(defaultId);
    if (bank) return bank;
  }
  const [first] = await listBanks();
  return first ? getBank(first.id) : null;
}

export async function findBankByHash(hash) {
  return (await listBanks()).find((b) => b.hash === hash) || null;
}

function toMeta(bank) {
  const categories = {};
  for (const q of bank.questions) {
    const c = q.category || 'Uncategorized';
    categories[c] = (categories[c] || 0) + 1;
  }
  const { questions, warnings, ...rest } = bank;
  return { ...rest, questionCount: questions.length, categories, warningCount: warnings.length };
}

export async function saveBank({ name, hash, source, parser, pages, questions, warnings }) {
  return exclusive(async () => {
    const index = await readJson(INDEX_FILE, []);
    const dup = index.find((b) => b.hash === hash);
    if (dup) return { duplicate: true, meta: dup };
    const bank = { id: hash.slice(0, 16), name, hash, source, parser, pages, importedAt: new Date().toISOString(), questions, warnings };
    await atomicWrite(path.join(BANKS_DIR, `${bank.id}.json`), bank);
    const meta = toMeta(bank);
    await atomicWrite(INDEX_FILE, [...index, meta]);
    cacheSet(bank.id, bank);
    return { duplicate: false, meta };
  });
}

export async function deleteBank(id) {
  if (!safeId(id)) return false;
  return exclusive(async () => {
    const index = await readJson(INDEX_FILE, []);
    if (!index.some((b) => b.id === id)) return false;
    await atomicWrite(INDEX_FILE, index.filter((b) => b.id !== id));
    await fs.rm(path.join(BANKS_DIR, `${id}.json`), { force: true });
    cache.delete(id);
    const bm = await readJson(BOOKMARKS_FILE, {});
    if (bm[id]) {
      delete bm[id];
      await atomicWrite(BOOKMARKS_FILE, bm);
    }
    return true;
  });
}

export async function getDefaultBankId() {
  const settings = await readJson(SETTINGS_FILE, {});
  return settings.defaultBankId || null;
}

export async function setDefaultBank(id) {
  if (!safeId(id)) return false;
  return exclusive(async () => {
    const index = await readJson(INDEX_FILE, []);
    if (!index.some((b) => b.id === id)) return false;
    const settings = await readJson(SETTINGS_FILE, {});
    settings.defaultBankId = id;
    await atomicWrite(SETTINGS_FILE, settings);
    return true;
  });
}

// ---- bookmarks (per bank) ---------------------------------------------------------------
export async function getBookmarks(bankId) {
  return (await readJson(BOOKMARKS_FILE, {}))[bankId] || [];
}

export async function setBookmark(bankId, questionId, on) {
  return exclusive(async () => {
    const bm = await readJson(BOOKMARKS_FILE, {});
    const set = new Set(bm[bankId] || []);
    on ? set.add(questionId) : set.delete(questionId);
    bm[bankId] = [...set];
    await atomicWrite(BOOKMARKS_FILE, bm);
    return bm[bankId];
  });
}

export async function clearBookmarks(bankId) {
  return exclusive(async () => {
    const bm = bankId ? await readJson(BOOKMARKS_FILE, {}) : {};
    if (bankId) delete bm[bankId];
    await atomicWrite(BOOKMARKS_FILE, bm);
  });
}
