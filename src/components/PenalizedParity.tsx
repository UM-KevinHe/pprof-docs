'use client';
import { PrecisionPlot } from './PrecisionPlot';
import { ROWS } from '@/lib/penalizedParity';

/** R pprof's var_select() against pprof_py's penalized models, from scripts/data/penalized-parity.py. */
export function PenalizedParity() {
  return <PrecisionPlot rows={ROWS} band={null} label="Relative differences between R pprof and pprof_py along six penalized paths, on a log scale" />;
}
