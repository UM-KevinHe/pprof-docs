'use client';
import { PrecisionPlot } from './PrecisionPlot';
import { ROWS } from '@/lib/frailtyParity';

/** pprof_py's FrailtyCoxPH against R's survival::coxph on the code section's data, from scripts/data/frailty-parity.py. */
export function FrailtyParity() {
  return <PrecisionPlot rows={ROWS} band={null} label="Relative differences between pprof_py and R's survival package on 200 simulated facilities, on a log scale" />;
}
