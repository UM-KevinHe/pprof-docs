// Indirect and direct standardization of one facility in a logistic model, for the standardized measures page. Patients'
// log-odds of the outcome at the median facility are normal around a mean; the facility multiplies every patient's odds by
// the same odds ratio. The figure and a Node run of this file share the numbers the text quotes.
import { GH_W, GH_Z } from './normal';

/** A typical patient's log-odds at the median facility, a 20% risk, and the spread of patients' log-odds around it. */
export const BASE = Math.log(0.2 / 0.8);
export const SPREAD = 0.6;
const expit = (x: number) => 1 / (1 + Math.exp(-x));

/** The mean risk of patients whose log-odds are normal with mean `a` and standard deviation SPREAD. */
export function meanRisk(a: number): number {
  let s = 0;
  for (let q = 0; q < GH_Z.length; q++) s += GH_W[q] * expit(a + SPREAD * GH_Z[q]);
  return s;
}

/** The shift of the patients' log-odds that gives them mean risk `p` at the median facility. */
export function shiftFor(p: number): number {
  let lo = -12, hi = 12;
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (meanRisk(BASE + mid) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** A facility with odds ratio `or` whose patients' log-odds are shifted by `c`: their mean risk at the median facility
 * (the expected count per patient, E/n), at the facility itself (O/n, in expectation) and the indirect ratio O/E. */
export function indirect(or: number, c: number) {
  const e = meanRisk(BASE + c), o = meanRisk(BASE + c + Math.log(or));
  return { e, o, ratio: o / e };
}

/** The direct ratio, with the population's patients (shift 0) at the facility over the same patients at the median
 * facility. pprof divides by the events the population had instead, the same number for every facility. */
export const direct = (or: number) => indirect(or, 0);
