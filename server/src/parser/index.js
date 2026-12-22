import { extractPdf } from './extract.js';
import { detect as detectExamHeist, parseExamHeist } from './examHeist.js';
import { detect as detectCcarp, parseCcarp } from './ccarp.js';
import { parseGeneric } from './generic.js';
import { validate } from './util.js';

const looksGood = (qs) =>
  qs.length > 0 && qs.filter((q) => q.type === 'matrix' ? q.rows?.length : q.options.length >= 2 && q.answers.length).length / qs.length >= 0.8;

/**
 * Parse a PDF buffer into { parser, pages, questions, warnings, declaredTotal }.
 * Tries format-specific parsers (examHeist, ccarp) first, falls back to generic.
 */
export async function parsePdf(buffer) {
  const { lines, text, pages } = await extractPdf(buffer);
  let parser = null;
  let res = { questions: [], declaredTotal: null };
  const extra = [];

  // Try ExamHeist (position-based layout)
  if (detectExamHeist(lines)) {
    res = parseExamHeist(lines);
    parser = 'examheist';
  }

  // Try CCAR-P (domain-prefixed questions: Q1, D1-01, V2-D1-01, V3-D1-01)
  if (!looksGood(res.questions) && detectCcarp(text)) {
    const c = parseCcarp(text);
    if (c.questions.length >= res.questions.length || !res.questions.length) {
      if (res.questions.length) extra.push({ number: null, id: null, code: 'FORMAT_FALLBACK', message: 'ExamHeist parse looked unreliable; used CCAR-P parser' });
      res = c;
      parser = 'ccarp';
    }
  }

  // Fall back to generic parser
  if (!looksGood(res.questions)) {
    const g = parseGeneric(text);
    if (g.questions.length >= res.questions.length || !res.questions.length) {
      if (res.questions.length) extra.push({ number: null, id: null, code: 'FORMAT_FALLBACK', message: 'Format-specific parse looked unreliable; used generic parser' });
      res = g;
      parser = 'generic';
    }
    if (parser === 'generic' && !extra.length) extra.push({ number: null, id: null, code: 'FORMAT_FALLBACK', message: 'PDF layout not recognised; used generic parser' });
  }

  for (const q of res.questions) q.category = q.category || null;
  const warnings = [...extra, ...validate(res.questions, { declaredTotal: res.declaredTotal })];
  return { parser, pages, declaredTotal: res.declaredTotal, questions: res.questions, warnings };
}
