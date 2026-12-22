import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Palette from '../components/Palette.jsx';
import QuestionCard from '../components/QuestionCard.jsx';
import { api } from '../lib/api.js';
import { fmtDuration, isCorrect, maxScore } from '../lib/scoring.js';
import { addAttempt, buildAttempt, clearSession, getProgress, getSession, liveStats, saveProgress } from '../lib/session.js';

export default function Test() {
  const [session] = useState(getSession);
  if (!session) return <Navigate to="/" replace />;
  return <TestRunner session={session} />;
}

function Stat({ label, value, warn }) {
  return (
    <div className="card !p-3 text-center">
      <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`text-lg font-semibold ${warn ? 'text-red-600' : ''}`}>{value}</div>
    </div>
  );
}

function TestRunner({ session }) {
  const nav = useNavigate();
  const qs = session.questions;
  const [progress, setProgress] = useState(() => getProgress() || { answers: {}, visited: {}, current: 0, timePerQ: {} });
  const [drafts, setDrafts] = useState({}); // unsubmitted selections for multi / matrix questions
  const [now, setNow] = useState(Date.now());
  const [bookmarks, setBookmarks] = useState(new Set());
  const submitted = useRef(false);
  const enteredAt = useRef(Date.now());
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const idx = Math.min(progress.current, qs.length - 1);
  const q = qs[idx];
  const answer = progress.answers[q.id];
  const remainingMs = session.endsAt - now;

  const update = useCallback((fn) => {
    setProgress((p) => {
      const next = fn(p);
      progressRef.current = next;
      saveProgress(next);
      return next;
    });
  }, []);

  // add the time spent on the current question since we last looked
  const commitTime = useCallback(() => {
    const p = progressRef.current;
    const cur = qs[Math.min(p.current, qs.length - 1)];
    const t = Date.now() - enteredAt.current;
    enteredAt.current = Date.now();
    return { ...p, timePerQ: { ...p.timePerQ, [cur.id]: (p.timePerQ[cur.id] || 0) + t } };
  }, [qs]);

  const finish = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    const p = commitTime();
    const attempt = buildAttempt(session, p);
    addAttempt(attempt);
    clearSession();
    nav(`/result/${attempt.id}`, { replace: true });
  }, [commitTime, nav, session]);

  // timestamp-based countdown: survives refresh, auto-submits at 0
  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= session.endsAt) finish();
    };
    tick();
    const h = setInterval(tick, 1000);
    return () => clearInterval(h);
  }, [session.endsAt, finish]);

  useEffect(() => {
    api.bookmarks(session.bankId).then((r) => setBookmarks(new Set(r.ids))).catch(() => {});
  }, [session.bankId]);

  // persist time-on-question when the tab is closed / hidden
  useEffect(() => {
    const flush = () => {
      if (submitted.current) return;
      const p = commitTime();
      progressRef.current = p;
      saveProgress(p);
    };
    const onVis = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [commitTime]);

  const goto = useCallback((i) => {
    if (i < 0 || i >= qs.length) return;
    const p = commitTime();
    enteredAt.current = Date.now();
    update(() => ({ ...p, current: i, visited: { ...p.visited, [qs[i].id]: true } }));
  }, [commitTime, qs, update]);

  const lock = useCallback((selection) => {
    const cur = qs[progressRef.current.current];
    if (progressRef.current.answers[cur.id]) return;
    const p = commitTime();
    update(() => ({ ...p, answers: { ...p.answers, [cur.id]: { selection, correct: isCorrect(cur, selection), at: Date.now() } } }));
  }, [commitTime, qs, update]);

  const draft = drafts[q.id] || [];
  const setDraft = (sel) => setDrafts((d) => ({ ...d, [q.id]: sel }));

  const onPick = (key) => {
    if (answer) return;
    if (q.type === 'single') lock([key]);
    else setDraft(draft.includes(key) ? draft.filter((k) => k !== key) : [...draft, key]);
  };
  const onMatrix = (row, choice) => {
    if (answer) return;
    const next = q.rows.map((_, i) => draft[i] || '');
    next[row] = choice;
    setDraft(next);
  };
  const submitDraft = () => {
    const ok = q.type === 'matrix' ? q.rows.every((_, i) => draft[i]) : draft.length > 0;
    if (ok) lock(draft);
  };

  // keyboard: ← → navigate, A–H choose an option, Enter submits multi-answer
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') goto(idx + 1);
      else if (e.key === 'ArrowLeft') goto(idx - 1);
      else if (e.key === 'Enter' && !answer && q.type !== 'single') submitDraft();
      else if (/^[a-hA-H]$/.test(e.key) && q.type !== 'matrix') {
        const opt = q.options[e.key.toUpperCase().charCodeAt(0) - 65];
        if (opt) onPick(opt.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function toggleBookmark() {
    const on = !bookmarks.has(q.id);
    setBookmarks((s) => {
      const n = new Set(s);
      on ? n.add(q.id) : n.delete(q.id);
      return n;
    });
    try {
      await api.setBookmark(session.bankId, q.id, on);
    } catch {
      setBookmarks((s) => {
        const n = new Set(s);
        on ? n.delete(q.id) : n.add(q.id);
        return n;
      });
    }
  }

  function confirmFinish() {
    const left = qs.length - Object.keys(progress.answers).length;
    if (window.confirm(left ? `You have ${left} unanswered question(s). Submit the test now?` : 'Submit the test?')) finish();
  }

  const s = liveStats(session, progress);
  const selection = answer ? answer.selection : draft;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          <Stat label="Total" value={s.total} />
          <Stat label="Done" value={s.attempted} />
          <Stat label="Left" value={s.remaining} />
          <Stat label="Score" value={`${s.score}/${maxScore(s.total)}`} />
          <Stat label="Time" value={fmtDuration(remainingMs)} warn={remainingMs < 5 * 60_000} />
        </div>

        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Question {idx + 1} of {qs.length}
              {q.type === 'multiple' && ' · multiple answers'}
              {q.type === 'matrix' && ' · match each statement'}
            </span>
            <button onClick={toggleBookmark} className={`text-2xl leading-none ${bookmarks.has(q.id) ? 'text-yellow-500' : 'text-slate-400 hover:text-yellow-500'}`} title="Bookmark this question" aria-label="Toggle bookmark">
              {bookmarks.has(q.id) ? '★' : '☆'}
            </button>
          </div>

          <QuestionCard q={q} selection={selection} locked={!!answer} onPick={onPick} onMatrix={onMatrix} onSubmit={submitDraft} />

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
            <button className="btn-secondary text-sm" disabled={idx === 0} onClick={() => goto(idx - 1)}>← Prev</button>
            <button className="btn-secondary text-sm" disabled={idx === qs.length - 1} onClick={() => goto(idx + 1)}>Next →</button>
            <button className="btn-danger ml-auto text-sm" onClick={confirmFinish}>Finish</button>
          </div>
          <p className="mt-3 hidden text-xs text-slate-500 sm:block">Shortcuts: ← / → navigate · A–{String.fromCharCode(64 + Math.max(q.options.length, 1))} choose · Enter submits multi-answer</p>
        </div>
      </div>

      <aside className="card h-fit lg:sticky lg:top-16">
        <h2 className="mb-3 text-sm font-semibold">Question palette</h2>
        <Palette questions={qs} current={idx} answers={progress.answers} visited={progress.visited} bookmarks={bookmarks} onJump={goto} />
      </aside>
    </div>
  );
}
