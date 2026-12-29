import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { EXAM } from '../lib/config.js';

const PAGE = 15;
const DEFAULT_BANK_KEY = 'mocktest.defaultBankId';

function getStoredDefaultBank() {
  try { return localStorage.getItem(DEFAULT_BANK_KEY); } catch { return null; }
}

function setStoredDefaultBank(id) {
  try { localStorage.setItem(DEFAULT_BANK_KEY, id); } catch { /* ignore */ }
}

export default function Admin() {
  const [banks, setBanks] = useState(null);
  const [defaultBankId, setDefaultBankId] = useState(() => getStoredDefaultBank());
  const [sel, setSel] = useState(null); // selected bank id for viewing details
  const [msg, setMsg] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const refresh = useCallback(async () => {
    const data = await api.banks();
    setBanks(data.banks);
    // Use localStorage value if set, otherwise fall back to server's default
    const storedDefault = getStoredDefaultBank();
    const effectiveDefault = (storedDefault && data.banks.some((b) => b.id === storedDefault))
      ? storedDefault
      : data.defaultBankId || data.banks[0]?.id || null;
    setDefaultBankId(effectiveDefault);
    setSel((s) => (data.banks.some((b) => b.id === s) ? s : effectiveDefault));
  }, []);
  useEffect(() => { refresh().catch((e) => setMsg({ ok: false, text: e.message })); }, [refresh]);

  const run = async (fn) => {
    setBusy(true);
    setMsg(null);
    try { await fn(); } catch (e) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };

  const describe = (r) =>
    r.status === 'imported' ? `Imported "${r.name}": ${r.bank.questionCount} questions, ${r.bank.warningCount} warnings`
    : r.status === 'duplicate' ? `Skipped "${r.name}" (already imported)`
    : `Failed "${r.name}": ${r.error}`;

  const upload = (file) => file && run(async () => {
    const r = await api.upload(file);
    setMsg({ ok: r.status !== 'failed', text: describe(r) });
    await refresh();
    if (fileRef.current) fileRef.current.value = '';
  });

  const rescan = () => run(async () => {
    const r = await api.rescan();
    setMsg({ ok: !r.error, text: r.error || `Scanned ${r.dir}: ` + (r.results.length ? r.results.map(describe).join('; ') : 'no PDFs found') });
    await refresh();
  });

  const del = (b) => window.confirm(`Delete "${b.name}" and its bookmarks? This cannot be undone.`) && run(async () => {
    await api.deleteBank(b.id);
    setMsg({ ok: true, text: `Deleted "${b.name}"` });
    await refresh();
  });

  const setDefault = (b) => run(async () => {
    // Save to localStorage immediately (works even in read-only mode)
    setStoredDefaultBank(b.id);
    setDefaultBankId(b.id);
    // Also try to save to server (will be skipped in read-only mode)
    await api.setDefaultBank(b.id).catch(() => {});
    setMsg({ ok: true, text: `"${b.name}" is now the default bank for tests` });
  });

  const clearBm = (bankId) => window.confirm(bankId ? 'Clear bookmarks for this bank?' : 'Clear ALL bookmarks?') && run(async () => {
    await api.clearBookmarks(bankId);
    setMsg({ ok: true, text: 'Bookmarks cleared' });
  });

  if (!banks) return <p className="text-slate-500">{msg ? msg.text : 'Loading…'}</p>;
  const bank = banks.find((b) => b.id === sel);

  return (
    <div className="min-w-0 space-y-4">
      <h1 className="text-xl font-semibold">Admin</h1>
      {msg && <p className={`rounded-md border p-3 text-sm ${msg.ok ? 'border-green-500 bg-green-50 dark:bg-green-950' : 'border-red-500 bg-red-50 dark:bg-red-950'}`}>{msg.text}</p>}

      <ExamSettings />

      <div className="card space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="w-full text-sm sm:w-auto" onChange={(e) => upload(e.target.files[0])} disabled={busy} />
          <button className="btn-secondary w-full sm:w-auto" onClick={rescan} disabled={busy}>Rescan PDF folder</button>
          <button className="btn-secondary w-full sm:ml-auto sm:w-auto" onClick={() => clearBm(null)} disabled={busy}>Clear all bookmarks</button>
        </div>
        {busy && <span className="text-sm text-slate-500">Working…</span>}
      </div>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase dark:bg-slate-700">
            <tr>{['', 'Name', 'Questions', 'Parser', 'Warnings', 'Imported', ''].map((h, i) => <th key={i} className="px-3 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {banks.map((b) => (
              <tr key={b.id} className="border-t border-slate-200 dark:border-slate-700">
                <td className="px-3 py-2"><input type="radio" checked={b.id === defaultBankId} onChange={() => b.id !== defaultBankId && setDefault(b)} disabled={busy} aria-label="Select bank for tests" /></td>
                <td className="px-3 py-2 font-medium">{b.name}{b.id === defaultBankId && <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 text-xs text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">used for tests</span>}</td>
                <td className="px-3 py-2">{b.questionCount}</td>
                <td className="px-3 py-2">{b.parser}</td>
                <td className="px-3 py-2">{b.warningCount}</td>
                <td className="px-3 py-2">{new Date(b.importedAt).toLocaleString()}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <button className="mr-2 text-indigo-600 underline" onClick={() => clearBm(b.id)}>Clear bookmarks</button>
                  <button className="text-red-600 underline" onClick={() => del(b)}>Delete</button>
                </td>
              </tr>
            ))}
            {!banks.length && <tr><td colSpan={7} className="px-3 py-4 text-slate-500">No banks imported. Upload a PDF or rescan the folder.</td></tr>}
          </tbody>
        </table>
      </div>

      {bank && <BankDetail key={bank.id} bank={bank} />}
    </div>
  );
}

