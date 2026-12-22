// Safe localStorage wrapper: private mode / quota / disabled storage must never crash the app.
export function load(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const KEYS = {
  session: 'mocktest.session', // questions + options of the running test (written once)
  progress: 'mocktest.progress', // answers / visited / current / time per question
  history: 'mocktest.history',
  theme: 'mocktest.theme',
};
