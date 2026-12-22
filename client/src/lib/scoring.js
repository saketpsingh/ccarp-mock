import { EXAM } from './config.js';

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** selection: option keys (single/multiple) or the chosen value per row (matrix). */
export function isCorrect(q, selection) {
  if (!selection || !selection.length) return false;
  if (q.type === 'matrix')
    return q.rows.length === selection.length && q.rows.every((r, i) => (selection[i] || '').toLowerCase() === r.answer.toLowerCase());
  return [...q.answers].sort().join('|') === [...selection].sort().join('|');
}

export function computeScore(correct, wrong) {
  const neg = EXAM.negativeMarking ? EXAM.negativeMarksPerWrong : 0;
  return Math.round((correct * EXAM.marksPerQuestion - wrong * neg) * 100) / 100;
}

export const maxScore = (total) => total * EXAM.marksPerQuestion;
export const percentOf = (score, total) => (total ? Math.max(0, Math.round((score / maxScore(total)) * 1000) / 10) : 0);

export function fmtDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
}
