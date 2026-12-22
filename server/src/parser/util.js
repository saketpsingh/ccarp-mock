import crypto from 'node:crypto';

export const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

/** Join wrapped lines: re-glue "customer-" + "facing" (hyphen wrap), otherwise single space. */
export function joinLines(lines) {
  let out = '';
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (!out) out = l;
    else if (/[A-Za-z]-$/.test(out) && /^[a-z]/.test(l)) out += l;
    else out += ' ' + l;
  }
  return clean(out).replace(/(\w)- ([a-z])/g, '$1-$2');
}

export function questionId(q) {
  const basis = [q.text, ...(q.options || []).map((o) => o.text), ...(q.rows || []).map((r) => r.text)].join('|').toLowerCase();
  return crypto.createHash('sha1').update(basis).digest('hex').slice(0, 12);
}

export function parseLetters(s) {
  if (!s) return [];
  const m = s.trim().match(/^([A-H](?:\s*(?:,|and|&|\/)?\s*[A-H])*)\b/);
  if (!m) return [];
  return [...new Set(m[1].match(/[A-H]/g))];
}

/** Warnings that apply regardless of which parser produced the questions. */
export function validate(questions, { declaredTotal } = {}) {
  const warnings = [];
  const seen = new Map();
  for (const q of questions) {
    const w = (code, message) => warnings.push({ number: q.number, id: q.id, code, message });
    if (q.type === 'matrix') {
      if (!q.rows?.length) w('NO_ROWS', 'Matrix question has no statements');
      else if (q.rows.some((r) => !r.answer)) w('MISSING_ANSWER', 'A matrix row has no answer');
    } else {
      const n = q.options.length;
      if (n < 4 || n > 5) w('OPTION_COUNT', `Unexpected option count: ${n}`);
      if (!q.answers.length) w('MISSING_ANSWER', 'No correct answer found');
      else if (q.answers.some((a) => !q.options.find((o) => o.key === a))) w('ANSWER_NOT_IN_OPTIONS', `Answer ${q.answers.join(',')} not among options`);
      if (q.hint) w('ANSWER_MISMATCH', q.hint);
    }
    if (!q.text || q.text.length < 15) w('SHORT_STEM', 'Question text is missing or very short');
    if (!q.explanation) w('NO_EXPLANATION', 'No explanation found');
    if (seen.has(q.id)) {
      w('DUPLICATE', `Same text and options as question ${seen.get(q.id)} (kept; ids made unique)`);
      q.id = `${q.id}-${q.number}`;
    } else seen.set(q.id, q.number);
    delete q.hint;
  }
  if (declaredTotal && declaredTotal !== questions.length)
    warnings.push({ number: null, id: null, code: 'COUNT_MISMATCH', message: `PDF declares ${declaredTotal} questions but ${questions.length} were parsed` });
  return warnings;
}
