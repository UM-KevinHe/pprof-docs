/**
 * The reference distributions page's comparison of R pprof's null models with pprof_py's, on
 * sim_kecc(n_providers = 200, seed = 1) and, for the Cox rows, its survival version. Written by
 * scripts/data/reference-parity.py; do not edit by hand.
 */

/** Largest difference in each comparison, relative as the script's docstring says. */
export const ROWS = [
  { label: 'Null, R’s defaults', value: 8.19e-14 },
  { label: 'Null, pprof_py’s defaults', value: 1.57e-13 },
  { label: 'MM-estimates', value: 3.01e-14 },
  { label: 'One null for all providers', value: 9.43e-14 },
  { label: 'Calibrated statistics', value: 1.02e-13 },
  { label: 'Calibrated p-values', value: 7.6e-13 },
  { label: 'Wald limits, empirical null', value: 2.15e-10 },
  { label: 'Wald limits, fixed null', value: 1.96e-10 },
  { label: 'Cox: null by person-time', value: 1.62e-14 },
  { label: 'Cox: mid-p limits', value: 3.73e-12 },
];
