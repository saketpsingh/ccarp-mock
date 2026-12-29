import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const PAGE = 20;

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

export default function Search() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [bankId, setBankId] = useState('');
  const [page, setPage] = useState(1);
  const [results, setResults] = useState({ total: 0, results: [] });
  const [categories, setCategories] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    api.banks().then((data) => setBanks(data.banks || [])).catch(() => {});
    api.categories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults({ total: 0, results: [] });
      return;
    }
    setLoading(true);
    const h = setTimeout(() => {
      api.search({ q: query, category, bankId, page, limit: PAGE })
        .then(setResults)
        .catch(() => setResults({ total: 0, results: [] }))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(h);
  }, [query, category, bankId, page]);

  const pages = Math.max(1, Math.ceil(results.total / PAGE));

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Search Questions</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Search across all imported question banks
        </p>
      </div>

      {/* Search Controls */}
      <div className="card space-y-4">
        {/* Search Input */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            className="input w-full py-3 pl-10 text-lg"
            placeholder="Search questions, options, or explanations..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            autoFocus
          />
          {query && (
            <button
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
              onClick={() => { setQuery(''); setPage(1); }}
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:flex sm:flex-wrap">
          <select
            className="input w-full min-w-0 sm:w-auto sm:min-w-[180px] sm:max-w-[280px]"
            value={bankId}
            onChange={(e) => { setBankId(e.target.value); setPage(1); }}
          >
            <option value="">All question banks</option>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>{b.name} ({b.questionCount})</option>
            ))}
          </select>
          <select
            className="input w-full min-w-0 sm:w-auto sm:min-w-[180px] sm:max-w-[280px]"
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {(bankId || category) && (
            <button
              className="text-sm text-indigo-600 hover:text-indigo-800 dark:text-indigo-400"
              onClick={() => { setBankId(''); setCategory(''); setPage(1); }}
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Results Summary */}
        {loading && (
          <div className="flex items-center gap-2 text-slate-500">
            <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span>Searching...</span>
          </div>
        )}

        {!loading && query.trim() && (
          <p className="text-slate-600 dark:text-slate-400">
            Found <span className="font-semibold text-indigo-600 dark:text-indigo-400">{results.total}</span> question{results.total !== 1 ? 's' : ''} matching "<span className="font-medium">{query}</span>"
          </p>
        )}
      </div>

      {/* Results */}
      {results.results.length > 0 && (
        <div className="space-y-4">
          {results.results.map((item, idx) => {
            const q = item.question;
            const isOpen = expanded === `${item.bankId}-${q.id}`;
            return (
              <div
                key={`${item.bankId}-${q.id}-${idx}`}
                className="rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
              >
                {/* Question Header */}
                <button
                  className="flex w-full items-start gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700"
                  onClick={() => setExpanded(isOpen ? null : `${item.bankId}-${q.id}`)}
                >
                  <span className="shrink-0 rounded bg-indigo-100 px-2 py-1 font-mono text-xs font-medium text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                    Q{q.number}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        {item.bankName}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                        {q.type === 'multiple' ? 'Multiple Choice' : q.type === 'matrix' ? 'Matrix' : 'Single Choice'}
                      </span>
                      {q.category && (
                        <span className="text-xs text-slate-400 truncate max-w-[200px]" title={q.category}>
                          {q.category}
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed">
                      <Highlight
                        text={q.text.length > 250 && !isOpen ? q.text.slice(0, 250) + '…' : q.text}
                        search={query}
                      />
                    </p>
                  </div>
                  <span className="shrink-0 text-slate-400">{isOpen ? '▲' : '▼'}</span>
                </button>

                {/* Expanded Content */}
                {isOpen && (
                  <div className="border-t border-slate-200 dark:border-slate-700">
                    {/* Options */}
                    <div className="p-4">
                      <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Options</h4>
                      <div className="space-y-2">
                        {q.type === 'matrix' ? (
                          q.rows?.map((r, i) => (
                            <div key={i} className="flex items-start gap-2 rounded bg-slate-50 p-3 text-sm dark:bg-slate-900">
                              <span className="text-slate-500">•</span>
                              <span className="flex-1">
                                <Highlight text={r.text} search={query} />
                              </span>
                              <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-200">
                                {r.answer}
                              </span>
                            </div>
                          ))
                        ) : (
                          q.options?.map((o) => (
                            <div
                              key={o.key}
                              className={`flex items-start gap-3 rounded p-3 text-sm ${
                                q.answers?.includes(o.key)
                                  ? 'bg-green-50 dark:bg-green-900/30'
                                  : 'bg-slate-50 dark:bg-slate-900'
                              }`}
                            >
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                                  q.answers?.includes(o.key)
                                    ? 'bg-green-500 text-white'
                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {o.key}
                              </span>
                              <span className={q.answers?.includes(o.key) ? 'font-medium text-green-700 dark:text-green-300' : ''}>
                                <Highlight text={o.text} search={query} />
                              </span>
                              {q.answers?.includes(o.key) && (
                                <span className="ml-auto text-green-500">✓</span>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Explanation */}
                    {q.explanation && (
                      <div className="border-t border-slate-200 bg-amber-50 p-4 dark:border-slate-700 dark:bg-amber-900/20">
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                          Explanation
                        </h4>
                        <p className="whitespace-pre-line text-sm leading-relaxed text-amber-900 dark:text-amber-100">
                          <Highlight text={q.explanation} search={query} />
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-4 py-4">
              <button
                className="btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                ← Previous
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                Page <span className="font-medium">{page}</span> of <span className="font-medium">{pages}</span>
              </span>
              <button
                className="btn-secondary"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Empty States */}
      {!loading && query.trim() && results.total === 0 && (
        <div className="rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 py-12 text-center dark:border-slate-700 dark:bg-slate-800/50">
          <svg className="mx-auto h-12 w-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-slate-700 dark:text-slate-300">No results found</h3>
          <p className="mt-1 text-slate-500">
            No questions match "<span className="font-medium">{query}</span>"
          </p>
          <p className="mt-3 text-sm text-slate-400">Try different keywords or clear your filters</p>
        </div>
      )}

      {!query.trim() && (
        <div className="rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 py-12 text-center dark:border-slate-700 dark:bg-slate-800/50">
          <svg className="mx-auto h-12 w-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-slate-700 dark:text-slate-300">Search questions</h3>
          <p className="mt-1 text-slate-500">Enter a search term to find questions across all banks</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
            <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-600 dark:bg-slate-700 dark:text-slate-300">question text</span>
            <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-600 dark:bg-slate-700 dark:text-slate-300">options</span>
            <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-600 dark:bg-slate-700 dark:text-slate-300">explanations</span>
          </div>
        </div>
      )}
    </div>
  );
}
