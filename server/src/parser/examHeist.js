// Parser for the "Exam Heist" question-bank layout (CCAR-P).
//
// Layout facts (found by inspecting pdf.js text positions):
//   x ~ 31  question stem lines
//   x ~ 46  option lines ("A. ...", wrapped lines keep the same x)
//   x ~ 42  "Answer:", "Explanation:", per-option explanation blocks, "Final Answer", ...
//   The page footer "Question: N Exam Heist" is injected at arbitrary places -> dropped.
// A new question starts at the first stem-column line that follows option/explanation lines.
// HOTSPOT questions have no options; their statements live in the explanation block
// ("<statement> / Selection: Yes / Reasoning: ...") and become `matrix` questions.
import { joinLines, parseLetters, questionId, clean } from './util.js';

const FOOTER = /^Question:\s*\d+\s*Exam\s*Heist$/i;
const kind = (x) => (x < 38 ? 's' : x < 44 ? 'e' : x < 56 ? 'o' : 'e');
const TRAILER = /^(Final Answer|Correct Answers?\s*:|Key Takeaway)/i;

export function detect(lines) {
  const hasFooter = lines.some((l) => FOOTER.test(l.t));
  const ans = lines.filter((l) => /^Answer:/.test(l.t) && kind(l.x) === 'e').length;
  return hasFooter && ans > 5;
}

export function parseExamHeist(lines) {
  let declaredTotal = null;
  let startIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].t.match(/^Total:\s*(\d+)\s*Questions/i);
    if (m) declaredTotal = Number(m[1]);
    if (/^Link:/i.test(lines[i].t)) { startIdx = i + 1; break; }
  }
  const blocks = [];
  let cur = null;
  for (const l of lines.slice(startIdx)) {
    if (FOOTER.test(l.t)) continue;
    const k = kind(l.x);
    if (k === 's') {
      if (!cur || cur.phase !== 's') { cur = { phase: 's', stem: [], opts: [], exp: [] }; blocks.push(cur); }
      cur.stem.push(l.t);
    } else if (!cur) {
      continue;
    } else if (k === 'o') {
      cur.phase = 'o';
      cur.opts.push(l.t);
    } else {
      cur.phase = 'e';
      cur.exp.push(l);
    }
  }
  return { questions: blocks.map((b, i) => buildQuestion(b, i + 1)), declaredTotal };
}

function buildOptions(optLines) {
  const options = [];
  for (const t of optLines) {
    const m = t.match(/^([A-H])\.\s*(.*)$/);
    if (m && m[1].charCodeAt(0) === 65 + options.length) options.push({ key: m[1], parts: [m[2]] });
    else if (options.length) options[options.length - 1].parts.push(t);
  }
  return options.map((o) => ({ key: o.key, text: joinLines(o.parts) }));
}

