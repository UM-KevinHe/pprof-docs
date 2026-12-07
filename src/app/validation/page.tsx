import Link from 'next/link';
import { generated } from '@/lib/data';
import { sci } from '@/lib/draw';
import { R_CONFORMANCE } from '@/lib/rConformance';
import { RConformance, RConformanceBound } from '@/components/RConformance';
import '@/styles/conformance.css';

export const metadata = { title: 'Validation: pprof' };
type Tol = { source: { url: string; commit: string }; classes: { name: string; compares: string; limit: string }[] };
type Parity = { source: { commit: string }; references: { r: string; python: string }; cases: { id: string; ties: string; fit: string; rows: number; strata: number; quantities: { name: string; feature?: string; relDiff: number }[] }[] };

export default function Validation() {
  const tol = generated<Tol>('validation/tolerances.json');
  const par = generated<Parity>('parity/cox.json');
  // R pprof's checks: how many are within tolerance as shipped and at each other setting, and the flags compared
  const rc = R_CONFORMANCE, checks = rc.sections.flatMap((x) => x.checks);
  const within = (setting: string) => checks.filter((c) => (setting in c.within ? c.within[setting] : c.within.default) === true).length;
  const flags = checks.reduce((t, c) => t + (c.flags ? c.flags.default[1] : 0), 0);
  const sameFlags = rc.settings.every((x) => checks.every((c) => !c.flags || (c.flags[x.id] ?? c.flags.default)[0] === (c.flags[x.id] ?? c.flags.default)[1]));
  const outside = checks.filter((c) => c.within.default === false);
  const worstCoefficient = Math.max(...outside.filter((c) => c.quantity === 'coefficients').map((c) => c.r.default ?? 0));
  const stalled = checks.find((c) => c.case === 'lfe-many' && c.quantity === 'provider effects')!;
  const repo = (name: string, commit: string) => <a href={`https://github.com/UM-KevinHe/${name}/tree/${commit}`}>{commit.slice(0, 7)}</a>;
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Validation</li></ol>
        <h1>Validation</h1>
        <p className="lede">Every implementation is checked against an independent reference. The tables on this page are read from pprof_spark&rsquo;s project context and test fixtures each time the site is built; the section on R pprof comes from a script that runs it on the same fixtures.</p>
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
        <h2 id="r-pprof" style={{ marginTop: 48 }}>R pprof on the fixtures</h2>
        <p className="hub-lead rc-lead">The fixtures&rsquo; R values come from base R and from R pprof 1.0.3. Here R pprof {rc.provenance.pprof}, the version this site documents, is run on the same records through its public interface: its fixed-effects fits against <code>glm</code> and <code>lm</code>, which share no code with it, and its tests and standardized measures against pprof_py&rsquo;s. Each cell is the largest difference over one case&rsquo;s values, held to the <a href="#tolerances">tolerance class</a> of its quantity. Choose how the logistic model is fitted, and a cell to see it in detail.</p>
        <RConformance />
        <ul className="rc-findings">
          <li><b>The estimates are the same.</b> With <code>tol = 1e-8</code> and the line search off, {within('exact') === checks.length ? `all ${checks.length}` : `${within('exact')} of ${checks.length}`} checks are within tolerance, and R pprof is as close to <code>glm</code> as pprof_py is.</li>
          <li><b>As shipped, {within('default')} of {checks.length} are.</b> The {checks.length - within('default')} outside are in three logistic cases, for two reasons. The default tolerance, 10⁻⁵, stops the two fits that hold providers with no events or only events before those providers&rsquo; effects have settled, which leaves the coefficients up to {sci(worstCoefficient)} from <code>glm</code>&rsquo;s. And on the 500-provider case the line search rejects the last steps at any tolerance, leaving the effects {sci(stalled.r.tol8 ?? 0)} away; <Link href="/models/logistic-fe/#evidence">the model&rsquo;s page</Link> explains why.</li>
          <li><b>{sameFlags ? 'No flag changes.' : 'Some flags change.'}</b> {sameFlags ? `At every setting, all ${flags.toLocaleString('en-US')} flags of the exact, score and linear tests are the same as pprof_py’s.` : 'Choose a test’s cell above to see how many flags are the same as pprof_py’s.'}</li>
        </ul>
        <h3 id="no-events" style={{ marginTop: 34 }}>Providers with no events</h3>
        <p className="hub-lead">A provider with no events has no finite effect: each iteration moves its effect further down, until the fit stops or the effect reaches the bound, 10 below the median. Where it ends therefore depends on the tolerance, and so does its direct ratio, which is computed from the effect. Its indirect ratio, 0, and its exact and score tests do not depend on where the effect ends.</p>
        <RConformanceBound />
        <p className="generated-note">R pprof {rc.provenance.pprof} at {repo('pprof', rc.provenance.pprofCommit)}, run on R {rc.provenance.r} ({rc.provenance.platform}, {rc.provenance.os}) with survival {rc.provenance.survival} and poibin {rc.provenance.poibin}. The references are read from pprof_spark&rsquo;s fixtures at {repo('pprof_spark', rc.provenance.fixturesCommit)}: {rc.provenance.references.base}; {rc.provenance.references.python}. Written by <code>scripts/data/r-conformance.R</code>, which documents each comparison; run it again when R pprof&rsquo;s pin moves. The random-effects models, which R pprof fits with lme4, and the tests and measures not listed here are checked on their models&rsquo; pages. These checks are what R&rsquo;s <Link href="/models/">Verified</Link> status rests on for the three models above.</p>
        <h2 id="tolerances" style={{ marginTop: 48 }}>Tolerance classes</h2>
        <div className="table-scroll"><table className="data tol">
          <thead><tr><th scope="col">Class</th><th scope="col">What it compares</th><th scope="col">Limit</th></tr></thead>
          <tbody>{tol.classes.map((c) => <tr key={c.name} id={c.name}><td><code>{c.name}</code></td><td>{c.compares}</td><td className="tnum">{c.limit}</td></tr>)}</tbody>
        </table></div>
        <p className="generated-note">From <a href={tol.source.url}>docs/PROJECT_CONTEXT.md</a> at commit {tol.source.commit.slice(0, 7)}.</p>
      </div>
    </>
  );
}
