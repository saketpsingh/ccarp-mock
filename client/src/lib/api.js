async function req(method, url, body) {
  const opts = { method, headers: {} };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* no body */
  }
  if (!res.ok) throw Object.assign(new Error(data?.error || `Request failed (${res.status})`), { data, status: res.status });
  return data;
}

export const api = {
  setup: (bankId) => {
    const p = new URLSearchParams();
    if (bankId) p.set('bankId', bankId);
    return req('GET', `/api/test/setup?${p}`);
  },
  testQuestions: ({ category, questionType, bookmarked, bankId }) => {
    const p = new URLSearchParams();
    if (bankId) p.set('bankId', bankId);
    if (category) p.set('category', category);
    if (questionType) p.set('questionType', questionType);
    if (bookmarked) p.set('bookmarked', '1');
    return req('GET', `/api/test/questions?${p}`);
  },
  banks: () => req('GET', '/api/banks'),
  bank: (id) => req('GET', `/api/banks/${id}`),
  bankQuestions: (id, params) => req('GET', `/api/banks/${id}/questions?${new URLSearchParams(params)}`),
  deleteBank: (id) => req('DELETE', `/api/banks/${id}`),
  setDefaultBank: (id) => req('POST', `/api/banks/${id}/set-default`),
  upload: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return req('POST', '/api/banks/upload', fd);
  },
  rescan: () => req('POST', '/api/rescan'),
  bookmarks: (bankId) => req('GET', `/api/bookmarks/${bankId}`),
  setBookmark: (bankId, qid, bookmarked) => req('PUT', `/api/bookmarks/${bankId}/${qid}`, { bookmarked }),
  clearBookmarks: (bankId) => req('DELETE', bankId ? `/api/bookmarks/${bankId}` : '/api/bookmarks'),
  search: ({ q, category, bankId, page, limit }) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (category) p.set('category', category);
    if (bankId) p.set('bankId', bankId);
    if (page) p.set('page', String(page));
    if (limit) p.set('limit', String(limit));
    return req('GET', `/api/search?${p}`);
  },
  categories: () => req('GET', '/api/categories'),
};
