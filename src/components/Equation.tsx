import type { ReactNode } from 'react';
/** A display equation with its number at the right. */
export function Equation({ n, children }: { n: number | string; children: ReactNode }) {
  return <div className="eq">{children}<span className="no">({n})</span></div>;
}