function CategorySummary({ categories }) {
  const entries = Object.entries(categories);
  if (!entries.length) return <span className="text-slate-400">None</span>;

  // Group by domain
  const domains = {};
  for (const [cat] of entries) {
    const match = cat.match(/^Domain\s*(\d+)/i);
    const domain = match ? `Domain ${match[1]}` : 'Other';
    domains[domain] = (domains[domain] || 0) + 1;
  }
  const domainCount = Object.keys(domains).length;
  const skillCount = entries.length;

  const summary = domainCount > 1
    ? `${domainCount} domains, ${skillCount} skills`
    : `${skillCount} ${skillCount === 1 ? 'category' : 'categories'}`;

  // Group entries by domain for optgroup
  const grouped = {};
  for (const [cat, n] of entries) {
    const match = cat.match(/^Domain\s*(\d+)/i);
    const domain = match ? `Domain ${match[1]}` : 'Other';
    if (!grouped[domain]) grouped[domain] = [];
    grouped[domain].push({ cat, n });
  }

  return (
    <select className="input max-w-[200px] text-xs" defaultValue="">
      <option value="">{summary}</option>
      {Object.entries(grouped).map(([domain, items]) => (
        <optgroup key={domain} label={domain}>
          {items.map(({ cat, n }) => {
            const label = cat.replace(/^Domain\s*\d+:\s*/i, '');
            return <option key={cat} value={cat}>{label} ({n})</option>;
          })}
        </optgroup>
      ))}
    </select>
  );
}

function ExamSettings() {
  const stored = (() => {
    try { return localStorage.getItem('mocktest.adminDurationMinutes'); } catch { return null; }
  })();
  const [minutes, setMinutes] = useState(stored !== null ? String(stored) : String(EXAM.durationMinutes));
  const [saved, setSaved] = useState(false);

  function save() {
    const n = Number(minutes);
    if (!Number.isFinite(n) || n <= 0) return;
    try { localStorage.setItem('mocktest.adminDurationMinutes', String(n)); } catch {}
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function reset() {
    try { localStorage.removeItem('mocktest.adminDurationMinutes'); } catch {}
    setMinutes(String(EXAM.durationMinutes));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const isDefault = Number(minutes) === EXAM.durationMinutes && stored === null;

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">Exam settings</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm font-medium">
          Test duration (minutes)
          <input
            type="number"
            min="1"
            max="600"
            className="input mt-1 w-32"
            value={minutes}
            onChange={(e) => { setMinutes(e.target.value); setSaved(false); }}
          />
        </label>
        <button className="btn-primary" onClick={save}>Save</button>
        {!isDefault && <button className="btn-secondary" onClick={reset}>Reset to default ({EXAM.durationMinutes} min)</button>}
        {saved && <span className="text-sm text-green-600">Saved — applies to the next test started.</span>}
      </div>
    </div>
  );
}

// Highlight search terms in text
function Highlight({ text, search }) {
  if (!search || !text) return text;
  const regex = new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark key={i} className="rounded bg-yellow-200 px-0.5 dark:bg-yellow-500 dark:text-black">{part}</mark>
    ) : (
      part
    )
  );
}

