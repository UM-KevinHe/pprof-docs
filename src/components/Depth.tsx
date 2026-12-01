import type { ReactNode } from 'react';
/** A section heading for one of a model page's five depths. */
export function Depth({ id, n, children }: { id: string; n: number; children: ReactNode }) {
  return <h2 id={id}><span className="sec">{n}</span>{children}</h2>;
}

/** The same numbered heading, for a lesson's sections. */
export const Section = Depth;
