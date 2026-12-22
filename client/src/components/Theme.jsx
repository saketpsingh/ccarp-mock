import { createContext, useContext, useEffect, useState } from 'react';
import { load, save, KEYS } from '../lib/storage.js';

const Ctx = createContext({ dark: false, toggle: () => {} });
export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    const t = load(KEYS.theme);
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  const toggle = () =>
    setDark((d) => {
      save(KEYS.theme, d ? 'light' : 'dark');
      return !d;
    });
  return <Ctx.Provider value={{ dark, toggle }}>{children}</Ctx.Provider>;
}
