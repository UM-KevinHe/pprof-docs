import type { Impl } from '@/lib/data';

const LABEL = { none: 'Not available', planned: 'Planned', 'in-progress': 'In progress', available: 'Available', verified: 'Verified' } as const;
const LEVEL = { none: 0, planned: 1, 'in-progress': 2, available: 3, verified: 4 } as const;
const WHY = {
  experimental: 'Matches its references; the interface may change until the package-level scale test',
  superseded: 'Still works; a better replacement exists',
  deprecated: 'Will be removed; use the replacement named on its page',
} as const;

export function Ladder({ level }: { level: number }) {
  return <span className="ladder" data-level={level}><i /><i /><i /><i /></span>;
}

/** The verification ladder, plus a lifecycle tag when the interface may still change. */
export function Status({ impl, long = false }: { impl: Impl; long?: boolean }) {
  const level = LEVEL[impl.status];
  if (!level) return <span className="status none">&mdash;<span className="visually-hidden">{LABEL.none}</span></span>;
  return (
    <span className="status">
      <Ladder level={level} />
      {LABEL[impl.status]}{long && impl.status === 'verified' && impl.reference ? ` against ${impl.reference}` : ''}
      {impl.lifecycle && <span className="life" title={WHY[impl.lifecycle]}>{impl.lifecycle[0].toUpperCase() + impl.lifecycle.slice(1)}</span>}
    </span>
  );
}
