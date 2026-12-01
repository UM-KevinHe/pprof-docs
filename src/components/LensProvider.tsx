'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lens = 'r' | 'python' | 'spark';
export const LENS_NAME: Record<Lens, string> = { r: 'R', python: 'Python', spark: 'Spark' };
const LensContext = createContext<{ lens: Lens; setLens: (l: Lens) => void }>({ lens: 'python', setLens: () => {} });

/** The reader's language, shared by every page: CSS hides the other languages' [data-lang] blocks. */
export function LensProvider({ children }: { children: ReactNode }) {
  const [lens, setState] = useState<Lens>('python');
  useEffect(() => {
    const d = document.documentElement.dataset.lens;
    if (d === 'r' || d === 'python' || d === 'spark') setState(d);
  }, []);
  const setLens = useCallback((l: Lens) => {
    setState(l);
    document.documentElement.dataset.lens = l;
    try { localStorage.setItem('pprof-lens', l); } catch { /* private mode: the choice lasts this page only */ }
    window.dispatchEvent(new CustomEvent('pprof:lens', { detail: l }));
  }, []);
  return <LensContext.Provider value={{ lens, setLens }}>{children}</LensContext.Provider>;
}
export const useLens = () => useContext(LensContext);
