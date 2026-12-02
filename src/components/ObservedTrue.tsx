'use client';
import { useMemo, useState } from 'react';
import { fixed } from '@/lib/figures';
import { oneSize } from '@/lib/reliability';
import { useWidth } from '@/lib/useWidth';

/** 150 simulated facilities with the same number of patients: risk factors and outcome draws fixed, so sliders move them smoothly. */
const M = 150, MAX_N = 400, N_MIN = 20, SEED = 7, LO = 0, HI = 2.6;
const FACILITIES = oneSize(SEED, M, MAX_N);
const toN = (v: number) => Math.round(N_MIN * Math.pow(MAX_N / N_MIN, v / 100));
const toSlider = (n: number) => Math.round((100 * Math.log(n / N_MIN)) / Math.log(MAX_N / N_MIN));
const mean = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Observed against true ratios: how much of the spread is real, and the best guess of a facility's true ratio. */
export function ObservedTrue() {
  const [n, setN] = useState(50);
  const [sd, setSd] = useState(0.3);
  const st = useMemo(() => {
    const { T, R, v } = FACILITIES(n, sd), mt = mean(T), mr = mean(R);
    let vt = 0, vr = 0, c = 0;
    for (let i = 0; i < M; i++) { vt += (T[i] - mt) ** 2; vr += (R[i] - mr) ** 2; c += (T[i] - mt) * (R[i] - mr); }
    vt /= M - 1; vr /= M - 1; c /= M - 1;
    const noise = mean(v);
    return { T, R, mt, mr, sdT: Math.sqrt(vt), sdR: Math.sqrt(vr), slope: c / vr, reliability: vt / (vt + noise) };
  }, [n, sd]);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 640, side = narrow ? W : Math.min(460, W), Mg = { l: 40, r: 12, t: 24, b: 40 };
  const H = side - (narrow ? 20 : 40);
  const X = (x: number) => r2(Mg.l + ((Math.min(HI, Math.max(LO, x)) - LO) / (HI - LO)) * (side - Mg.l - Mg.r));
  const Y = (y: number) => r2(Mg.t + (1 - (Math.min(HI, Math.max(LO, y)) - LO) / (HI - LO)) * (H - Mg.t - Mg.b));
  // the best guess of the true ratio from the observed: through the means, with the regression slope
  const g = (x: number) => st.mt + st.slope * (x - st.mr);
  const ticks = [0, 0.5, 1, 1.5, 2, 2.5];

  return (
    <div className="ot">
      <div className="ot-controls">
        <div className="slider"><label htmlFor="ot-n">Patients per facility</label>
          <input id="ot-n" type="range" min="0" max="100" step="1" value={toSlider(n)} aria-valuetext={`${n} patients`} onChange={(e) => setN(toN(+e.target.value))} />
          <output htmlFor="ot-n">{n}</output></div>
        <div className="slider"><label htmlFor="ot-sd">How much facilities differ</label>
          <input id="ot-sd" type="range" min="0" max="0.8" step="0.05" value={sd} aria-valuetext={`standard deviation ${fixed(sd, 2)} on the log-odds scale`} onChange={(e) => setSd(+e.target.value)} />
          <output htmlFor="ot-sd">{fixed(sd, 2)}</output></div>
      </div>
      <div className="ot-legend" aria-hidden="true">
        <span><i className="pt" />One facility</span><span><i className="guess" />Best guess of the true ratio</span><span><i className="diag" />True = observed</span>
      </div>
      <div className="ot-body" ref={box}>
        <div className="ot-plot" style={{ width: side }}>
          <svg className="chart" viewBox={`0 0 ${side} ${H}`} style={{ height: H }} role="img"
            aria-label={`${M} facilities of ${n} patients: observed ratios spread ${fixed(st.sdR, 2)}, true ratios ${fixed(st.sdT, 2)}; reliability ${fixed(st.reliability, 2)}`}>
            {ticks.map((t) => <g key={t}>
              <line x1={X(t)} x2={X(t)} y1={Mg.t} y2={H - Mg.b} className="grid" />
              <line x1={Mg.l} x2={side - Mg.r} y1={Y(t)} y2={Y(t)} className="grid" />
              <text x={X(t)} y={H - Mg.b + 16} textAnchor="middle">{t}</text>
              <text x={Mg.l - 6} y={Y(t) + 4} textAnchor="end">{t}</text>
            </g>)}
            <line x1={X(LO)} x2={X(HI)} y1={Y(LO)} y2={Y(HI)} className="ot-diag" />
            {Array.from(st.R, (r, i) => <circle key={i} cx={X(r)} cy={Y(st.T[i])} r={narrow ? 2.6 : 3} className="ot-pt" />)}
            <line x1={X(LO)} x2={X(HI)} y1={Y(g(LO))} y2={Y(g(HI))} className="ot-guess" />
            <text x={Mg.l + (side - Mg.l - Mg.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Observed ratio O/E</text>
            <text x={Mg.l} y={Mg.t - 10} className="ot-axis">True ratio</text>
          </svg>
        </div>
        <div className="ot-readouts">
          <div className="readout"><span className="v">{fixed(st.reliability, 2)}</span><span className="k">Reliability</span></div>
          <div className="readout"><span className="v">{fixed(st.sdT, 2)}</span><span className="k">Spread of the true ratios</span></div>
          <div className="readout"><span className="v">{fixed(st.sdR, 2)}</span><span className="k">Spread of the observed</span></div>
          <div className="readout"><span className="v">{fixed(st.slope, 2)}</span><span className="k">Slope of the best guess</span></div>
        </div>
      </div>
      <p className="fig-say ot-say" aria-live="polite">
        With {n} patients each, the observed ratios spread {fixed(st.sdR, 2)} (standard deviation) and the true ratios {fixed(st.sdT, 2)}: a reliability
        of {fixed(st.reliability, 2)}, the share of the observed variance that is real. The best guess of a facility&rsquo;s true ratio moves {fixed(st.slope, 2)} of
        the way from the average to its observed ratio.
      </p>
    </div>
  );
}
