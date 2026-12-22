// Generic fallback parser working on plain text. Heuristics:
//   question start : "Question 12", "Q12.", "12." / "12)" at line start
//                    "D1-01", "V2-D1-01", "V3-D1-01" (CCAR-P domain formats)
//   options        : "A. text" / "A) text" / "(A) text"
//   answer         : "Answer: A, C" / "Correct Answer: B" / "Ans: AB" / "Answer: B and D"
//   explanation    : text after "Explanation:" up to the next question
//   category       : optional "Category: X" / "Topic: X" / "Domain: X" line inside a block
//                    "D1 · skill" / "Domain 1 · skill" (CCAR-P style)
import { joinLines, parseLetters, questionId } from './util.js';

// Extended START to include CCAR-P formats: Q1, D1-01, V2-D1-01, V3-D1-01
const START = /^\s*(?:Question\s*#?\s*(\d+)\b[.:)]?|Q\s*(\d+)[.:)]?|(?:V[23]-)?D(\d)-(\d{2})\b|(\d{1,4})[.)])\s*(.*)$/i;
const OPT = /^\s*\(?([A-H])[.)]\s+(.*)$/;
const ANS = /^\s*(?:Correct\s+)?(?:Answer|Ans)s?\s*[:\-]\s*(.*)$/i;
const EXP = /^\s*Explanation\s*[:\-]\s*(.*)$/i;
const CAT = /^\s*(?:Category|Topic|Domain|Section)\s*[:\-]\s*(.+)$/i;

export function parseGeneric(text) {
  const lines = text.replace(/\t/g, ' ').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim());
  const blocks = [];
  let cur = null;
  for (const l of lines) {
    if (!l) continue;
    const m = l.match(START);
    // Groups: m[1]=Question N, m[2]=QN, m[3]=D-domain, m[4]=D-qnum, m[5]=plain num, m[6]=rest
    // numbered line starts a new block only if we are not inside options/explanation of a block lacking numbers
    const hasQid = m && (m[1] || m[2] || (m[3] && m[4]) || m[5]);
    if (hasQid && !OPT.test(l)) {
      const qnum = Number(m[1] || m[2] || m[4] || m[5]);
      const rest = m[6] ? m[6].trim() : '';
      cur = { number: qnum, stem: rest ? [rest] : [], opts: [], ans: null, exp: [], cat: null, state: 'stem' };
      blocks.push(cur);
      continue;
    }
    if (!cur) continue;
    let mm;
    if ((mm = l.match(CAT))) { cur.cat = mm[1].trim(); continue; }
    if ((mm = l.match(EXP))) { cur.state = 'exp'; if (mm[1]) cur.exp.push(mm[1]); continue; }
    if ((mm = l.match(ANS)) && cur.state !== 'exp') { cur.ans = mm[1]; cur.state = 'ans'; continue; }
    if (cur.state === 'exp') { cur.exp.push(l); continue; }
    if ((mm = l.match(OPT)) && cur.state !== 'ans') { cur.opts.push({ key: mm[1], parts: [mm[2]] }); cur.state = 'opts'; continue; }
    if (cur.state === 'opts') cur.opts[cur.opts.length - 1].parts.push(l);
    else if (cur.state === 'stem') cur.stem.push(l);
  }
  const questions = blocks
    .filter((b) => b.opts.length || b.ans)
    .map((b, i) => {
      const answers = parseLetters(b.ans || '');
      const q = {
        number: b.number || i + 1, type: answers.length > 1 ? 'multiple' : 'single', text: joinLines(b.stem),
        options: b.opts.map((o) => ({ key: o.key, text: joinLines(o.parts) })), answers,
        explanation: joinLines(b.exp), category: b.cat,
      };
      q.id = questionId(q);
      return q;
    });
  return { questions, declaredTotal: null };
}
