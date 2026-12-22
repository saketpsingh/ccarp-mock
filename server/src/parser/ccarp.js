// Parser for CCAR-P exam preparation PDFs with domain-prefixed question formats.
//
// Supported question ID formats:
//   Q<n>           - Q1, Q2, ...           (Complete Study Guide)
//   D<d>-<n>       - D1-01, D2-01, ...     (Preparation Guides)
//   V2-D<d>-<n>    - V2-D1-01, ...         (Volume 2)
//   V3-D<d>-<n>    - V3-D1-01, ...         (Volume 3)
//
// All formats share: Answer: <letter>, Options: A., B., C., D., Explanations with verdicts
import { joinLines, parseLetters, questionId, clean } from './util.js';

// Question start patterns (all formats)
// Note: extractPdf may join text without spaces, so "Q3Domain" matches Q3
// Also handles "Question1Domain:practice-set-5" format (Comprehensive Study Guide)
const Q_START = /^(Q(?:uestion)?(\d+)|(?:V[23]-)?D(\d)-(\d{2}))(?:\b|(?=D))/i;
// Matches: "D1 · Pattern selection", "Domain 1 · Task...", "Domain:practice-set-5"
const DOMAIN_LABEL = /^(?:D(?:omain)?\s*)(\d)?\s*[·.:]\s*(.+)$/i;
const OPT = /^([A-H])\.\s+(.*)$/;
const ANS = /^\s*(?:Correct\s*)?Answer\s*:\s*(.+)$/i;
const WHY_CORRECT = /^Why\s+([A-H])\s+is\s+correct:/i;
const WHY_WRONG = /^Why\s+the\s+other\s+options?\s+(?:are|is)\s+wrong:/i;
const VERDICT = /^([A-H])\s+([✓✗])\s*(.*)$/;
const PAGE_FOOTER = /^(?:CCAR-P\s+Preparation\s+Guide|Page\s+\d+|Original\s+practice\s+questions)/i;
const SELECT_N = /Select\s+(TWO|THREE|FOUR)/i;

// Split inline options like "A. text B. text C. text" into separate option objects
function splitInlineOptions(line) {
  const opts = [];
  // Match "A. ", "B. ", etc. Split before option markers
  // Use a more flexible split that handles end-of-line option markers too
  const parts = line.split(/\s+(?=[A-H]\.\s|[A-H]\.$)/);
  for (const part of parts) {
    // Handle "A. text" or "A." (at end of line)
    const m = part.match(/^([A-H])\.\s*(.*)$/);
    if (m) {
      opts.push({ key: m[1], text: m[2] || '' });
    } else if (opts.length > 0 && part.trim()) {
      // Continuation text without option marker - append to previous
      opts[opts.length - 1].text += ' ' + part;
    }
  }
  return opts;
}

export function detect(text) {
  const lines = text.split(/\r?\n/);
  // Q_START handles: "Q3", "Q3Domain", "Question1Domain:", "D1-01", "V2-D1-01", "V3-D1-01"
  const hasQStart = lines.some((l) => Q_START.test(l.trim()));
  // ANS handles both "Answer: X" and "CorrectAnswer:X"
  const hasAnswer = lines.filter((l) => ANS.test(l.trim())).length > 3;
  // Also check for domain-format patterns: D1-01, V2-D1-01, V3-D1-01
  const hasDStart = lines.some((l) => /^(?:V[23]-)?D\d-\d{2}\b/.test(l.trim()));
  return (hasQStart || hasDStart) && hasAnswer;
}

// Parse mock exam answer key tables
// Format: "1DD7D7-04" → Q1, Answer: D, Domain: D7, Explanation: D7-04
// Format: "5C, ED5D5-25" → Q5, Answer: C,E, Domain: D5, Explanation: D5-25
function parseAnswerKeyTables(text) {
  const answerKeys = new Map(); // examNum -> Map(qNum -> {answers, domain, explanationRef})
  const lines = text.split(/\r?\n/);
  let currentExam = null;
  let inKeySection = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Detect "Mock Exam 1" or "Mock Exam 2" headers
    const examMatch = line.match(/^Mock\s+Exam\s+(\d+)/i);
    if (examMatch) {
      currentExam = Number(examMatch[1]);
      answerKeys.set(currentExam, new Map());
      inKeySection = true;
      continue;
    }

    // Skip table headers
    if (/^Q\s*Answer\s*Dom/i.test(line)) continue;

    // End of key section markers
    if (inKeySection && /^Score\s+each\s+domain/i.test(line)) {
      inKeySection = false;
      continue;
    }

    if (!inKeySection || !currentExam) continue;

    // Parse answer key entries: "1DD7D7-04" or "5C, ED5D5-25" or "1CD6V3-D6-03"
    // The table often has two entries per row merged together
    // Pattern: <qNum><answers><domain><explanationRef>
    // Handles both "D7-04" and "V3-D7-04" explanation reference formats
    const keyPattern = /(\d{1,2})([A-E](?:\s*,\s*[A-E])*)D(\d)((?:V[23]-)?D\d-\d{2})/g;
    let match;
    while ((match = keyPattern.exec(line)) !== null) {
      const qNum = Number(match[1]);
      const answers = match[2].replace(/\s/g, '').split(',');
      const domain = Number(match[3]);
      const explanationRef = match[4];
      answerKeys.get(currentExam).set(qNum, { answers, domain, explanationRef });
    }
  }

  return answerKeys;
}

