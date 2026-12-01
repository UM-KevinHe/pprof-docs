import { Children, isValidElement, type ReactNode } from 'react';
import { CodeTabBar } from './CodeTabBar';
import type { Lens } from './LensProvider';

const LANG: Record<string, Lens> = { r: 'r', python: 'python', py: 'python', scala: 'spark', spark: 'spark' };
function langOf(pre: ReactNode): Lens {
  if (!isValidElement(pre)) return 'python';
  const code = (pre.props as { children?: ReactNode }).children;
  const cls = isValidElement(code) ? ((code.props as { className?: string }).className ?? '') : '';
  return LANG[/language-(\w+)/.exec(cls)?.[1] ?? ''] ?? 'python';
}

/** One example per language; the reader's lens decides which shows. Fenced blocks: r, python, scala. */
export function CodeTabs({ children }: { children: ReactNode }) {
  const blocks = Children.toArray(children).filter(isValidElement);
  const langs = blocks.map(langOf);
  return (
    <div className="code wide" data-code>
      <CodeTabBar langs={langs} />
      {blocks.map((pre, i) => <div key={i} data-lang={langs[i]}>{pre}</div>)}
    </div>
  );
}
