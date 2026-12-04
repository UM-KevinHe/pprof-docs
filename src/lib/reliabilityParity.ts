/**
 * The inter-unit reliability page's comparison of R pprof with pprof_py, on sim_kecc(n_providers = 200, seed = 1):
 * the direct method, and the bootstrap and the split-half on R's own resamples and splits. Written by
 * scripts/data/reliability-parity.py; do not edit by hand.
 */

/** Largest difference in each comparison, relative as the script's docstring says. */
export const ROWS = [
  { label: 'Direct method', value: 2.04e-16 },
  { label: 'Direct, each package’s own fit', value: 1.75e-14 },
  { label: 'Bootstrap replicates, R’s resamples', value: 3.88e-16 },
  { label: 'Bootstrap decomposition', value: 2.3e-16 },
  { label: 'Each provider’s reliability', value: 2.22e-16 },
  { label: 'Reliability at representative sizes', value: 2.22e-16 },
  { label: 'Strata by tenths of size', value: 2.22e-16 },
  { label: 'Split-half, six coefficients, R’s splits', value: 4.44e-16 },
];
