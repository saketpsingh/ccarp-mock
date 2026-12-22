import { Link, useParams } from 'react-router-dom';
import { EXAM } from '../lib/config.js';
import { fmtDuration, maxScore } from '../lib/scoring.js';
import { getAttempt } from '../lib/session.js';

export function categoryBreakdown(items) {
  const m = {};
  for (const it of items) {
    const c = (m[it.cat] ||= { total: 0, attempted: 0, correct: 0 });
    c.total++;
    if (it.out !== 'u') c.attempted++;
    if (it.out === 'c') c.correct++;
  }
  return m;
}

async function exportPdf(a) {
  const { jsPDF } = await import('jspdf'); // loaded on demand
  const doc = new jsPDF();
  let y = 20;
  const line = (text, size = 11, gap = 7) => {
    if (y > 280) { doc.addPage(); y = 20; }
    doc.setFontSize(size);
    doc.text(String(text), 15, y);
    y += gap;
  };
  line(`${EXAM.name} - Mock Test Result`, 18, 10);
  line(new Date(a.finishedAt).toLocaleString(), 10, 10);
  line(`Total questions: ${a.total}`);
  line(`Attempted: ${a.attempted}`);
  line(`Correct: ${a.correct}`);
  line(`Wrong: ${a.wrong}`);
  line(`Score: ${a.score} / ${maxScore(a.total)}`);
  line(`Percentage: ${a.percent}%`);
  line(`Time taken: ${fmtDuration(a.timeTakenMs)} (limit ${EXAM.durationMinutes} min)`);
  if (a.passed != null) line(`Result: ${a.passed ? 'PASS' : 'FAIL'} (pass mark ${EXAM.passPercent}%)`, 12, 10);
  y += 4;
  line('Accuracy by category', 13, 8);
  for (const [cat, c] of Object.entries(categoryBreakdown(a.items)))
    line(`${cat}: ${c.correct}/${c.total} correct (${c.total ? Math.round((c.correct / c.total) * 100) : 0}%), ${c.attempted} attempted`, 10, 6);
  y += 4;
  line('Question outcomes', 13, 8);
  const sym = { c: 'Correct', w: 'Wrong', u: 'Not answered' };
  a.items.forEach((it, i) => line(`Q${i + 1}: ${sym[it.out]}  (${Math.round(it.t / 1000)}s)`, 9, 5));
  doc.save(`mock-test-result-${new Date(a.finishedAt).toISOString().slice(0, 10)}.pdf`);
}

export default function Result() {
  const { id } = useParams();
  const a = getAttempt(id);
  if (!a) return <p>Attempt not found. <Link className="text-indigo-600 underline" to="/history">Open history</Link></p>;

  const tiles = [
    ['Total questions', a.total],
    ['Attempted', a.attempted],
    ['Correct', a.correct],
    ['Wrong', a.wrong],
    ['Score', `${a.score} / ${maxScore(a.total)}`],
    ['Percentage', `${a.percent}%`],
    ['Time taken', fmtDuration(a.timeTakenMs)],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="card text-center">
        <h1 className="text-2xl font-semibold">Test complete</h1>
        {a.passed != null && (
          <p className={`mt-2 inline-block rounded-full px-4 py-1 text-sm font-semibold ${a.passed ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100'}`}>
            {a.passed ? 'PASS' : 'FAIL'} · pass mark {EXAM.passPercent}%
          </p>
        )}
        <p className="mt-2 text-sm text-slate-500">{new Date(a.finishedAt).toLocaleString()}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="card text-center">
            <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
            <div className="text-xl font-semibold">{value}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Link className="btn-primary text-center" to={`/review/${a.id}`}>Review answers</Link>
        <Link className="btn-secondary text-center" to={`/analytics/${a.id}`}>Analytics</Link>
        <button className="btn-secondary" onClick={() => exportPdf(a)}>Export PDF</button>
        <Link className="btn-secondary text-center sm:ml-auto" to="/">New test</Link>
      </div>
    </div>
  );
}
