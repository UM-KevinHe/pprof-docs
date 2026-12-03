// Parity exhibits for the model pages: the reference outputs pprof_spark's fixtures store as hexadecimal doubles,
// decoded exactly.
import { read, write, commit } from './lib.mjs';

const CASES = [
  { family: 'cox', id: 'rc-stratified', ties: 'breslow', fit: 'default' },
  { family: 'cox', id: 'rc-stratified', ties: 'efron', fit: 'tight' },
];
const REFERENCES = { r: 'R 4.3.3, survival 3.5-8', python: 'pprof_py 0.7.0' };

export function hexFloat(s) {
  const m = /^(-?)0x([01])\.?([0-9a-f]*)p([+-]?\d+)$/i.exec(String(s).trim());
  if (!m) throw new Error('Not a hexadecimal double: ' + s);
  const digits = m[2] + m[3];
  const mantissa = Number(BigInt('0x' + digits));          // at most 53 bits: exact
  return (m[1] ? -1 : 1) * mantissa * Math.pow(2, Number(m[4]) - 4 * m[3].length);
}
const rel = (a, b) => (a === b ? 0 : Math.abs(a - b) / Math.abs(a));

const out = { source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures' }, references: REFERENCES, cases: [] };
for (const c of CASES) {
  const dir = `fixtures/${c.family}/${c.id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const r = JSON.parse(read('pprof_spark', `${dir}/r_survival.json`))[c.ties][c.fit];
  const py = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`))[c.ties][c.fit];
  const quantities = [];
  for (const [key, label] of [['coef', 'coefficient'], ['se', 'standard error']]) {
    if (!r[key] || !py[key]) continue;
    r[key].forEach((h, i) => {
      const a = hexFloat(h), b = hexFloat(py[key][i]);
      quantities.push({ name: label, feature: meta.features[i], r: a, python: b, relDiff: rel(a, b) });
    });
  }
  const a = hexFloat(r.loglik[0]), b = hexFloat(py.loglik[0]);
  quantities.push({ name: 'log partial likelihood', r: a, python: b, relDiff: rel(a, b) });
  out.cases.push({ ...c, rows: meta.rows, strata: meta.strata, events: meta.events, features: meta.features, quantities });
}
write('parity/cox.json', out);

// Logistic fixed effects: pprof_py's fits against R's glm with one indicator per provider, converged to 1e-15, on
// pprof_spark's logistic fixtures. Providers with no events or only events have no finite effect: glm leaves them
// out (its glm_nondegenerate fit), while pprof keeps them at the bound, so they are compared on the others.
const LOGISTIC = ['lfe-base', 'lfe-shifted', 'lfe-binomial', 'lfe-many', 'lfe-clustered', 'lfe-degenerate', 'lfe-zero-events'];
const lfe = {
  source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures/logistic' },
  references: { r: 'R 4.3.3, stats::glm', python: 'pprof_py 0.7.0' },
  cases: [],
};
for (const id of LOGISTIC) {
  const dir = `fixtures/logistic/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_logistic.json`));
  const P = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`));
  const reference = R.glm ? 'glm' : 'glm_nondegenerate', g = R[reference];
  const degenerate = new Set([...(meta.zero_events ?? []), ...(meta.all_events ?? [])].map(String));
  for (const fit of ['default', 'tight']) {
    const py = P[fit], quantities = [];
    g.beta.forEach((h, i) => {
      const a = hexFloat(h), b = hexFloat(py.beta[i]);
      quantities.push({ name: 'coefficient', feature: meta.features[i], r: a, python: b, relDiff: rel(a, b) });
    });
    // glm's provider effects follow its factor levels: the fitted providers, without the degenerate ones, sorted
    const ids = py.providers.map(String).filter((k) => !degenerate.has(k)).sort((x, y) => Number(x) - Number(y));
    if (ids.length !== g.gamma.length) throw new Error(`${id}: ${ids.length} providers against glm's ${g.gamma.length}`);
    let worst = null;
    ids.forEach((k, j) => {
      const a = hexFloat(g.gamma[j]), b = hexFloat(py.gamma[py.providers.map(String).indexOf(k)]), d = rel(a, b);
      if (!worst || d > worst.relDiff) worst = { name: 'provider effect', provider: k, r: a, python: b, relDiff: d, of: ids.length };
    });
    quantities.push(worst);
    if (reference === 'glm') {
      const a = hexFloat(g.loglik[0]), b = hexFloat(py.loglik[0]);
      quantities.push({ name: 'log-likelihood', r: a, python: b, relDiff: rel(a, b) });
    }
    lfe.cases.push({
      id, fit, reference, binomial: meta.binomial, rows: meta.rows, trials: meta.trials, events: meta.events,
      providers: py.providers.length, degenerate: degenerate.size, excluded: py.excluded.length,
      iterations: { python: Number(py.iterations), glm: Number(g.iterations) }, quantities,
    });
  }
}
write('parity/logistic-fe.json', lfe);
