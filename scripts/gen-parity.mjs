// Parity exhibits: the reference outputs pprof_spark's fixtures store as hexadecimal doubles, decoded exactly.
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
