'use client';
import { useMemo, useState } from 'react';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';
import { BASE, direct, indirect, meanRisk, shiftFor } from '@/lib/standardization';

const logit = (p: number) => Math.log(p / (1 - p));
/** Case mixes on the slider: the patients' mean risk at the median facility, 2% to 80% in whole percents. */
const MIXES = Array.from({ length: 79 }, (_, k) => k + 2);
const SHIFTS = MIXES.map((p) => shiftFor(p / 100));
/** Odds ratios on the slider, 0.40 to 2.50 in steps of 0.01. */
const ORS = Array.from({ length: 211 }, (_, k) => (40 + k) / 100);
/** The curve's case mixes: 161 shifts from the slider's first to its last, and each one's mean risk. */
const CURVE = Array.from({ length: 161 }, (_, k) => {
  const c = SHIFTS[0] + (k / 160) * (SHIFTS[SHIFTS.length - 1] - SHIFTS[0]);
  return { c, x: logit(meanRisk(BASE + c)) };
});
/** The population's mean risk at the median facility, about 22%. */
const POP = meanRisk(BASE);
const X_LO = logit(0.02), X_HI = logit(0.8), Y_LO = Math.log(0.4), Y_HI = Math.log(2.6);
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (p: number) => `${Math.round(100 * p)}%`;

/** One facility's indirect ratio across case mixes, against its direct ratio and its odds ratio. */
export function WhosePatients() {
  const [i, setI] = useState(ORS.indexOf(2));
  const [k, setK] = useState(MIXES.indexOf(40));
  const [box, W] = useWidth<HTMLDivElement>();
  const or = ORS[i], mix = MIXES[k];
  const f = useMemo(() => ({ own: indirect(or, SHIFTS[k]), pop: direct(or) }), [or, k]);
  const curve = useMemo(() => CURVE.map((p) => [p.x, Math.log(indirect(or, p.c).ratio)] as [number, number]), [or]);

  const narrow = W < 560, H = narrow ? 290 : 320, M = { l: 40, r: 16, t: 12, b: 44 };
  const X = (v: number) => r2(M.l + ((v - X_LO) / (X_HI - X_LO)) * (W - M.l - M.r));
  const Y = (v: number) => r2(M.t + (1 - (v - Y_LO) / (Y_HI - Y_LO)) * (H - M.t - M.b));
  const hline = (v: number) => path([[X(X_LO), Y(v)], [X(X_HI), Y(v)]]);
  const xNow = X(logit(mix / 100)), yNow = Y(Math.log(f.own.ratio));
  const same = fixed(f.own.ratio, 2) === fixed(f.pop.ratio, 2);

  return (
    <div className="wh">
      <div className="wh-controls">
        <div className="slider"><label htmlFor="wh-or">Its effect, an odds ratio</label>
          <input id="wh-or" type="range" min={0} max={ORS.length - 1} step={1} value={i}
            aria-valuetext={`odds ratio ${fixed(or, 2)}`} onChange={(ev) => setI(+ev.target.value)} />
          <output htmlFor="wh-or">{fixed(or, 2)}</output></div>
        <div className="slider"><label htmlFor="wh-mix">Its patients&rsquo; risk at the median facility</label>
          <input id="wh-mix" type="range" min={0} max={MIXES.length - 1} step={1} value={k}
            aria-valuetext={`${mix} percent`} onChange={(ev) => setK(+ev.target.value)} />
          <output htmlFor="wh-mix">{mix}%</output></div>
      </div>
      <div className="wh-legend">
        <span><i className="sw ind" />Indirect ratio, for each case mix</span>
        <span><i className="sw dir" />Direct ratio</span>
        <span><i className="sw or" />Odds ratio</span>
        <span><i className="dot" />This facility</span>
        <span><i className="dot pop" />Patients like the population&rsquo;s</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Odds ratio ${fixed(or, 2)}; patients at ${mix}% risk at the median facility: indirect ratio ${fixed(f.own.ratio, 2)}, direct ratio ${fixed(f.pop.ratio, 2)}`}>
          {[0.5, 1, 1.5, 2, 2.5].map((v) => <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={Y(Math.log(v))} y2={Y(Math.log(v))} className={v === 1 ? 'grid one' : 'grid'} />
            <text x={M.l - 6} y={Y(Math.log(v)) + 4} textAnchor="end">{v}</text>
          </g>)}
          {[2, 5, 10, 20, 40, 60, 80].map((v) => <text key={v} x={X(logit(v / 100))} y={H - M.b + 16} textAnchor="middle">{v}%</text>)}
          <path d={hline(Math.log(or))} className="wh-or" />
          <path d={hline(Math.log(f.pop.ratio))} className="wh-dir" />
          <path d={path(curve.map(([x, y]) => [X(x), Y(y)]))} className="wh-ind" />
          <line x1={xNow} x2={xNow} y1={M.t} y2={H - M.b} className="wh-now" />
          <circle cx={X(logit(POP))} cy={Y(Math.log(f.pop.ratio))} r={5} className="wh-pop" />
          <circle cx={xNow} cy={yNow} r={6} className="wh-pt" />
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 6} textAnchor="middle" className="axis-title">{narrow ? 'Patients’ risk at the median facility' : 'Its patients’ mean risk at the median facility, on a log-odds scale'}</text>
        </svg>
      </div>
      <div className="wh-readouts">
        <div className="readout"><span className="v">{pct(f.own.o)}</span><span className="k">Its patients&rsquo; risk here</span></div>
        <div className="readout"><span className="v">{fixed(f.own.ratio, 2)}</span><span className="k">Indirect ratio, O/E</span></div>
        <div className="readout"><span className="v">{fixed(f.pop.ratio, 2)}</span><span className="k">Direct ratio</span></div>
        <div className="readout"><span className="v">{pct(f.pop.o)}</span><span className="k">The population&rsquo;s risk here</span></div>
      </div>
      <p className="fig-say wh-say" aria-live="polite">
        Its patients would have a {mix}% risk at the median facility and have {pct(f.own.o)} here: an indirect ratio of {fixed(f.own.ratio, 2)}.
        The direct ratio gives the population&rsquo;s patients, {pct(POP)} at the median facility, the same odds ratio: {pct(f.pop.o)} here, a ratio of {fixed(f.pop.ratio, 2)}.
        {' '}{or === 1 ? 'An odds ratio of 1 leaves every risk as it is, so both ratios are 1.'
          : same ? 'Its patients are like the population’s, so the two ratios agree.'
            : 'The same odds ratio changes a risk less, in proportion, the closer the risk is to 100%, so the indirect ratio depends on whom the facility treats, and the direct one does not.'}
      </p>
    </div>
  );
}
