import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EXAM } from '../lib/config.js';
import { fmtDuration, maxScore } from '../lib/scoring.js';
import { clearHistory, getHistory } from '../lib/session.js';

export default function History() {
  const [list, setList] = useState(getHistory);

  if (!list.length) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
          <svg className="h-10 w-10 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">No History Yet</h1>
        <p className="mt-2 text-slate-500">Complete a test to see your results here.</p>
        <Link to="/" className="btn-primary mt-6 inline-flex">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Start a Test
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Test History</h1>
          <p className="mt-1 text-slate-500">Your last {EXAM.historyLimit} attempts</p>
        </div>
        <button
          className="btn-secondary text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
          onClick={() => {
            if (window.confirm('Clear all history? This cannot be undone.')) {
              clearHistory();
              setList([]);
            }
          }}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Clear History
        </button>
      </div>

      {/* History Cards for Mobile / Table for Desktop */}
      <div className="space-y-4 lg:hidden">
        {list.map((a) => (
          <div key={a.id} className="card animate-fade-in">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <div className="text-sm text-slate-500">{new Date(a.finishedAt).toLocaleDateString()}</div>
                <div className="text-xs text-slate-400">{new Date(a.finishedAt).toLocaleTimeString()}</div>
              </div>
              <span className={`badge ${a.passed ? 'badge-success' : a.passed === false ? 'badge-danger' : 'badge-neutral'}`}>
                {a.passed ? 'PASS' : a.passed === false ? 'FAIL' : `${a.percent}%`}
              </span>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                <div className="text-lg font-bold text-slate-800 dark:text-white">{a.correct}/{a.total}</div>
                <div className="text-xs text-slate-500">Correct</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{a.percent}%</div>
                <div className="text-xs text-slate-500">Score</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                <div className="text-lg font-bold text-slate-800 dark:text-white">{fmtDuration(a.timeTakenMs)}</div>
                <div className="text-xs text-slate-500">Time</div>
              </div>
            </div>

            <div className="flex gap-2">
              <Link to={`/result/${a.id}`} className="btn-secondary flex-1 text-center text-sm">Result</Link>
              <Link to={`/review/${a.id}`} className="btn-secondary flex-1 text-center text-sm">Review</Link>
              <Link to={`/analytics/${a.id}`} className="btn-primary flex-1 text-center text-sm">Analytics</Link>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="card hidden overflow-hidden !p-0 lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Date</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Category</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Questions</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Correct</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Score</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Result</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Time</th>
              <th className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {list.map((a) => (
              <tr key={a.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800 dark:text-white">{new Date(a.finishedAt).toLocaleDateString()}</div>
                  <div className="text-xs text-slate-500">{new Date(a.finishedAt).toLocaleTimeString()}</div>
                </td>
                <td className="px-4 py-3">
                  <span className="badge badge-neutral">{a.category || 'All'}</span>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  {a.attempted} / {a.total}
                </td>
                <td className="px-4 py-3">
                  <span className="font-medium text-green-600 dark:text-green-400">{a.correct}</span>
                  <span className="text-slate-400"> / {a.total}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="font-semibold text-slate-800 dark:text-white">{a.score}</span>
                  <span className="text-slate-400"> / {maxScore(a.total)}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-lg font-bold ${a.percent >= 70 ? 'text-green-600 dark:text-green-400' : a.percent >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                      {a.percent}%
                    </span>
                    {a.passed != null && (
                      <span className={`badge ${a.passed ? 'badge-success' : 'badge-danger'}`}>
                        {a.passed ? 'PASS' : 'FAIL'}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  {fmtDuration(a.timeTakenMs)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Link to={`/result/${a.id}`} className="rounded-lg px-2 py-1 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/30">
                      Result
                    </Link>
                    <Link to={`/review/${a.id}`} className="rounded-lg px-2 py-1 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/30">
                      Review
                    </Link>
                    <Link to={`/analytics/${a.id}`} className="rounded-lg px-2 py-1 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/30">
                      Analytics
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
