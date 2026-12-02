// Recurrent events for the lesson on overdispersion: one simulated facility whose patients are each hospitalized
// at their own rate, replayed many times. The figures and a Python port of this file share the numbers the text quotes.
import { gauss, rng } from './draw';
import { flagRates, midpTest } from './poisson';

/** The national rate of hospitalization of a patient with typical risk factors, per year. */
export const RATE = 1.5;
/** Risk factors as in R pprof's sim_kecc(): x1 and x3 standard normal, x2 a 0/1 with probability 0.4. */
export const BETA = [0.5, -0.4, 0.3] as const;

export type Patient = {
  /** Years of follow-up, between 0.5 and 2. */
  years: number;
  /** Hospitalizations expected at the national rate: RATE times the relative rate from the risk factors times years. */
  m: number;
};

/** A facility's patients: risk factors and follow-up drawn once from the seeded generator, sorted by m, largest first. */
export function facility(seed: number, n: number): Patient[] {
  const r = rng(seed);
  const ps = Array.from({ length: n }, () => {
    const x1 = gauss(r), x2 = r() < 0.4 ? 1 : 0, x3 = gauss(r), years = 0.5 + 1.5 * r();
    return { years, m: RATE * Math.exp(BETA[0] * x1 + BETA[1] * x2 + BETA[2] * x3) * years };
  });
  return ps.sort((a, b) => b.m - a.m);
}

/** The smallest count k with P(X ≤ k) ≥ u for X ~ Poisson(mu): inversion, so a fixed u moves smoothly with mu. */
export function poissonInverse(mu: number, u: number): number {
  let k = 0, p = Math.exp(-mu), c = p;
  while (c < u && k < 5000) { k++; p = (p * mu) / k; c += p; }
  return k;
}

/** Normal and uniform draws for every replay and patient, fixed, so that the replays change smoothly with the spread. */
export function draws(seed: number, replays: number, n: number) {
  const r = rng(seed), z = new Float64Array(replays * n), u = new Float64Array(replays * n);
  for (let k = 0; k < z.length; k++) { z[k] = gauss(r); u[k] = r(); }
  return { z, u };
}

export type Replays = {
  /** Each replay's hospitalizations, its patients' counts and the share of the busiest tenth of its patients. */
  O: Int32Array; counts: Int32Array; busiest: Float64Array;
  E: number; meanO: number; sdO: number;
  /** Variance of O over its mean E: 1 for a Poisson count. */
  dispersion: number;
  /** The dispersion R pprof estimates from patients, its deviance over n − 1 degrees of freedom, averaged over replays. */
  deviance: number;
  /** Share of replays the mid-p test flags, and the share Poisson theory gives at E. */
  midp: number; midpTheory: number;
};

/**
 * Every replay of the facility at the national rate when each patient's own multiplier, exp(sd·z − sd²/2), has mean 1
 * and standard deviation sd on the log scale: each patient's count is Poisson with mean multiplier times m.
 */
export function replay(patients: Patient[], d: { z: Float64Array; u: Float64Array }, replays: number, sd: number): Replays {
  const n = patients.length, E = patients.reduce((a, p) => a + p.m, 0), top = Math.max(1, Math.round(n / 10));
  const O = new Int32Array(replays), counts = new Int32Array(replays * n), busiest = new Float64Array(replays);
  const flag = new Map<number, boolean>();
  let midp = 0, sum = 0, sum2 = 0, dev = 0;
  const row = new Int32Array(n);
  for (let s = 0; s < replays; s++) {
    let o = 0;
    for (let j = 0; j < n; j++) {
      const k = s * n + j, b = Math.exp(sd * d.z[k] - (sd * sd) / 2), c = poissonInverse(b * patients[j].m, d.u[k]);
      counts[k] = c; row[j] = c; o += c;
    }
    O[s] = o; sum += o; sum2 += o * o;
    // each patient's deviance about the facility's own ratio times their expected count
    let ds = 0;
    for (let j = 0; j < n; j++) {
      const mu = (o / E) * patients[j].m, c = row[j];
      ds += 2 * ((c > 0 ? c * Math.log(c / mu) : 0) - (c - mu));
    }
    dev += ds / (n - 1);
    const sorted = Array.from(row).sort((a, b) => b - a);
    let t = 0;
    for (let j = 0; j < top; j++) t += sorted[j];
    busiest[s] = o > 0 ? t / o : 0;
    let f = flag.get(o);
    if (f === undefined) { f = midpTest(E, o).flag !== 0; flag.set(o, f); }
    if (f) midp++;
  }
  const meanO = sum / replays, varO = sum2 / replays - meanO * meanO;
  return {
    O, counts, busiest, E, meanO, sdO: Math.sqrt(varO), dispersion: varO / E, deviance: dev / replays,
    midp: midp / replays, midpTheory: flagRates(E).midp,
  };
}