function buildQuestion(b, number) {
  let stemLines = b.stem;
  const isHot = /^HOTSPOT$/i.test(stemLines[0]);
  if (isHot) stemLines = stemLines.slice(1);
  const q = {
    number, type: 'single', text: joinLines(stemLines), options: buildOptions(b.opts),
    answers: [], explanation: '', category: null,
  };

  const exp = b.exp;
  const ansLine = exp.find((l) => /^Answer:/i.test(l.t));
  const expIdx = exp.findIndex((l) => /^Explanation:/i.test(l.t));
  const afterExp = expIdx >= 0 ? exp.slice(expIdx + 1) : exp.filter((l) => l !== ansLine);
  if (isHot) return buildMatrix(q, afterExp);

  // Answer: "Answer: DE"; fallbacks "Final Answer: D and E", "Correct answers: C and E."
  let answers = ansLine ? parseLetters(ansLine.t.replace(/^Answer:\s*/i, '')) : [];
  if (!answers.length) {
    for (const l of exp) {
      const m = l.t.match(/^(?:Final Answer|Correct Answers?)\s*:\s*(.*)$/i);
      if (m && parseLetters(m[1]).length) { answers = parseLetters(m[1]); break; }
    }
  }

  // Per-option explanation blocks, matched in sequence A, B, C...
  const notes = {};
  const takeaway = [];
  let idx = -1; // index of current option block
  let echoing = false; // still inside the repeated option text, before the Correct/Incorrect label
  let trailer = false;
  for (const l of afterExp) {
    const t = l.t;
    if (!trailer && idx === q.options.length - 1 && !echoing && TRAILER.test(t)) trailer = true;
    if (trailer) { takeaway.push(t); continue; }
    const nextOpt = q.options[idx + 1];
    if (nextOpt && t.startsWith(`${nextOpt.key}. `)) {
      idx++; echoing = true; notes[nextOpt.key] = { verdict: null, parts: [] };
      continue;
    }
    if (idx < 0) continue;
    const n = notes[q.options[idx].key];
    if (echoing) {
      const lab = t.match(/^(Incorrect|Correct)\b[.:]?\s*(.*)$/);
      if (lab) { n.verdict = lab[1]; if (lab[2]) n.parts.push(lab[2]); echoing = false; }
      continue;
    }
    n.parts.push(t);
  }
  const optionNotes = {};
  for (const [k, n] of Object.entries(notes)) optionNotes[k] = { correct: n.verdict === 'Correct', text: joinLines(n.parts) };
  q.optionNotes = optionNotes;
  // `takeaway` (trailer lines: "Final Answer ...", "Correct answers: ...") only repeats the answer; not stored.
  q.explanation = q.options
    .filter((o) => optionNotes[o.key])
    .map((o) => `${o.key}. ${optionNotes[o.key].correct ? 'Correct' : 'Incorrect'}: ${optionNotes[o.key].text}`)
    .join('\n');
  if (!q.explanation) q.explanation = joinLines(afterExp.map((l) => l.t));

  const verdictCorrect = Object.entries(optionNotes).filter(([, n]) => n.correct).map(([k]) => k).sort();
  if (!answers.length && verdictCorrect.length) answers = verdictCorrect;
  else if (verdictCorrect.length && answers.slice().sort().join() !== verdictCorrect.join())
    q.hint = `Answer line (${answers.join('')}) disagrees with explanation verdicts (${verdictCorrect.join('')})`;
  q.answers = answers;
  q.type = answers.length > 1 ? 'multiple' : 'single';
  q.id = questionId(q);
  return q;
}

function buildMatrix(q, lines) {
  q.type = 'matrix';
  // Answer lines look like "Selection: Yes", "Selected Execution Layer: Model Stage" or
  // "Request Lifecycle: Output Handling" -> any "Label: value" whose value is one of the
  // choices quoted in the stem (or Yes/No).
  const stemChoices = [...q.text.matchAll(/[“"]([^”"]{2,40})[”"]/g)].map((m) => m[1].toLowerCase());
  if (/\byes\b/i.test(q.text)) stemChoices.push('yes', 'no');
  const labelRe = /^([^:]{2,40}):\s*(.+)$/;
  const selRe = {
    test: (t) => /^Select(?:ion|ed[^:]*)\s*:/i.test(t) || (labelRe.test(t) && stemChoices.includes(t.match(labelRe)[2].trim().toLowerCase())),
    match: (t) => t.match(/^[^:]{2,40}:\s*(.*)$/),
  };
  const first = lines.find((l) => selRe.test(l.t));
  const boldFont = first ? first.f : null; // statements share the font of the answer lines
  const rows = [];
  let stmt = [];
  let row = null;
  for (const l of lines) {
    const sel = selRe.test(l.t) ? selRe.match(l.t) : null;
    if (sel) { row = { text: joinLines(stmt), answer: clean(sel[1]), reasoning: [] }; rows.push(row); stmt = []; continue; }
    if (/^Reasoning:/i.test(l.t) && row) { row.reasoning.push(l.t.replace(/^Reasoning:\s*/i, '')); continue; }
    if (l.f === boldFont || !row) { stmt.push(l.t); row = null; continue; }
    row.reasoning.push(l.t);
  }
  q.rows = rows.map((r) => ({ text: r.text, answer: r.answer, reasoning: joinLines(r.reasoning) }));
  const quoted = [...q.text.matchAll(/[“"]([^”"]{2,40})[”"]/g)].map((m) => m[1]);
  const given = [...new Set(q.rows.map((r) => r.answer))];
  const choices = quoted.length >= 2 ? quoted : /\byes\b/i.test(q.text) ? ['Yes', 'No'] : [];
  for (const a of given) if (a && !choices.includes(a)) choices.push(a);
  q.options = choices.map((c) => ({ key: c, text: c }));
  q.answers = [];
  q.explanation = q.rows.map((r) => `${r.text} -> ${r.answer}.${r.reasoning ? ' ' + r.reasoning : ''}`).join('\n');
  q.id = questionId(q);
  return q;
}