export function parseCcarp(text) {
  const lines = text.replace(/\t/g, ' ').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim());
  const blocks = [];
  let cur = null;

  // Parse answer key tables first
  const answerKeys = parseAnswerKeyTables(text);

  // Track current mock exam section for Q-format questions
  let currentMockExam = null;

  for (const l of lines) {
    if (!l) continue;
    // Skip page footers/headers
    if (PAGE_FOOTER.test(l)) continue;

    // Detect mock exam sections
    const mockExamMatch = l.match(/^(?:\d+\.\s*)?Mock\s+Exam\s+(\d+)/i);
    if (mockExamMatch) {
      currentMockExam = Number(mockExamMatch[1]);
      continue;
    }

    // Check for question start
    const qm = l.match(Q_START);
    if (qm) {
      const isQFormat = !!qm[2]; // Q1, Q2, etc. (not D1-01 format)
      cur = {
        qid: qm[1],
        number: qm[2] ? Number(qm[2]) : Number(qm[4]),
        domain: qm[3] ? Number(qm[3]) : null,
        stem: [],
        opts: [],
        ans: null,
        exp: [],
        cat: null,
        selectN: null,
        state: 'stem',
        mockExam: isQFormat ? currentMockExam : null,
      };
      blocks.push(cur);
      // Check if rest of line has domain label
      const rest = l.slice(qm[0].length).trim();
      const dm = rest.match(DOMAIN_LABEL);
      if (dm) {
        cur.domain = dm[1] ? Number(dm[1]) : null;
        cur.cat = dm[2].trim();
        // Check for Select N in category
        const sel = cur.cat.match(SELECT_N);
        if (sel) cur.selectN = sel[1].toUpperCase();
      } else if (rest) {
        cur.stem.push(rest);
      }
      continue;
    }

    if (!cur) continue;

    // Domain label on separate line (after Q-format question ID)
    const dm = l.match(DOMAIN_LABEL);
    if (dm && cur.state === 'stem' && cur.stem.length === 0) {
      cur.domain = dm[1] ? Number(dm[1]) : null;
      cur.cat = dm[2].trim();
      const sel = cur.cat.match(SELECT_N);
      if (sel) cur.selectN = sel[1].toUpperCase();
      continue;
    }

    // Answer line
    const am = l.match(ANS);
    if (am && cur.state !== 'exp') {
      cur.ans = am[1].trim();
      cur.state = 'ans';
      continue;
    }

    // Explanation markers
    if (WHY_CORRECT.test(l) || WHY_WRONG.test(l)) {
      cur.state = 'exp';
      cur.exp.push(l);
      continue;
    }

    // After answer, everything is explanation
    if (cur.state === 'ans' || cur.state === 'exp') {
      cur.state = 'exp';
      cur.exp.push(l);
      continue;
    }

    // Option line - may have multiple options inline (e.g., "A. ... B. ... C. ...")
    const om = l.match(OPT);
    if (om && cur.state !== 'ans') {
      // Split inline options (handles "A. text B. text C. text" format)
      const inlineOpts = splitInlineOptions(l);
      for (const opt of inlineOpts) {
        cur.opts.push({ key: opt.key, parts: [opt.text] });
      }
      cur.state = 'opts';
      continue;
    }

    // Continuation of current state - check for inline options in continuation
    if (cur.state === 'opts' && cur.opts.length) {
      const inlineOpts = splitInlineOptions(l);
      if (inlineOpts.length > 0) {
        // First part continues previous option
        const firstOpt = inlineOpts[0];
        const expectedNext = String.fromCharCode(cur.opts[cur.opts.length - 1].key.charCodeAt(0) + 1);
        if (firstOpt.key === expectedNext) {
          // All new options
          for (const opt of inlineOpts) {
            cur.opts.push({ key: opt.key, parts: [opt.text] });
          }
        } else {
          // First chunk continues previous, rest are new options
          cur.opts[cur.opts.length - 1].parts.push(firstOpt.text);
          for (let i = 1; i < inlineOpts.length; i++) {
            cur.opts.push({ key: inlineOpts[i].key, parts: [inlineOpts[i].text] });
          }
        }
      } else {
        cur.opts[cur.opts.length - 1].parts.push(l);
      }
    } else if (cur.state === 'stem') {
      cur.stem.push(l);
    }
  }

  const questions = blocks
    .filter((b) => b.opts.length >= 2 || b.ans)
    .map((b, i) => buildQuestion(b, i + 1, answerKeys));

  return { questions, declaredTotal: null };
}

