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

// Logistic random effects: pprof_py's Laplace fits (nAGQ = 1) against lme4's glmer, each at its defaults and with its
// optimizer's tolerances tightened, on pprof_spark's logistic-re fixtures. Both stop where their searches' tolerances
// let them, so the tightened fits compare the optima. lgre-fractional is left out: glmer fits another model to
// fractional outcomes. Predicted effects scatter around 0, so their differences are taken relative to the largest
// effect; a reference value of exactly 0 (σ̂ on the boundary) has no relative difference.
const LGRE = ['lgre-base', 'lgre-offset', 'lgre-nointercept', 'lgre-provider-level', 'lgre-extreme', 'lgre-text',
  'lgre-many', 'lgre-shifted', 'lgre-small-sigma'];
const lgre = {
  source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures/logistic-re' },
  references: { r: 'R 4.3.3, lme4 1.1.35.1', python: 'pprof_py 0.7.0' },
  cases: [],
};
const relOrNull = (a, b) => (a === 0 && b !== 0 ? null : rel(a, b));
for (const id of LGRE) {
  const dir = `fixtures/logistic-re/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_lme4.json`)).nagq1;
  const P = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`)).nagq1;
  const terms = [...(meta.intercept === false ? [] : ['(Intercept)']), ...meta.features];
  for (const fit of ['default', 'tight']) {
    const g = R[fit], py = P[fit], quantities = [];
    const one = (name, key) => {
      const a = hexFloat(g[key][0]), b = hexFloat(py[key][0]);
      quantities.push({ name, r: a, python: b, relDiff: relOrNull(a, b), absDiff: Math.abs(a - b) });
    };
    one('standard deviation σ', 'sigma');
    if (g.beta.length !== terms.length) throw new Error(`${id}: ${g.beta.length} coefficients against ${terms.length} terms`);
    g.beta.forEach((h, i) => {
      const a = hexFloat(h), b = hexFloat(py.beta[i]);
      quantities.push({ name: 'coefficient', feature: terms[i], r: a, python: b, relDiff: rel(a, b), absDiff: Math.abs(a - b) });
    });
    // both list the providers in sorted order (glmer's factor levels in the C locale, pprof_py's categories)
    const a = g.blups.map(hexFloat), b = py.blups.map(hexFloat), largest = Math.max(...a.map(Math.abs));
    if (a.length !== b.length || a.length !== py.providers.length) throw new Error(`${id}: provider counts differ`);
    let j = 0;
    a.forEach((v, k) => { if (Math.abs(v - b[k]) > Math.abs(a[j] - b[j])) j = k; });
    quantities.push({
      name: 'predicted effect', provider: String(py.providers[j]), r: a[j], python: b[j], of: a.length, scale: largest,
      relDiff: largest === 0 ? null : Math.abs(a[j] - b[j]) / largest, absDiff: Math.abs(a[j] - b[j]),
    });
    const u = g.condvar.map(hexFloat), w = py.condvar.map(hexFloat);
    let worst = null;
    u.forEach((v, k) => {
      const d = relOrNull(v, w[k]);
      if (d !== null && (!worst || d > worst.relDiff)) {
        worst = { name: 'conditional variance', provider: String(py.providers[k]), r: v, python: w[k], relDiff: d, absDiff: Math.abs(v - w[k]), of: u.length };
      }
    });
    if (worst) quantities.push(worst);
    one('log-likelihood', 'loglik');
    lgre.cases.push({
      id, fit, rows: meta.rows, providers: meta.providers, features: meta.features, intercept: meta.intercept !== false,
      offset: !!meta.offset, text: !!meta.text, boundary: hexFloat(g.sigma[0]) === 0,
      converged: { python: !!py.converged }, quantities,
    });
  }
}
write('parity/logistic-re.json', lgre);

// Linear fixed effects: pprof_py's closed-form fit against R's lm(y ~ 0 + factor(provider) + x1 + x2 + x3) on
// pprof_spark's linear fixtures. Both are exact up to rounding, so there is one fit each. The provider effects
// scatter around 0, so they are compared relative to the largest; their variances (the complete variance, the
// diagonal of lm's covariance for the provider indicators) element by element.
const relScaled = (a, b) => {
  const largest = Math.max(...a.map(Math.abs));
  let j = 0;
  a.forEach((v, k) => { if (Math.abs(v - b[k]) > Math.abs(a[j] - b[j])) j = k; });
  return { j, largest, relDiff: largest === 0 ? null : Math.abs(a[j] - b[j]) / largest, absDiff: Math.abs(a[j] - b[j]) };
};
const worstOf = (name, a, b, labels) => {
  let worst = null;
  a.forEach((v, k) => {
    const d = rel(v, b[k]);
    if (!worst || d > worst.relDiff) worst = { name, provider: labels[k], r: v, python: b[k], relDiff: d, absDiff: Math.abs(v - b[k]), of: a.length };
  });
  return worst;
};
const LINEAR = ['lin-base', 'lin-singletons', 'lin-shifted', 'lin-text', 'lin-many', 'lin-extreme'];
const lin = {
  source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures/linear' },
  references: { r: 'R 4.3.3, stats::lm', python: 'pprof_py 0.7.0' },
  cases: [],
};
for (const id of LINEAR) {
  const dir = `fixtures/linear/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_linear.json`));
  const P = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`)), py = P.complete;
  const labels = py.providers.map(String), quantities = [];
  if (R.gamma.length !== labels.length) throw new Error(`${id}: ${R.gamma.length} providers against ${labels.length}`);
  R.beta.forEach((h, i) => {
    const a = hexFloat(h), b = hexFloat(py.beta[i]);
    quantities.push({ name: 'coefficient', feature: meta.features[i], r: a, python: b, relDiff: rel(a, b), absDiff: Math.abs(a - b) });
  });
  const g = R.gamma.map(hexFloat), gp = py.gamma.map(hexFloat), s = relScaled(g, gp);
  quantities.push({ name: 'provider effect', provider: labels[s.j], r: g[s.j], python: gp[s.j], of: g.length, scale: s.largest, relDiff: s.relDiff, absDiff: s.absDiff });
  quantities.push(worstOf('variance of a provider effect', R.var_gamma.map(hexFloat), py.var_gamma.map(hexFloat), labels));
  quantities.push(worstOf('simplified variance', R.var_gamma_simplified.map(hexFloat), P.simplified.var_gamma.map(hexFloat), labels));
  for (const [key, name] of [['sigma', 'residual standard deviation σ'], ['loglik', 'log-likelihood']]) {
    const a = hexFloat(R[key][0]), b = hexFloat(py[key][0]);
    quantities.push({ name, r: a, python: b, relDiff: rel(a, b), absDiff: Math.abs(a - b) });
  }
  lin.cases.push({ id, fit: 'default', rows: meta.rows, providers: meta.providers, features: meta.features, quantities });
}
write('parity/linear-fe.json', lin);

