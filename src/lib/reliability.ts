// Reliability of a provider measure, for the lesson on reliability and the inter-unit reliability page. Simulated
// facilities like R pprof's sim_kecc(), the variance decomposition of R pprof's iur(), the limit of its bootstrap, and
// split halves. The figures and a Node run of this file share the numbers the text quotes.
import { gauss, rng } from './draw';

/** The logit of a typical patient's risk, 20%, and the risk factors' coefficients, as in R pprof's sim_kecc(). */
export const BASE = Math.log(0.2 / 0.8);
export const BETA = [0.5, -0.4, 0.3] as const;
export const expit = (x: number) => 1 / (1 + Math.exp(-x));

/** Twenty-point Gauss–Hermite nodes and weights for a standard normal. */
const GH_Z = [-7.619048541679758, -6.510590157013654, -5.5787388058932015, -4.734581334046055, -3.9439673506573163,
  -3.1890148165533896, -2.458663611172368, -1.7452473208141268, -1.042945348802751, -0.3469641570813559, 0.3469641570813559,
  1.042945348802751, 1.7452473208141268, 2.458663611172368, 3.1890148165533896, 3.9439673506573163, 4.734581334046055,
  5.5787388058932015, 6.510590157013654, 7.619048541679758];
const GH_W = [1.2578006724379264e-13, 2.4820623623151797e-10, 6.127490259982928e-08, 4.4021210902308646e-06,
  0.00012882627996192942, 0.0018301031310804924, 0.013997837447100996, 0.06150637206397696, 0.16173933398400003,
  0.2607930634495548, 0.2607930634495548, 0.16173933398400003, 0.06150637206397696, 0.013997837447100996,
  0.0018301031310804924, 0.00012882627996192942, 4.4021210902308646e-06, 6.127490259982928e-08, 2.4820623623151797e-10,
  1.2578006724379264e-13];

export type Options = {
  facilities: number;
  /** Patients per facility, drawn uniformly between the two values. */
  patients: [number, number];
  /** Rows per patient (patient-months, say), drawn uniformly between the two values. */
  rows: [number, number];
  /** Standard deviation of the facility effects on the logit scale. */
  between: number;
  /** Standard deviation of each patient's own effect on the logit scale, shared by all their rows. */
  patientSd: number;
  seed: number;
};

/** Patients grouped by facility, each patient's rows in order: outcomes, expected risks and the truth. */
export type Data = {
  /** Each facility's first patient, and one past the last (length facilities + 1). */
  firstPatient: Int32Array;
  /** Each patient's first row, and one past the last (length patients + 1). */
  firstRow: Int32Array;
  y: Uint8Array;
  /** Each row's risk at the reference facility, from the risk factors alone: the expected counts' stand-in for a fit. */
  e: Float64Array;
  /** Each row's linear predictor at the reference, the facility's effect and the patient's own, for the truth. */
  eta: Float64Array;
  gamma: Float64Array;
  patientSd: number;
};

/**
 * Facilities, patients and rows drawn from separate streams, so that a facility keeps its patients and a patient their
 * first rows when the number of rows or the patients' spread changes: a figure's slider then moves the data smoothly.
 */
