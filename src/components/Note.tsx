import type { ReactNode } from 'react';
const KIND = { theory: 'Theory.', impl: 'Implementation.', review: 'Review note.', perf: 'Performance.' } as const;
/** A margin note: established theory, what the code does, or a gap a review found. */
export function Note({ kind = 'theory', children }: { kind?: keyof typeof KIND; children: ReactNode }) {
  return <aside className={`note ${kind === 'perf' ? 'impl' : kind}`}><span className="kind">{KIND[kind]}</span> {children}</aside>;
}
