import { generated } from '@/lib/data';
import { sci } from '@/lib/draw';

type Q = { name: string; feature?: string; r: number; python: number; relDiff: number };
type Parity = { references: { r: string; python: string }; cases: { id: string; ties: string; fit: string; rows: number; strata: number; features: string[]; quantities: Q[] }[] };

const show = (x: number) => x.toPrecision(17).replace('-', '\u2212');
function split(a: string, b: string) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; }

/** Two implementations' values for one quantity, read from pprof_spark's fixtures at build time. */
export function ParityDigits({ ties = 'breslow', fit = 'default', name, feature }: { ties?: string; fit?: string; name: string; feature?: string }) {
  const p = generated<Parity>('parity/cox.json');
  const c = p.cases.find((x) => x.ties === ties && x.fit === fit);
  const q = c?.quantities.find((x) => x.name === name && (!feature || x.feature === feature));
  if (!c || !q) return null;
  const a = show(q.r), b = show(q.python), k = split(a, b);
  const sig = a.slice(0, k).replace(/[^0-9]/g, '').replace(/^0+/, '').length;
  return (
    <div className="plate">
      <h3 style={{ margin: '0 0 14px', fontSize: 19 }}>{q.name[0].toUpperCase() + q.name.slice(1)}{q.feature ? ` of ${q.feature}` : ''}</h3>
      <div className="digits">
        <span className="who">{p.references.r}</span><span className="num"><span className="same">{a.slice(0, k)}</span><span className="tail">{a.slice(k)}</span></span>
        <span className="who">{p.references.python}</span><span className="num"><span className="same">{b.slice(0, k)}</span><span className="tail">{b.slice(k)}</span></span>
        <span className="diff">Identical through {sig} significant digits; relative difference {sci(q.relDiff)}. Fixture {c.id}: {c.rows} rows, {c.strata} strata, {c.ties} ties.</span>
      </div>
    </div>
  );
}