export function simulate(o: Options): Data {
  const rf = rng(o.seed), sizes: number[] = [], gamma = new Float64Array(o.facilities);
  for (let i = 0; i < o.facilities; i++) {
    sizes.push(o.patients[0] + Math.floor(rf() * (o.patients[1] - o.patients[0] + 1)));
    gamma[i] = o.between * gauss(rf);
  }
  const nPat = sizes.reduce((a, b) => a + b, 0), firstPatient = new Int32Array(o.facilities + 1);
  for (let i = 0; i < o.facilities; i++) firstPatient[i + 1] = firstPatient[i] + sizes[i];
  const rp = rng(o.seed + 1), k = new Int32Array(nPat), x1 = new Float64Array(nPat), x2 = new Float64Array(nPat), zb = new Float64Array(nPat);
  for (let p = 0; p < nPat; p++) {
    x1[p] = gauss(rp); x2[p] = rp() < 0.4 ? 1 : 0; zb[p] = gauss(rp);
    k[p] = o.rows[0] + Math.floor(rp() * (o.rows[1] - o.rows[0] + 1));
  }
  const firstRow = new Int32Array(nPat + 1);
  for (let p = 0; p < nPat; p++) firstRow[p + 1] = firstRow[p] + k[p];
  const n = firstRow[nPat], y = new Uint8Array(n), e = new Float64Array(n), eta = new Float64Array(n);
  for (let i = 0; i < o.facilities; i++) {
    for (let p = firstPatient[i]; p < firstPatient[i + 1]; p++) {
      const rr = rng(o.seed + 1000 + p), b = o.patientSd * zb[p];
      for (let r = firstRow[p]; r < firstRow[p + 1]; r++) {
        const x3 = gauss(rr), u = rr(), ref = BASE + BETA[0] * x1[p] + BETA[1] * x2[p] + BETA[2] * x3;
        e[r] = expit(ref); eta[r] = ref + gamma[i];
        y[r] = u < expit(ref + gamma[i] + b) ? 1 : 0;
      }
    }
  }
  return { firstPatient, firstRow, y, e, eta, gamma, patientSd: o.patientSd };
}

/** The lesson's two hundred facilities, shaped like R pprof's sim_kecc(): 15 to 60 patients, 1 to 6 rows each, readmissions near 20%. */
export const SPLIT_DATA: Options = { facilities: 200, patients: [15, 60], rows: [1, 6], between: 0.5, patientSd: 0.5, seed: 261 };

export const facilities = (d: Data) => d.firstPatient.length - 1;

/** Each facility's observed and expected counts, ratio, and size in patients and in rows. */
export function measures(d: Data) {
  const m = facilities(d), O = new Float64Array(m), E = new Float64Array(m), patients = new Float64Array(m), rows = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    patients[i] = d.firstPatient[i + 1] - d.firstPatient[i];
    for (let r = d.firstRow[d.firstPatient[i]]; r < d.firstRow[d.firstPatient[i + 1]]; r++) { O[i] += d.y[r]; E[i] += d.e[r]; rows[i]++; }
  }
  return { O, E, ratio: Array.from(O, (o, i) => o / E[i]), patients, rows };
}

/**
 * The truth: each facility's expected count with every patient's own effect integrated out, its true ratio, and the
 * variance of its ratio, from outcomes and patients' effects, given the patients' risk factors.
 */
export function truth(d: Data) {
  const m = facilities(d), T = new Float64Array(m), v = new Float64Array(m), s = d.patientSd;
  const { E } = measures(d);
  for (let i = 0; i < m; i++) {
    let mean = 0, variance = 0;
    for (let p = d.firstPatient[i]; p < d.firstPatient[i + 1]; p++) {
      let m1 = 0, m2 = 0;
      for (let q = 0; q < GH_Z.length; q++) {
        let mu = 0, bern = 0;
        for (let r = d.firstRow[p]; r < d.firstRow[p + 1]; r++) { const pr = expit(d.eta[r] + s * GH_Z[q]); mu += pr; bern += pr * (1 - pr); }
        m1 += GH_W[q] * mu; m2 += GH_W[q] * (bern + mu * mu);
      }
      mean += m1; variance += m2 - m1 * m1;
    }
    T[i] = mean / E[i]; v[i] = variance / (E[i] * E[i]);
  }
  return { T, v };
}

export type Decomposition = { iur: number; s2b: number; pooled: number; s2w: number; nPrime: number; s2t: number };

/**
 * R pprof's iur() decomposition: the pooled within variance of the measure, the effective size n', the total variance
 * at n', the between variance and their ratio; s2w is the record-level within variance, pooled × n'.
 */
