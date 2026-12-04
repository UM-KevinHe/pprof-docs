/**
 * The penalized models page's comparison of R pprof's var_select() with pprof_py, on the paths of
 * sim_kecc(n_providers = 200, n_covariates = 6, beta = c(0.5, -0.4, 0.3, 0, 0, 0), seed = 1), both packages
 * tightened. Written by scripts/data/penalized-parity.py; do not edit by hand.
 */

/** Largest difference along each path, relative to its largest coefficient (or provider effect). */
export const ROWS = [
  { label: 'Logistic lasso path', value: 3.57e-11 },
  { label: 'Provider effects along it', value: 4.39e-11 },
  { label: 'Logistic group lasso path', value: 1.61e-10 },
  { label: 'One risk factor unpenalized', value: 2.21e-11 },
  { label: 'Linear lasso path', value: 1.11e-13 },
  { label: 'Cox lasso path, stratified', value: 3.8e-10 },
];
