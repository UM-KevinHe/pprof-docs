'use client';
import { PrecisionPlot } from './PrecisionPlot';
import { ROWS } from '@/lib/reliabilityParity';

/** The inter-unit reliability page's evidence: R pprof against pprof_py, from scripts/data/reliability-parity.py. */
export function ReliabilityParity() {
  return <PrecisionPlot rows={ROWS} band={null} label="Differences between R pprof’s and pprof_py’s inter-unit reliabilities, variances and coefficients, on a log scale" />;
}
