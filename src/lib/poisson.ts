// Poisson tails and pprof's two tests of an observed count against its expected mean, for the figures.
// The formulas are those of R pprof's midp_z and exact_poisson, pprof_py's poisson_midp_zscore and
// poisson_exact_test, and pprof_spark's PoissonTests.
import { upperQuantile } from './normal';

export const ALPHA = 0.05;
/** pprof's floor on the smaller mid-p tail; it caps |z| at 4.75. */
export const MIDP_FLOOR = 1e-6;
/** Below these expected counts no count is flagged below the reference: ln 20 for the mid-p test, ln 40 for the exact. */
export const MIDP_LOWEST = Math.log(20), EXACT_LOWEST = Math.log(40);

export type Method = 'midp' | 'exact';
export type Flag = -1 | 0 | 1;
export type Tails = { below: number; mass: number; above: number };
export type PoissonTest = { p: number; z: number; flag: Flag; up: boolean };

/** P(X = k) for k = 0..n with X ~ Poisson(e), by the recursion f(k) = f(k − 1) e / k. */
export function poissonPmf(e: number, n: number): number[] {
  const f = new Array<number>(n + 1);
  f[0] = Math.exp(-e);
  for (let k = 1; k <= n; k++) f[k] = (f[k - 1] * e) / k;
  return f;
}

/** P(X < o), P(X = o) and P(X > o), each summed from its far end so that a small tail keeps its relative accuracy. */
export function poissonTails(e: number, o: number): Tails {
  const n = Math.ceil(Math.max(o, e) + 12 * Math.sqrt(e) + 40);
  const f = poissonPmf(e, n);
  let below = 0, above = 0;
  for (let k = 0; k < o; k++) below += f[k];
  for (let k = n; k > o; k--) above += f[k];
  return { below, mass: f[o], above };
}

/** The exact test's p-value: twice the tail on the side of the count, capped at 0.999. */
export const exactP = (e: number, o: number, t: Tails) =>
  Math.min(0.999, 2 * (o > e ? t.above + t.mass : t.below + t.mass));

/** The mid-p tails, which share the observed count's probability equally and add up to 1. */
export const midpTails = (t: Tails) => ({ lower: t.below + t.mass / 2, upper: t.above + t.mass / 2 });

/** The exact test as pprof reports it: p-value, z = sign(o − e) Φ̄⁻¹(p/2) and flag. */
export function exactTest(e: number, o: number, t: Tails = poissonTails(e, o)): PoissonTest {
  const p = exactP(e, o, t), up = o > e;
  const z = Math.sign(o - e) * upperQuantile(Math.max(p / 2, 1e-300));
  return { p, z, up, flag: p < ALPHA ? (up ? 1 : -1) : 0 };
}

/** The mid-p test as pprof reports it: the smaller tail, floored, as a signed normal quantile, and p = 2Φ̄(|z|). */
export function midpTest(e: number, o: number, t: Tails = poissonTails(e, o)): PoissonTest {
  const { lower, upper } = midpTails(t);
  const up = upper < lower, tail = Math.max(MIDP_FLOOR, Math.min(lower, upper));
  const z = tail >= 0.5 ? 0 : (up ? 1 : -1) * upperQuantile(tail);
  const p = Math.min(1, 2 * tail);
  return { p, z, up, flag: p < ALPHA ? (up ? 1 : -1) : 0 };
}

export type FlagRates = {
  exact: number; midp: number;
  /** The smallest count flagged above the reference and the largest flagged below, or null. */
  exactUp: number | null; exactDown: number | null; midpUp: number | null; midpDown: number | null;
};

/** How often each test flags a provider whose count really is Poisson with mean e, at the 95% level. */
export function flagRates(e: number): FlagRates {
  const n = Math.ceil(e + 15 * Math.sqrt(e) + 30);
  const f = poissonPmf(e, n);
  const below = new Array<number>(n + 1), above = new Array<number>(n + 1);
  below[0] = 0;
  for (let k = 1; k <= n; k++) below[k] = below[k - 1] + f[k - 1];
  above[n] = 0;
  for (let k = n - 1; k >= 0; k--) above[k] = above[k + 1] + f[k + 1];
  const r: FlagRates = { exact: 0, midp: 0, exactUp: null, exactDown: null, midpUp: null, midpDown: null };
  for (let k = 0; k <= n; k++) {
    const t = { below: below[k], mass: f[k], above: above[k] };
    if (exactP(e, k, t) < ALPHA) {
      r.exact += f[k];
      if (k > e) r.exactUp ??= k; else r.exactDown = k;
    }
    const { lower, upper } = midpTails(t);
    if (2 * Math.max(MIDP_FLOOR, Math.min(lower, upper)) < ALPHA) {
      r.midp += f[k];
      if (upper < lower) r.midpUp ??= k; else r.midpDown = k;
    }
  }
  return r;
}