function buildQuestion(b, fallbackNum, answerKeys = new Map()) {
  let answers = parseAnswers(b.ans);
  const selectCount = b.selectN === 'TWO' ? 2 : b.selectN === 'THREE' ? 3 : b.selectN === 'FOUR' ? 4 : null;

  // For Q-format questions without inline answers, look up in answer key
  let keyEntry = null;
  if (!answers.length && b.mockExam && answerKeys.has(b.mockExam)) {
    const examKeys = answerKeys.get(b.mockExam);
    if (examKeys.has(b.number)) {
      keyEntry = examKeys.get(b.number);
      answers = keyEntry.answers;
    }
  }

  const q = {
    number: b.number || fallbackNum,
    type: (selectCount && selectCount > 1) || answers.length > 1 ? 'multiple' : 'single',
    text: joinLines(b.stem),
    options: b.opts.map((o) => ({ key: o.key, text: joinLines(o.parts) })),
    answers,
    explanation: '',
    category: b.cat ? `Domain ${b.domain || '?'}: ${b.cat}` : (b.domain ? `Domain ${b.domain}` : null),
    optionNotes: {},
  };

  // Parse explanation with verdicts (A ✓, B ✗, etc.)
  const verdicts = {};
  const expParts = [];
  let currentOpt = null;

  for (const line of b.exp) {
    const vm = line.match(VERDICT);
    if (vm) {
      currentOpt = vm[1];
      verdicts[currentOpt] = { correct: vm[2] === '✓', parts: vm[3] ? [vm[3]] : [] };
      continue;
    }

    // "Why D is correct:" format
    const wcm = line.match(WHY_CORRECT);
    if (wcm) {
      currentOpt = wcm[1];
      verdicts[currentOpt] = { correct: true, parts: [] };
      continue;
    }

    if (WHY_WRONG.test(line)) {
      currentOpt = null; // Following lines explain wrong options in prose
      expParts.push(line);
      continue;
    }

    // Add to current verdict or general explanation
    if (currentOpt && verdicts[currentOpt]) {
      verdicts[currentOpt].parts.push(line);
    } else {
      expParts.push(line);
    }
  }

  // Build optionNotes from verdicts
  for (const [key, v] of Object.entries(verdicts)) {
    q.optionNotes[key] = { correct: v.correct, text: joinLines(v.parts) };
  }

  // Build explanation text
  if (Object.keys(verdicts).length) {
    q.explanation = q.options
      .filter((o) => verdicts[o.key])
      .map((o) => `${o.key}. ${verdicts[o.key].correct ? 'Correct' : 'Incorrect'}: ${joinLines(verdicts[o.key].parts)}`)
      .join('\n');
    if (expParts.length) {
      q.explanation += '\n\n' + joinLines(expParts);
    }
  } else {
    q.explanation = joinLines(b.exp);
  }

  // Validate answers against verdicts
  const verdictCorrect = Object.entries(verdicts)
    .filter(([, v]) => v.correct)
    .map(([k]) => k)
    .sort();
  if (!answers.length && verdictCorrect.length) {
    q.answers = verdictCorrect;
  }

  // For mock exam questions with answer key reference, add explanation note
  if (keyEntry && keyEntry.explanationRef && !q.explanation) {
    q.explanation = `See explanation at ${keyEntry.explanationRef}`;
  }

  q.id = questionId(q);
  return q;
}

function parseAnswers(s) {
  if (!s) return [];
  // Handle "B and D" format as well as "B, D" and "BD"
  const normalized = s.replace(/\s+and\s+/gi, ', ');
  return parseLetters(normalized);
}
