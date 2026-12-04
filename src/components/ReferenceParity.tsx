'use client';
import { PrecisionPlot } from './PrecisionPlot';
import { ROWS } from '@/lib/referenceParity';

/** The reference distributions page's evidence: R pprof's null models against pprof_py's, from scripts/data/reference-parity.py. */
export function ReferenceParity() {
  return <PrecisionPlot rows={ROWS} band={null} label="Relative differences between R pprof's and pprof_py's null models, calibrated statistics and limits, on a log scale" />;
}
