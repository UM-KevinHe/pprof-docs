import { generated } from '@/lib/data';
import { sci } from '@/lib/draw';

type Row = { id: string; label: string; status: string; experimental: boolean; ratios: { cls: string; ratio: number; case: string | null }[] };

const fmt = (v: number) => (v >= 0.01 ? String(+v.toPrecision(3)) : sci(v));
const pct = (v: number) => `${Math.max(2, Math.min(100, ((Math.log10(Math.max(v, 1e-7)) + 7) / 7) * 100))}%`;

/** The worst ratio of difference to tolerance for each class, read from pprof_spark's parity matrix. */
export function ParityBudget({ slug }: { slug: string }) {
  const d = generated<{ parity: Row[]; matrix: { url: string; commit: string } }>(`algorithms/${slug}.json`);
  return (
    <div className="wide">
      {d.parity.map((p) => (
        <div className="budget-block" key={p.id}>
          <h3>{p.label} <span className="small">{p.status}{p.experimental ? ', experimental' : ''}</span></h3>
          {p.ratios.length === 0 && <p className="small">The parity matrix records this row&rsquo;s status without worst ratios.</p>}
          <ul className="budget-list">
            {p.ratios.map((r) => (
              <li key={r.cls + r.ratio}>
                <span className="cls"><code>{r.cls}</code>{r.case && <span className="case">{r.case}</span>}</span>
                <span className="bar" aria-hidden="true"><i style={{ width: pct(r.ratio) }} /></span>
                <span className="val">{fmt(r.ratio)} of the tolerance</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="generated-note">Bars run on a log scale from 10⁻⁷ to 1, the tolerance limit. From <a href={d.matrix.url}>docs/parity/matrix.md</a> in pprof_spark at commit {d.matrix.commit.slice(0, 7)}.</p>
    </div>
  );
}
