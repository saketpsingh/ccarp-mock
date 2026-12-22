// Test session persistence. Two keys: the (large, write-once) session and the (small) progress.
import { load, save, remove, KEYS } from './storage.js';
import { EXAM, getEffectiveDuration } from './config.js';
import { computeScore, percentOf } from './scoring.js';

export const getSession = () => load(KEYS.session);
export const getProgress = () => load(KEYS.progress);

export function startSession({ bankId, bankName, category, options, questions }) {
  const now = Date.now();
  const session = {
    id: String(now),
    bankId,
    bankName,
    category: category || null,
    options,
    startedAt: now,
    endsAt: now + getEffectiveDuration() * 60_000,
    questions,
  };
  const progress = { answers: {}, visited: { [questions[0].id]: true }, current: 0, timePerQ: {} };
  save(KEYS.session, session);
  save(KEYS.progress, progress);
  return { session, progress };
}

export const saveProgress = (p) => save(KEYS.progress, p);

export function clearSession() {
  remove(KEYS.session);
  remove(KEYS.progress);
}

export function liveStats(session, progress) {
  const total = session.questions.length;
  let attempted = 0;
  let correct = 0;
  let wrong = 0;
  for (const q of session.questions) {
    const a = progress.answers[q.id];
    if (!a) continue;
    attempted++;
    if (a.correct) correct++;
    else wrong++;
  }
  return { total, attempted, remaining: total - attempted, correct, wrong, score: computeScore(correct, wrong) };
}

/** Compact attempt record stored in history (the Review page re-hydrates questions from the server). */
export function buildAttempt(session, progress, finishedAt = Date.now()) {
  const s = liveStats(session, progress);
  const items = session.questions.map((q) => {
    const a = progress.answers[q.id];
    return {
      id: q.id,
      cat: q.category || 'Uncategorized',
      sel: a ? a.selection : null,
      out: !a ? 'u' : a.correct ? 'c' : 'w',
      t: Math.round(progress.timePerQ[q.id] || 0),
    };
  });
  const percent = percentOf(s.score, s.total);
  return {
    id: session.id,
    bankId: session.bankId,
    bankName: session.bankName,
    category: session.category,
    startedAt: session.startedAt,
    finishedAt,
    timeTakenMs: Math.min(finishedAt, session.endsAt) - session.startedAt,
    ...s,
    percent,
    passed: EXAM.passPercent == null ? null : percent >= EXAM.passPercent,
    items,
  };
}

export const getHistory = () => load(KEYS.history, []);

export function addAttempt(attempt) {
  const h = [attempt, ...getHistory().filter((a) => a.id !== attempt.id)].slice(0, EXAM.historyLimit);
  save(KEYS.history, h);
  return h;
}

export const getAttempt = (id) => getHistory().find((a) => a.id === id) || null;
export const clearHistory = () => remove(KEYS.history);
