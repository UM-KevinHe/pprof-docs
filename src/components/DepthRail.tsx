'use client';
import { useEffect, useState, type ReactNode } from 'react';

/** The depth rail: follows the scroll and jumps to a depth. Becomes a tab strip on phones (CSS). */
export function DepthRail({ title, items, children }: { title: string; items: { id: string; label: string }[]; children?: ReactNode }) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      let c = 0;
      items.forEach((it, i) => {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) c = i;
      });
      setCurrent(c);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [items]);
  return (
    <nav className="rail" aria-label={title}>
      <p className="rail-title">{title}</p>
      <ol>
        {items.map((it, i) => (
          <li key={it.id}>
            <a href={`#${it.id}`} className={i === current ? 'is-current' : i < current ? 'is-past' : ''} aria-current={i === current ? 'location' : undefined}>
              <span className="dot" /><span><span className="num">{i + 1}</span>{it.label}</span>
            </a>
          </li>
        ))}
      </ol>
      {children}
    </nav>
  );
}
