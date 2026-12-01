'use client';
import { useEffect, useState } from 'react';

/** Pagefind's interface over the static index that `npm run build` writes to out/pagefind. */
export function SearchBox() {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = `${base}/pagefind/pagefind-ui.css`;
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = `${base}/pagefind/pagefind-ui.js`;
    s.onload = () => {
      const w = window as unknown as { PagefindUI: new (o: object) => unknown };
      new w.PagefindUI({ element: '#search', showSubResults: true, resetStyles: false });
    };
    s.onerror = () => setMissing(true);
    document.body.appendChild(s);
    return () => { s.remove(); css.remove(); };
  }, []);
  return (
    <>
      {missing && <p className="notice">The search index is built with the site. Run <code>npm run build</code>, then <code>npm run preview</code>.</p>}
      <div id="search" />
    </>
  );
}
