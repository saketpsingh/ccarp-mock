import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QuestionCard from '../components/QuestionCard.jsx';
import { api } from '../lib/api.js';
import { fmtDuration } from '../lib/scoring.js';
import { getAttempt } from '../lib/session.js';

const PAGE = 10;
const FILTERS = [
  ['all', 'All'],
  ['c', 'Correct'],
  ['w', 'Wrong'],
  ['u', 'Not answered'],
];

export default function Review() {
  const { id } = useParams();
  const attempt = getAttempt(id);
  const [bank, setBank] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (attempt) api.bank(attempt.bankId).then(setBank).catch(() => setError('The question bank for this attempt is no longer available on the server.'));
  }, [attempt?.bankId]); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = useMemo(() => new Map((bank?.questions || []).map((q) => [q.id, q])), [bank]);
  const rows = useMemo(() => {
    if (!attempt) return [];
    return attempt.items
      .map((it, i) => ({ it, n: i + 1, q: byId.get(it.id) }))
      .filter((r) => r.q && (filter === 'all' || r.it.out === filter) && (!cat || r.it.cat === cat));
  }, [attempt, byId, filter, cat]);

  if (!attempt) return <p>Attempt not found. <Link className="text-indigo-600 underline" to="/history">Open history</Link></p>;
  if (error) return <p className="text-red-600">{error}</p>;
  if (!bank) return <p className="text-slate-500">Loading…</p>;

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = rows.slice((cur - 1) * PAGE, cur * PAGE);
  const cats = [...new Set(attempt.items.map((i) => i.cat))];
  const counts = { all: attempt.items.length, c: attempt.correct, w: attempt.wrong, u: attempt.total - attempt.attempted };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Review</h1>
          <Link className="btn-secondary !py-1" to={`/result/${attempt.id}`}>Back to result</Link>
        </div>
        <div className="flex min-w-0 flex-wrap gap-2">
          {FILTERS.map(([k, label]) => (
            <button key={k} onClick={() => { setFilter(k); setPage(1); }} className={filter === k ? 'btn-primary !py-1 text-sm' : 'btn-secondary !py-1 text-sm'}>
              {label} ({counts[k]})
            </button>
          ))}
          {cats.length > 1 && (
            <select className="input !py-1 text-sm min-w-0 max-w-full sm:max-w-[200px]" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
              <option value="">All categories</option>
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </div>
      </div>

      {!shown.length && <p className="text-slate-500">No questions match this filter.</p>}
      {shown.map(({ it, n, q }) => {
        const border = it.out === 'c' ? 'border-l-green-500' : it.out === 'w' ? 'border-l-red-500' : 'border-l-slate-400';
        return (
          <div key={it.id} className={`card border-l-4 ${border}`}>
            <div className="mb-2 flex justify-between text-xs text-slate-500">
              <span>Question {n}{q.category ? ` · ${q.category}` : ''}</span>
              <span>{it.t ? `${fmtDuration(it.t)} spent` : ''}</span>
            </div>
            <QuestionCard q={q} selection={it.sel || []} locked unanswered={it.out === 'u'} />
          </div>
        );
      })}

      <div className="flex items-center justify-center gap-3">
        <button className="btn-secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>← Prev</button>
        <span className="text-sm">Page {cur} / {pages}</span>
        <button className="btn-secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next →</button>
      </div>
    </div>
  );
}