// Linear random effects: pprof_py against lme4's lmer, by REML and ML, each at its defaults and with its search's
// tolerance tightened, on pprof_spark's linear-re fixtures. lre-boundary's provider SD is 0 in both, so only its
// coefficients, σ and log-likelihood are compared.
const LINEAR_RE = ['lre-base', 'lre-weights', 'lre-offset', 'lre-nointercept', 'lre-provider-level', 'lre-boundary',
  'lre-shifted', 'lre-text', 'lre-many'];
const lre = {
  source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures/linear-re' },
  references: { r: 'R 4.3.3, lme4 1.1.35.1', python: 'pprof_py 0.7.0' },
  cases: [],
};
for (const id of LINEAR_RE) {
  const dir = `fixtures/linear-re/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_lme4.json`));
  const P = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`));
  const terms = [...(meta.intercept === false ? [] : ['(Intercept)']), ...meta.features];
  for (const criterion of ['reml', 'ml']) {
    for (const fit of ['default', 'tight']) {
      const g = R[criterion][fit], py = P[criterion][fit], quantities = [];
      const one = (name, key) => {
        const a = hexFloat(g[key][0]), b = hexFloat(py[key][0]);
        quantities.push({ name, r: a, python: b, relDiff: relOrNull(a, b), absDiff: Math.abs(a - b) });
      };
      one('provider standard deviation σα', 'sigma_alpha');
      one('residual standard deviation σ', 'sigma');
      if (g.beta.length !== terms.length) throw new Error(`${id}: ${g.beta.length} coefficients against ${terms.length} terms`);
      g.beta.forEach((h, i) => {
        const a = hexFloat(h), b = hexFloat(py.beta[i]);
        quantities.push({ name: 'coefficient', feature: terms[i], r: a, python: b, relDiff: rel(a, b), absDiff: Math.abs(a - b) });
      });
      const a = g.blups.map(hexFloat), b = py.blups.map(hexFloat), s = relScaled(a, b);
      if (s.relDiff !== null) {
        quantities.push({ name: 'predicted effect', provider: String(py.providers[s.j]), r: a[s.j], python: b[s.j], of: a.length, scale: s.largest, relDiff: s.relDiff, absDiff: s.absDiff });
      }
      one('log-likelihood', 'loglik');
      lre.cases.push({
        id, criterion, fit, rows: meta.rows, providers: meta.providers, features: meta.features,
        intercept: meta.intercept !== false, offset: !!meta.offset, weights: !!meta.weights, text: !!meta.text,
        boundary: hexFloat(g.sigma_alpha[0]) === 0, converged: { python: !!py.converged }, quantities,
      });
    }
  }
}
write('parity/linear-re.json', lre);

// Standardized measures: pprof_py's measures at the median reference against R pprof 1.0.3's SM_output, the R reference
// pprof_spark pins, on its fixtures. Logistic fixed effects (Bernoulli cases; R's on its own SerBIN fit): indirect and
// direct ratios and rates, element by element. Linear fixed effects: indirect and direct differences, which scatter
// around 0, so relative to the largest. Logistic random effects (both packages' tightened fits): the direct ratio
// and rate only, since R pprof 1.0.3's indirect ratio puts predicted counts over expected ones at α = 0 (X-047).
const relMeasure = (a, b) => (a === b ? 0 : a === 0 ? null : Math.abs(a - b) / Math.abs(a));
const worstMeasure = (name, a, b, labels) => {
  let worst = null;
  a.forEach((v, k) => {
    const d = relMeasure(v, b[k]);
    if (d === null) return;
    if (!worst || d > worst.relDiff) worst = { name, feature: `provider ${labels[k]}`, provider: labels[k], r: v, python: b[k], relDiff: d, absDiff: Math.abs(v - b[k]), of: a.length };
  });
  return worst;
};
const sm = {
  source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures' },
  references: { r: 'R pprof 1.0.3', python: 'pprof_py 0.7.0' },
  cases: [],
};
for (const id of ['lfe-base', 'lfe-clustered', 'lfe-degenerate', 'lfe-many', 'lfe-shifted', 'lfe-zero-events']) {
  const dir = `fixtures/logistic/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_logistic.json`)).r_sm;
  const P = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`));
  const m = P.standardization.measures.median, labels = P.default.providers.map(String), quantities = [];
  for (const [key, kind] of [['indirect_ratio', 'indirect'], ['indirect_rate', 'indirect'], ['direct_ratio', 'direct'], ['direct_rate', 'direct']]) {
    const a = R[key].map(hexFloat), b = m[kind][key].map(hexFloat);
    if (a.length !== labels.length || b.length !== labels.length) throw new Error(`${id}: ${key} lengths`);
    quantities.push(worstMeasure(key.replace('_', ' '), a, b, labels));
  }
  sm.cases.push({ id, model: 'logistic-fe', fit: 'default', rows: meta.rows, providers: labels.length, quantities });
}
for (const id of LINEAR) {
  const dir = `fixtures/linear/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/inference_r.json`));
  const P = JSON.parse(read('pprof_spark', `${dir}/inference_pprof_py.json`));
  const m = P.measures.median, labels = P.providers.map(String), quantities = [];
  for (const [key, kind] of [['indirect_difference', 'indirect'], ['direct_difference', 'direct']]) {
    const a = R[`rpprof_${key}`].map(hexFloat), b = m[kind][key].map(hexFloat), s = relScaled(a, b);
    if (a.length !== labels.length) throw new Error(`${id}: ${key} lengths`);
    quantities.push({ name: key.replace('_', ' '), feature: `provider ${labels[s.j]}`, provider: labels[s.j], r: a[s.j], python: b[s.j], of: a.length, scale: s.largest, relDiff: s.relDiff, absDiff: s.absDiff });
  }
  sm.cases.push({ id, model: 'linear-fe', fit: 'default', rows: meta.rows, providers: labels.length, quantities });
}
for (const id of ['lgre-base', 'lgre-extreme', 'lgre-many', 'lgre-provider-level', 'lgre-shifted', 'lgre-small-sigma', 'lgre-text']) {
  const dir = `fixtures/logistic-re/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_lme4.json`)).rpprof.measures;
  const P = JSON.parse(read('pprof_spark', `${dir}/inference_pprof_py.json`)).measures_median.direct;
  const labels = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`)).nagq1.default.providers.map(String), quantities = [];
  for (const key of ['direct_ratio', 'direct_rate']) {
    const a = R[key].map(hexFloat), b = P[key].map(hexFloat);
    if (a.length !== labels.length || b.length !== labels.length) throw new Error(`${id}: ${key} lengths`);
    quantities.push(worstMeasure(key.replace('_', ' '), a, b, labels));
  }
  sm.cases.push({ id, model: 'logistic-re', fit: 'default', rows: meta.rows, providers: labels.length, quantities });
}
write('parity/standardization.json', sm);

// Provider tests: pprof_py's tests against R pprof 1.0.3's, the R reference pprof_spark pins, on its fixtures. Logistic
// fixed effects (Bernoulli cases; R's test.logis_fe on its own SerBIN fit): the exact mid-p test, two-sided and
// one-sided, and the score test, against the median effect. Linear fixed effects: test.linear_fe with the full
// variance; its statistic is t, where pprof_py's is the normal z with the same tail, so p-values are compared. Logistic
// random effects (both packages' tightened fits): test.logis_re's Wald tests against 0; lgre-small-sigma is left out,
// since R's σ̂ is 0 there and its statistics are NaN (pprof_py's σ̂ is 1.7e-8). Statistics scatter around 0, so
// they are compared relative to the largest |z|; p-values element by element. Where R's statistic is infinite (a tail
// of 0 or 1; pprof_py caps |z| at 37.05) or pprof_py leaves a provider untested, the provider is left out and counted.
const num = (s) => (typeof s === 'number' ? s : s === 'nan' ? NaN : s === 'inf' ? Infinity : s === '-inf' ? -Infinity : hexFloat(s));
const scaledZ = (name, a, b, labels) => {
  const keep = a.map((v, k) => Number.isFinite(v) && Number.isFinite(b[k]));
  const s = relScaled(a.filter((_, k) => keep[k]), b.filter((_, k) => keep[k]));
  const idx = keep.map((x, k) => (x ? k : -1)).filter((k) => k >= 0)[s.j];
  return { name, feature: `provider ${labels[idx]}`, provider: labels[idx], r: a[idx], python: b[idx], of: a.length,
    scale: s.largest, relDiff: s.relDiff, absDiff: s.absDiff, left: a.length - keep.filter(Boolean).length };
};
const worstP = (name, a, b, labels) => {
  const keep = a.map((v, k) => Number.isFinite(v) && Number.isFinite(b[k]) && b[k] > 0);
  const q = worstMeasure(name, a.filter((_, k) => keep[k]), b.filter((_, k) => keep[k]), labels.filter((_, k) => keep[k]));
  return { ...q, of: a.length, left: a.length - keep.filter(Boolean).length };
};
const sameFlags = (a, b) => {
  let same = 0, untested = 0;
  a.forEach((v, k) => { if (!Number.isFinite(b[k])) untested++; else if (v === b[k]) same++; });
  return { same, of: a.length, untested };
};
const pt = {
  source: { repo: 'pprof_spark', commit: commit('pprof_spark'), path: 'fixtures' },
  references: { r: 'R pprof 1.0.3', python: 'pprof_py 0.7.0' },
  cases: [],
};
for (const id of ['lfe-base', 'lfe-clustered', 'lfe-degenerate', 'lfe-many', 'lfe-shifted', 'lfe-zero-events']) {
  const dir = `fixtures/logistic/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_logistic.json`));
  const T = JSON.parse(read('pprof_spark', `${dir}/pprof_py.json`));
  const labels = T.default.providers.map(String), quantities = [], flags = {};
  for (const [mine, theirs, name] of [['exact_two_sided_median', 'r_tests_exact_two_sided', 'exact'],
    ['exact_greater_median', 'r_tests_exact_greater', 'exact, greater'], ['exact_less_median', 'r_tests_exact_less', 'exact, less'],
    ['score_two_sided_median', 'r_tests_score_two_sided', 'score']]) {
    const a = R[theirs], b = T.provider_tests[mine];
    if (a.z.length !== labels.length || b.z.length !== labels.length) throw new Error(`${id}: ${name} lengths`);
    quantities.push(scaledZ(`${name} z`, a.z.map(num), b.z.map(num), labels));
    quantities.push(worstP(`${name} p-value`, a.p.map(num), b.p.map(num), labels));
    flags[name] = sameFlags(a.flag.map(num), b.flag.map(num));
  }
  pt.cases.push({ id, model: 'logistic-fe', fit: 'default', rows: meta.rows, providers: labels.length, flags, quantities });
}
for (const id of LINEAR) {
  const dir = `fixtures/linear/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/inference_r.json`));
  const P = JSON.parse(read('pprof_spark', `${dir}/inference_pprof_py.json`)), t = P.tests.two_sided;
  const labels = P.providers.map(String);
  if (R.rpprof_p.length !== labels.length) throw new Error(`${id}: linear p lengths`);
  const quantities = [worstP('p-value', R.rpprof_p.map(num), t.p_value.map(num), labels)];
  pt.cases.push({ id, model: 'linear-fe', fit: 'default', rows: meta.rows, providers: labels.length,
    flags: { 't-test': sameFlags(R.rpprof_flag.map(num), t.flag.map(num)) }, quantities });
}
for (const id of ['lgre-base', 'lgre-extreme', 'lgre-many', 'lgre-provider-level', 'lgre-shifted', 'lgre-text']) {
  const dir = `fixtures/logistic-re/${id}`;
  const meta = JSON.parse(read('pprof_spark', `${dir}/case.json`));
  const R = JSON.parse(read('pprof_spark', `${dir}/r_lme4.json`)).rpprof.wald;
  const P = JSON.parse(read('pprof_spark', `${dir}/inference_pprof_py.json`)).test.wald_zero;
  const labels = P.providers.map(String);
  if (R.z.length !== labels.length) throw new Error(`${id}: Wald lengths`);
  const quantities = [scaledZ('Wald z', R.z.map(num), P.z_raw.map(num), labels), worstP('Wald p-value', R.p.map(num), P.p_value.map(num), labels)];
  pt.cases.push({ id, model: 'logistic-re', fit: 'tight', rows: meta.rows, providers: labels.length,
    flags: { wald: sameFlags(R.flag.map(num), P.flag.map(num)) }, quantities });
}
write('parity/provider-tests.json', pt);