function BankDetail({ bank }) {
  const [full, setFull] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ total: 0, questions: [] });
  const [open, setOpen] = useState(null);

  useEffect(() => { api.bank(bank.id).then(setFull).catch(() => {}); }, [bank.id]);
  useEffect(() => {
    const h = setTimeout(() => {
      api.bankQuestions(bank.id, { q, category: cat, page, limit: PAGE }).then(setRes).catch(() => {});
    }, 200);
    return () => clearTimeout(h);
  }, [bank.id, q, cat, page]);

  const pages = Math.max(1, Math.ceil(res.total / PAGE));
  const warnings = full?.warnings || [];

  return (
    <>
      <div className="card">
        <h2 className="mb-2 font-semibold">Parser warnings ({warnings.length})</h2>
        {!warnings.length && <p className="text-sm text-slate-500">None: every question has an answer and an expected option count.</p>}
        <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
          {warnings.map((w, i) => (
            <li key={i}><span className="mr-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900 dark:text-amber-100">{w.code}</span>{w.number != null && `Q${w.number}: `}{w.message}</li>
          ))}
        </ul>
      </div>

      <div className="card space-y-3">
        <div className="min-w-0 space-y-2">
          <h2 className="font-semibold">Questions ({res.total})</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input min-w-0 w-full sm:flex-1" placeholder="Search question, option or explanation…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            <select className="input min-w-0 w-full sm:w-auto sm:max-w-[280px]" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
              <option value="">All categories</option>
              {Object.entries(bank.categories).map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-3">
          {res.questions.map((x) => (
            <div key={x.id} className="rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              {/* Question Header */}
              <button
                className="flex w-full items-start gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700"
                onClick={() => setOpen(open === x.id ? null : x.id)}
              >
                <span className="shrink-0 rounded bg-indigo-100 px-2 py-1 font-mono text-xs font-medium text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                  Q{x.number}
                </span>
                <div className="flex-1">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      {x.type === 'multiple' ? 'Multiple Choice' : x.type === 'matrix' ? 'Matrix' : 'Single Choice'}
                    </span>
                    {x.category && <span className="text-xs text-slate-400">{x.category}</span>}
                  </div>
                  <p className="text-sm leading-relaxed">
                    <Highlight text={x.text.length > 200 && open !== x.id ? x.text.slice(0, 200) + '…' : x.text} search={q} />
                  </p>
                </div>
                <span className="shrink-0 text-slate-400">{open === x.id ? '▲' : '▼'}</span>
              </button>

              {/* Expanded Content */}
              {open === x.id && (
                <div className="border-t border-slate-200 dark:border-slate-700">
                  {/* Options */}
                  <div className="p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Options</h4>
                    <div className="space-y-2">
                      {x.type === 'matrix' ? (
                        x.rows.map((r, i) => (
                          <div key={i} className="flex items-start gap-2 rounded bg-slate-50 p-2 text-sm dark:bg-slate-900">
                            <span className="text-slate-500">•</span>
                            <span className="flex-1"><Highlight text={r.text} search={q} /></span>
                            <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-200">
                              {r.answer}
                            </span>
                          </div>
                        ))
                      ) : (
                        x.options.map((o) => (
                          <div
                            key={o.key}
                            className={`flex items-start gap-2 rounded p-2 text-sm ${
                              x.answers.includes(o.key)
                                ? 'bg-green-50 dark:bg-green-900/30'
                                : 'bg-slate-50 dark:bg-slate-900'
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                                x.answers.includes(o.key)
                                  ? 'bg-green-500 text-white'
                                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {o.key}
                            </span>
                            <span className={x.answers.includes(o.key) ? 'font-medium text-green-700 dark:text-green-300' : ''}>
                              <Highlight text={o.text} search={q} />
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Explanation */}
                  {x.explanation && (
                    <div className="border-t border-slate-200 bg-amber-50 p-4 dark:border-slate-700 dark:bg-amber-900/20">
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">Explanation</h4>
                      <p className="whitespace-pre-line text-sm leading-relaxed text-amber-900 dark:text-amber-100">
                        <Highlight text={x.explanation} search={q} />
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-3">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span className="text-sm">Page {page} / {pages}</span>
          <button className="btn-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      </div>
    </>
  );
}
