// Exam rules. Edit here; the whole client reads from this file.
//
// NOTE: the original brief left duration / marking / pass mark as unfilled placeholders,
// so these are assumptions. Change them to match the real exam.
export const EXAM = {
  name: 'Anthropic-Professional',

  // Test length. The countdown is timestamp-based (survives refresh) and auto-submits at 0.
  durationMinutes: 120,

  // Marking
  marksPerQuestion: 1,
  negativeMarking: false, // set true to deduct marks for wrong answers
  negativeMarksPerWrong: 0.25, // only used when negativeMarking is true

  // Pass mark in percent. null = no pass mark (pass/fail is hidden everywhere).
  passPercent: null,

  // Attempts kept in History
  historyLimit: 30,
};

/** Returns the effective exam duration in minutes (admin override wins over default). */
export function getEffectiveDuration() {
  try {
    const v = localStorage.getItem('mocktest.adminDurationMinutes');
    if (v !== null) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) return n;
    }
  } catch {}
  return EXAM.durationMinutes;
}
