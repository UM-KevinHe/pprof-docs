// The gamma distribution, for the frailty figures: log Γ, the log density, the regularized incomplete gamma function
// and quantiles.
import { quantile as normalQuantile } from './normal';

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

/** log Γ(x) for x > 0 (Lanczos, g = 7). */
export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  const z = x - 1;
  let a = LANCZOS[0];
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

/** The log density at z > 0 of a gamma distribution with the given shape and rate. */
export const logGammaDensity = (z: number, shape: number, rate: number) =>
  shape * Math.log(rate) - lgamma(shape) + (shape - 1) * Math.log(z) - rate * z;

/** P(a, x), the regularized lower incomplete gamma function: the probability that a gamma(a, 1) variable is below x. */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  const front = a * Math.log(x) - x - lgamma(a);
  if (x < a + 1) {
    // the series Σ x^n / (a (a + 1) ... (a + n))
    let term = 1 / a, sum = term;
    for (let n = 1; n < 1000; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-16) break;
    }
    return sum * Math.exp(front);
  }
  // the continued fraction for Q(a, x) = 1 − P(a, x), by the modified Lentz method
  const tiny = 1e-300;
  let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let n = 1; n < 1000; n++) {
    const an = -n * (n - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const step = d * c;
    h *= step;
    if (Math.abs(step - 1) < 1e-16) break;
  }
  return 1 - Math.exp(front) * h;
}

/** The p-quantile of a gamma distribution with the given shape and rate, by Newton's method kept inside a bracket. */
export function gammaQuantile(p: number, shape: number, rate: number): number {
  // Wilson and Hilferty's normal approximation to start
  const z = normalQuantile(p), c = 1 / (9 * shape);
  let x = Math.max(1e-8, shape * Math.pow(1 - c + z * Math.sqrt(c), 3));
  let lo = 0, hi = Infinity;
  for (let k = 0; k < 100; k++) {
    const f = gammaP(shape, x) - p;
    if (f < 0) lo = x; else hi = x;
    const density = Math.exp((shape - 1) * Math.log(x) - x - lgamma(shape));
    let next = x - f / density;
    if (!(next > lo && next < hi)) next = hi === Infinity ? 2 * x : (lo + hi) / 2;
    if (Math.abs(next - x) <= 1e-14 * x) { x = next; break; }
    x = next;
  }
  return x / rate;
}
