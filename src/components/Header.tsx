'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Mark } from './Mark';
import { LENS_NAME, useLens, type Lens } from './LensProvider';

const NAV = [
  { href: '/learn/', label: 'Learn', key: 'learn' },
  { href: '/models/', label: 'Models', key: 'models' },
  { href: '/algorithms/', label: 'Algorithms', key: 'algorithms' },
  { href: '/packages/', label: 'Packages', key: 'packages' },
  { href: '/validation/', label: 'Validation', key: 'validation' },
];

export function Header() {
  const path = usePathname() || '/';
  const { lens, setLens } = useLens();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const t = document.documentElement.getAttribute('data-theme');
    setDark(t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);
  const toggleTheme = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('pprof-theme', next); } catch { /* not remembered */ }
    setDark(!dark);
  };
  const section = path.split('/')[1] || '';
  return (
    <header className="site">
      <div className="wrap">
        <Link className="brand" href="/" aria-label="pprof home"><Mark /><span className="word">pprof</span></Link>
        <nav className={`primary${open ? ' is-open' : ''}`} id="primary-nav" aria-label="Primary">
          {NAV.map((n) => (
            <Link key={n.key} href={n.href} aria-current={section === n.key ? 'page' : undefined}>{n.label}</Link>
          ))}
        </nav>
        <div className="header-tools">
          <Link className="search-trigger" href="/search/" aria-label="Search the documentation">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" strokeLinecap="round" /></svg>
            <span>Search</span>
          </Link>
          <div className="lens-wrap" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="lens-label" id="lens-label">Code in</span>
            <div className="seg solid" role="group" aria-labelledby="lens-label">
              {(['r', 'python', 'spark'] as Lens[]).map((l) => (
                <button key={l} type="button" aria-pressed={lens === l} onClick={() => setLens(l)}>{LENS_NAME[l]}</button>
              ))}
            </div>
          </div>
          <button className="icon-btn" type="button" onClick={toggleTheme} aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
            {dark
              ? <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10" cy="10" r="3.6" /><path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" strokeLinecap="round" /></svg>
              : <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z" strokeLinejoin="round" /></svg>}
          </button>
          <button className="icon-btn menu-btn" type="button" aria-label="Open menu" aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen(!open)}>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>
    </header>
  );
}
