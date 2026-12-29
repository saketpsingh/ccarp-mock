import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { EXAM, getEffectiveDuration } from '../lib/config.js';
import { shuffle } from '../lib/scoring.js';
import { clearSession, getSession, startSession } from '../lib/session.js';

const DEFAULT_BANK_KEY = 'mocktest.defaultBankId';
function getStoredDefaultBank() {
  try { return localStorage.getItem(DEFAULT_BANK_KEY); } catch { return null; }
}

export default function Start() {
  const nav = useNavigate();
  const [setup, setSetup] = useState(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('');
  const [questionType, setQuestionType] = useState('');
  const [randQ, setRandQ] = useState(false);
  const [randO, setRandO] = useState(false);
  const [onlyBm, setOnlyBm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(() => {
    const s = getSession();
    return s && Date.now() < s.endsAt + 5000 ? s : null;
  });

  useEffect(() => {
    const bankId = getStoredDefaultBank();
    api.setup(bankId).then(setSetup).catch((e) => setError(e.message));
  }, []);

  async function start() {
    setError('');
    if (active && !window.confirm('A test is in progress. Starting a new one discards it. Continue?')) return;
    setBusy(true);
    try {
      const bankId = getStoredDefaultBank();
      const data = await api.testQuestions({ category, questionType, bookmarked: onlyBm, bankId });
      if (!data.questions.length) {
        setError(onlyBm ? 'No bookmarked questions match this selection.' : 'No questions found for this selection.');
        return;
      }
      let questions = randQ ? shuffle(data.questions) : data.questions;
      if (randO) questions = questions.map((q) => (q.type === 'matrix' ? q : { ...q, options: shuffle(q.options) }));
      startSession({
        bankId: data.bankId,
        bankName: data.bankName,
        category,
        options: { randQ, randO, onlyBm, questionType },
        questions,
      });
      nav('/test');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !setup) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <svg className="h-8 w-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Connection Error</h2>
        <p className="mt-2 text-slate-600 dark:text-slate-400">Could not reach the server: {error}</p>
        <button className="btn-secondary mt-4" onClick={() => window.location.reload()}>
          Try Again
        </button>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="flex items-center gap-3 text-slate-500">
          <svg className="h-6 w-6 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-lg">Loading...</span>
        </div>
      </div>
    );
  }

  if (!setup.bank) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/30">
          <svg className="h-10 w-10 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">No Question Bank</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">
          Import a PDF to get started with practice questions.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link to="/admin" className="btn-primary">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Import PDF
          </Link>
        </div>
        <div className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-4 text-left dark:border-slate-700 dark:bg-slate-800/50">
          <h3 className="font-medium text-slate-800 dark:text-white">Quick Start</h3>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-slate-600 dark:text-slate-400">
            <li>Place PDF files in the <code className="rounded bg-slate-200 px-1 dark:bg-slate-700">docs</code> folder</li>
            <li>Go to <Link to="/admin" className="text-indigo-600 hover:underline dark:text-indigo-400">Admin</Link> and click "Rescan PDF folder"</li>
            <li>Or upload a PDF directly in Admin</li>
          </ol>
        </div>
      </div>
    );
  }

  const count = (() => {
    if (questionType) return setup.typeCounts?.[questionType] ?? '?';
    if (category) return setup.categories.find((c) => c.name === category)?.count ?? '?';
    return setup.bank.questionCount;
  })();
  const neg = EXAM.negativeMarking ? `−${EXAM.negativeMarksPerWrong} per wrong` : 'No negative marking';
  const duration = getEffectiveDuration();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Active Test Banner */}
      {active && (
        <div className="animate-fade-in rounded-xl border-2 border-amber-400 bg-amber-50 p-4 dark:border-amber-500 dark:bg-amber-900/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-200 dark:bg-amber-800">
                <svg className="h-5 w-5 text-amber-700 dark:text-amber-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-amber-800 dark:text-amber-200">Test in Progress</h3>
                <p className="text-sm text-amber-700 dark:text-amber-300">{active.questions.length} questions</p>
              </div>
            </div>
            <div className="flex gap-2 sm:ml-auto">
              <Link to="/test" className="btn-primary flex-1 text-center sm:flex-none">Resume</Link>
              <button className="btn-secondary flex-1 sm:flex-none" onClick={() => { clearSession(); setActive(null); }}>Discard</button>
            </div>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="card space-y-6">
        {/* Header */}
        <div className="border-b border-slate-200 pb-6 dark:border-slate-700">
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">{EXAM.name}</h1>
          <p className="mt-1 text-slate-500 dark:text-slate-400">Mock Test Practice</p>

          {/* Exam Info Cards */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-indigo-50 p-3 text-center dark:bg-indigo-900/30">
              <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{duration}</div>
              <div className="text-xs text-indigo-700 dark:text-indigo-300">Minutes</div>
            </div>
            <div className="rounded-lg bg-green-50 p-3 text-center dark:bg-green-900/30">
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">+{EXAM.marksPerQuestion}</div>
              <div className="text-xs text-green-700 dark:text-green-300">Per Correct</div>
            </div>
            <div className="rounded-lg bg-red-50 p-3 text-center dark:bg-red-900/30">
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">{EXAM.negativeMarking ? `−${EXAM.negativeMarksPerWrong}` : '0'}</div>
              <div className="text-xs text-red-700 dark:text-red-300">Per Wrong</div>
            </div>
            <div className="rounded-lg bg-purple-50 p-3 text-center dark:bg-purple-900/30">
              <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{EXAM.passPercent ?? '—'}%</div>
              <div className="text-xs text-purple-700 dark:text-purple-300">Pass Mark</div>
            </div>
          </div>
        </div>

        {/* Configuration */}
        <div className="space-y-4">
          <h2 className="font-semibold text-slate-800 dark:text-white">Configure Your Test</h2>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="block min-w-0">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Category</span>
              <select className="input mt-1.5 w-full min-w-0" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {setup.categories.map((c) => (
                  <option key={c.name} value={c.name}>{c.name} ({c.count})</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Question Type</span>
              <select className="input mt-1.5 w-full" value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
                <option value="">All types ({setup.bank.questionCount})</option>
                {setup.typeCounts?.single > 0 && (
                  <option value="single">Single choice ({setup.typeCounts.single})</option>
                )}
                {setup.typeCounts?.multiple > 0 && (
                  <option value="multiple">Multiple choice ({setup.typeCounts.multiple})</option>
                )}
              </select>
            </label>
          </div>

          {/* Options */}
          <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
            <h3 className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">Options</h3>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  checked={randQ}
                  onChange={(e) => setRandQ(e.target.checked)}
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">Randomize question order</span>
              </label>
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  checked={randO}
                  onChange={(e) => setRandO(e.target.checked)}
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">Randomize option order</span>
              </label>
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  checked={onlyBm}
                  onChange={(e) => setOnlyBm(e.target.checked)}
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Only bookmarked questions
                  <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs dark:bg-slate-700">
                    {setup.bookmarked} saved
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Start Button */}
        <button
          className="btn-primary w-full py-3 text-base"
          disabled={busy}
          onClick={start}
        >
          {busy ? (
            <>
              <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Starting...
            </>
          ) : (
            <>
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {onlyBm ? 'Start Test' : `Start Test (${count} questions)`}
            </>
          )}
        </button>
      </div>

      {/* Bank Info */}
      <div className="text-center text-sm text-slate-500">
        Using: <span className="font-medium">{setup.bank.name}</span>
      </div>
    </div>
  );
}