export function decompose(sizes: ArrayLike<number>, within: ArrayLike<number>, T: ArrayLike<number>): Decomposition {
  const m = sizes.length;
  let N = 0, N2 = 0, wsum = 0, wv = 0, tsum = 0;
  for (let i = 0; i < m; i++) { N += sizes[i]; N2 += sizes[i] * sizes[i]; const w = Math.max(sizes[i] - 1, 0); wsum += w; wv += w * within[i]; tsum += sizes[i] * T[i]; }
  const pooled = wsum > 0 ? wv / wsum : 0, nPrime = (N - N2 / N) / (m - 1), tbar = tsum / N;
  let ss = 0;
  for (let i = 0; i < m; i++) ss += sizes[i] * (T[i] - tbar) * (T[i] - tbar);
  const s2t = ss / (nPrime * (m - 1)), s2b = s2t - pooled;
  return { iur: s2b / s2t, s2b, pooled, s2w: pooled * nPrime, nPrime, s2t };
}

/**
 * The within variance the bootstrap estimates, to first order (the delta method): resampling units (rows or patients)
 * within a facility gives its ratio of sums a variance of about Σ(o − R·e)² / E², summed over the units, R = O/E.
 */
export function bootstrapLimit(d: Data, by: 'rows' | 'patients') {
  const m = facilities(d), { O, E } = measures(d), v = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    const R = O[i] / E[i];
    let ss = 0;
    for (let p = d.firstPatient[i]; p < d.firstPatient[i + 1]; p++) {
      let op = 0, ep = 0;
      for (let r = d.firstRow[p]; r < d.firstRow[p + 1]; r++) {
        if (by === 'rows') { const t = d.y[r] - R * d.e[r]; ss += t * t; } else { op += d.y[r]; ep += d.e[r]; }
      }
      if (by === 'patients') { const t = op - R * ep; ss += t * t; }
    }
    v[i] = ss / (E[i] * E[i]);
  }
  return v;
}

/** Pearson's correlation. */
export function pearson(a: ArrayLike<number>, b: ArrayLike<number>) {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma, z = b[i] - mb; sab += x * z; saa += x * x; sbb += z * z; }
  return sab / Math.sqrt(saa * sbb);
}

/** One split of every facility's patients into two halves, ⌊n/2⌋ and the rest, as R pprof splits rows: the two halves' ratios. */
export function splitHalf(d: Data, seed: number) {
  const m = facilities(d), r = rng(seed), A = new Float64Array(m), B = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    const first = d.firstPatient[i], n = d.firstPatient[i + 1] - first, idx = Array.from({ length: n }, (_, k) => first + k);
    for (let k = n - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const t = idx[k]; idx[k] = idx[j]; idx[j] = t; }
    let oa = 0, ea = 0, ob = 0, eb = 0;
    idx.forEach((p, k) => {
      let op = 0, ep = 0;
      for (let q = d.firstRow[p]; q < d.firstRow[p + 1]; q++) { op += d.y[q]; ep += d.e[q]; }
      if (k < Math.floor(n / 2)) { oa += op; ea += ep; } else { ob += op; eb += ep; }
    });
    A[i] = oa / ea; B[i] = ob / eb;
  }
  const rho = pearson(A, B);
  return { A, B, r: rho, iur: (2 * rho) / (1 + rho) };
}

/** Facilities of one size with one row per patient and no patients' own effects: the true and the observed ratio of each. */
export function oneSize(seed: number, m: number, maxPatients: number) {
  const r = rng(seed), u = new Float64Array(m), ref = new Float64Array(m * maxPatients), draw = new Float64Array(m * maxPatients);
  for (let i = 0; i < m; i++) u[i] = gauss(r);
  for (let k = 0; k < m * maxPatients; k++) {
    ref[k] = BASE + BETA[0] * gauss(r) + BETA[1] * (r() < 0.4 ? 1 : 0) + BETA[2] * gauss(r);
    draw[k] = r();
  }
  /** At n patients and a facility spread sd: each facility's true ratio, observed ratio and the variance of the observed. */
  return (n: number, sd: number) => {
    const T = new Float64Array(m), R = new Float64Array(m), v = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      let E = 0, mu = 0, o = 0, vv = 0;
      for (let j = 0; j < n; j++) {
        const k = i * maxPatients + j, p = expit(ref[k] + sd * u[i]);
        E += expit(ref[k]); mu += p; vv += p * (1 - p); if (draw[k] < p) o++;
      }
      T[i] = mu / E; R[i] = o / E; v[i] = vv / (E * E);
    }
    return { T, R, v };
  };
}
