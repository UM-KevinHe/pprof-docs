'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useLens, type Lens } from './LensProvider';

/** On an API page the page's language becomes the lens; choosing another language opens the same model's page in that package. */
export function LensSync({ lang, targets }: { lang: Lens; targets: Partial<Record<Lens, string>> }) {
  const { setLens } = useLens();
  const router = useRouter();
  const ready = useRef(false);
  useEffect(() => {
    setLens(lang);
    const t = setTimeout(() => { ready.current = true; }, 0);
    return () => clearTimeout(t);
  }, [lang, setLens]);
  useEffect(() => {
    const on = (e: Event) => {
      const l = (e as CustomEvent<Lens>).detail;
      if (!ready.current || l === lang) return;
      const href = targets[l];
      if (href) router.push(href);
    };
    window.addEventListener('pprof:lens', on);
    return () => window.removeEventListener('pprof:lens', on);
  }, [lang, targets, router]);
  return null;
}
