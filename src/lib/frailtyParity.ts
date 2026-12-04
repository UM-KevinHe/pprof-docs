/**
 * The shared frailty Cox page's comparison of pprof_py's FrailtyCoxPH with R's survival::coxph, on the code
 * section's data. Written by scripts/data/frailty-parity.py; do not edit by hand.
 */

/** Relative differences between the two packages. */
export const ROWS = [
  { label: 'Coefficients, at the same θ', value: 1.45e-10 },
  { label: 'Posterior means, at the same θ', value: 4.27e-10 },
  { label: 'Log-likelihood, at the same θ', value: 2.35e-16 },
  { label: 'θ, both searches tightened', value: 1.18e-05 },
];
