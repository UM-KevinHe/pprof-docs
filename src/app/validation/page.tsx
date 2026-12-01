import Link from 'next/link';
import { generated } from '@/lib/data';
import { sci } from '@/lib/draw';

export const metadata = { title: 'Validation: pprof' };
type Tol = { source: { url: string; commit: string }; classes: { name: string; compares: string; limit: string }[] };
type Parity = { source: { commit: string }; references: { r: string; python: string }; cases: { id: string; ties: string; fit: string; rows: number; strata: number; quantities: { name: string; feature?: string; relDiff: number }[] }[] };

export default function Validation() {
  const tol = generated<Tol>('validation/tolerances.json');
  const par = generated<Parity>('parity/cox.json');
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Validation</li></ol>
        <h1>Validation</h1>
        <p className="lede">Every implementation is checked against an independent reference. The tables on this page are read from pprof_spark&rsquo;s project context and test fixtures each time the site is built.</p>
      </div>
      <div className="wrap" style={{ paddingBottom: 80, maxWidth: 1100 }}>
        <h2 id="status">How to read a status</h2>
        <p className="hub-lead">The ladder says how far an implementation has been checked; a lifecycle tag says whether its interface may still change.</p>
        <ol className="rungs">
          <li><span className="ladder" data-level="1"><i /><i /><i /><i /></span><b>Planned</b><span>On a roadmap; no code yet.</span></li>
          <li><span className="ladder" data-level="2"><i /><i /><i /><i /></span><b>In progress</b><span>Code exists, but it is not complete or not yet checked.</span></li>
          <li><span className="ladder" data-level="3"><i /><i /><i /><i /></span><b>Available</b><span>Implemented and tested within its own package.</span></li>
          <li><span className="ladder" data-level="4"><i /><i /><i /><i /></span><b>Verified</b><span>Matches an independent reference within stated tolerances.</span></li>
        </ol>
        <h2 id="parity" style={{ marginTop: 48 }}>Cox model: pprof_py against R</h2>
        <div className="table-scroll"><table className="data">
          <thead><tr><th scope="col">Case</th><th scope="col">Ties</th><th scope="col">Quantity</th><th scope="col">Relative difference</th></tr></thead>
          <tbody>
            {par.cases.flatMap((c) => c.quantities.map((q, i) => (
              <tr key={`${c.ties}-${i}`}><td>{c.id}, {c.rows} rows, {c.strata} strata</td><td>{c.ties}, {c.fit} convergence</td><td>{q.name}{q.feature ? ` of ${q.feature}` : ''}</td><td className="tnum">{sci(q.relDiff)}</td></tr>
            )))}
          </tbody>
        </table></div>
        <p className="generated-note">References: {par.references.r}; {par.references.python}. Read from pprof_spark&rsquo;s fixtures at commit {par.source.commit.slice(0, 7)}.</p>
        <h2 id="tolerances" style={{ marginTop: 48 }}>Tolerance classes</h2>
        <div className="table-scroll"><table className="data tol">
          <thead><tr><th scope="col">Class</th><th scope="col">What it compares</th><th scope="col">Limit</th></tr></thead>
          <tbody>{tol.classes.map((c) => <tr key={c.name}><td><code>{c.name}</code></td><td>{c.compares}</td><td className="tnum">{c.limit}</td></tr>)}</tbody>
        </table></div>
        <p className="generated-note">From <a href={tol.source.url}>docs/PROJECT_CONTEXT.md</a> at commit {tol.source.commit.slice(0, 7)}.</p>
      </div>
    </>
  );
}
