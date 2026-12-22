import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parsePdf } from './parser/index.js';
import { saveBank, findBankByHash } from './storage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Default: the docs folder within the project
export const PDF_DIR = path.resolve(process.env.PDF_DIR || path.join(here, '..', '..', 'docs'));

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Parse + store one PDF. Returns { status: 'imported'|'duplicate'|'failed', ... } */
export async function importPdf(buffer, name, source = 'upload') {
  const hash = sha(buffer);
  const existing = await findBankByHash(hash);
  if (existing) return { status: 'duplicate', name, bank: existing };
  try {
    const parsed = await parsePdf(buffer);
    if (!parsed.questions.length) return { status: 'failed', name, error: 'No questions could be parsed from this PDF' };
    const { meta } = await saveBank({
      name: name.replace(/\.pdf$/i, ''), hash, source, parser: parsed.parser, pages: parsed.pages,
      questions: parsed.questions, warnings: parsed.warnings,
    });
    return { status: 'imported', name, bank: meta };
  } catch (e) {
    return { status: 'failed', name, error: e.message };
  }
}

/** Import every *.pdf in dir that is not yet in the index. */
export async function scanDir(dir = PDF_DIR) {
  const results = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (e) {
    return { dir, results, error: `Cannot read ${dir}: ${e.message}` };
  }
  for (const ent of entries) {
    if (!ent.isFile() || !/\.pdf$/i.test(ent.name)) continue;
    const buf = await fs.readFile(path.join(dir, ent.name));
    results.push(await importPdf(buf, ent.name, `folder:${ent.name}`));
  }
  return { dir, results };
}
