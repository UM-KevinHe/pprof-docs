import type { ReactNode } from 'react';
/** A figure plate spanning the reading column and the margin, with a numbered caption. */
export function Figure({ n, caption, children }: { n: number; caption: string; children: ReactNode }) {
  return (
    <figure className="wide plate">
      {children}
      <figcaption><b>Figure {n}.</b> {caption}</figcaption>
    </figure>
  );
}
