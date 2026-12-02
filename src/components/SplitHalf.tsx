'use client';
import { useMemo, useState } from 'react';
import { fixed } from '@/lib/figures';
import { SPLIT_DATA, decompose, measures, simulate, splitHalf, truth } from '@/lib/reliability';
import { useWidth } from '@/lib/useWidth';

const DATA = simulate(SPLIT_DATA);
const SIZES = measures(DATA).patients;
/** The simulation's true reliability: the true ratios' spread against the true noise, pooled as R pprof's iur() pools it. */
const TRUE = (() => {
  const t = truth(DATA), between = decompose(SIZES, new Float64Array(SIZES.length), t.T).s2b, noise = decompose(SIZES, t.v, t.T).pooled;
  return between / (between + noise);
})();
const SPLIT_SEED = 800, N_SPLITS = 10;
/** The average of R pprof's default number of splits, ten. */
const AVERAGE = Array.from({ length: N_SPLITS }, (_, k) => splitHalf(DATA, SPLIT_SEED + k).iur).reduce((a, b) => a + b, 0) / N_SPLITS;
const LO = 0, HI = 2.6;
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Split every facility's patients in two and compare the halves: their agreement is the measure's reliability at half size. */
export function SplitHalf() {
  const [k, setK] = useState(0);
  const sp = useMemo(() => splitHalf(DATA, SPLIT_SEED + k), [k]);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 640, side = narrow ? W : Math.min(460, W), Mg = { l: 40, r: 12, t: 24, b: 40 }, H = side - (narrow ? 20 : 40);
  const X = (x: number) => r2(Mg.l + ((Math.min(HI, Math.max(LO, x)) - LO) / (HI - LO)) * (side - Mg.l - Mg.r));
  const Y = (y: number) => r2(Mg.t + (1 - (Math.min(HI, Math.max(LO, y)) - LO) / (HI - LO)) * (H - Mg.t - Mg.b));
  const ticks = [0, 0.5, 1, 1.5, 2, 2.5];

  return (
    <div className="hf">
      <div className="hf-controls">
        <button type="button" className="btn secondary hf-again" onClick={() => setK(k + 1)}>Split again</button>
        <span className="hf-count">Split {k + 1}</span>
      </div>
      <div className="hf-body" ref={box}>
        <div className="hf-plot" style={{ width: side }}>
          <svg className="chart" viewBox={`0 0 ${side} ${H}`} style={{ height: H }} role="img"
            aria-label={`Split ${k + 1}: two halves of each of 200 facilities' patients, ratios correlated ${fixed(sp.r, 2)}; reliability ${fixed(sp.iur, 2)}`}>
            {ticks.map((t) => <g key={t}>
              <line x1={X(t)} x2={X(t)} y1={Mg.t} y2={H - Mg.b} className="grid" />
              <line x1={Mg.l} x2={side - Mg.r} y1={Y(t)} y2={Y(t)} className="grid" />
              <text x={X(t)} y={H - Mg.b + 16} textAnchor="middle">{t}</text>
              <text x={Mg.l - 6} y={Y(t) + 4} textAnchor="end">{t}</text>
            </g>)}
            <line x1={X(LO)} x2={X(HI)} y1={Y(LO)} y2={Y(HI)} className="hf-diag" />
            {Array.from(sp.A, (a, i) => <circle key={i} cx={X(a)} cy={Y(sp.B[i])} r={narrow ? 2.6 : 3} className="hf-pt" />)}
            <text x={Mg.l + (side - Mg.l - Mg.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Ratio O/E, first half of the patients</text>
            <text x={Mg.l} y={Mg.t - 10} className="hf-axis">Ratio, second half</text>
          </svg>
        </div>
        <div className="hf-readouts">
          <div className="readout"><span className="v">{fixed(sp.r, 2)}</span><span className="k">Correlation of the halves, r</span></div>
          <div className="readout"><span className="v">{fixed(sp.iur, 2)}</span><span className="k">Reliability, 2r / (1 + r)</span></div>
          <div className="readout"><span className="v">{fixed(AVERAGE, 2)}</span><span className="k">Average of {N_SPLITS} splits</span></div>
          <div className="readout"><span className="v">{fixed(TRUE, 3)}</span><span className="k">True reliability</span></div>
        </div>
      </div>
      <p className="fig-say hf-say" aria-live="polite">
        In split {k + 1}, the two halves&rsquo; ratios correlate {fixed(sp.r, 2)} across the 200 facilities: the reliability of a measure from half the
        patients. The whole facility&rsquo;s, by the Spearman&ndash;Brown formula, is 2r/(1 + r) = {fixed(sp.iur, 2)}. Ten splits average {fixed(AVERAGE, 2)}; the
        simulation&rsquo;s true reliability is {fixed(TRUE, 3)}.
      </p>
    </div>
  );
}
