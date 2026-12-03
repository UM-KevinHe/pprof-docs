'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { rng, gauss } from '@/lib/draw';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** The binary track's running example: a typical patient's risk of readmission is 20% at the median facility. */
const BASE = Math.log(0.2 / 0.8), BETA = [0.5, -0.4, 0.3];
/** One simulated facility: 40 patients, a true effect 0.5 above the median facility's on the log-odds scale. */
const N = 40, TRUE = 0.5, SEED = 19, D_LO = -1.5, D_HI = 1.5;
const expit = (x: number) => 1 / (1 + Math.exp(-x));
const { ETA, Y, JITTER } = (() => {
  const r = rng(SEED);
  const eta = Array.from({ length: N }, () => BETA.reduce((s, b) => s + b * gauss(r), 0));
  const y = eta.map((e): number => (r() < expit(BASE + TRUE + e) ? 1 : 0));
  return { ETA: eta, Y: y, JITTER: eta.map(() => r()) };
})();
const OBSERVED = Y.reduce((a, b) => a + b, 0);
/** Readmissions these patients would expect at an effect d above the median facility's. */
const expected = (d: number) => ETA.reduce((s, e) => s + expit(BASE + d + e), 0);
const E0 = expected(0);
/** The fitted effect: where the expected count equals the observed one (the provider's own score equation). */
const FIT = (() => {
  let lo = -6, hi = 6;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (expected(m) < OBSERVED) lo = m; else hi = m; }
  return (lo + hi) / 2;
})();
const CURVE = Array.from({ length: 61 }, (_, k) => { const d = D_LO + (k / 60) * (D_HI - D_LO); return [d, expected(d)] as [number, number]; });
const Y_MAX = Math.ceil(expected(D_HI) / 5) * 5;
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const signed = (d: number) => (Math.abs(d) < 0.005 ? '0' : `${d > 0 ? '+' : '−'}${fixed(Math.abs(d), 2)}`);

/** One facility's effect, moved by the reader: its patients' chances, and the readmissions they would expect. */
export function EffectAndCount() {
  const [d, setD] = useState(0);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 640, gap = 40, PW = narrow ? W : (W - gap) / 2, PH = 190, M = { l: 34, r: 18, t: 34, b: 40 };
  const H = narrow ? 2 * PH + 16 : PH;
  const e = expected(d), atFit = Math.abs(d - FIT) < 0.005, atMedian = Math.abs(d) < 0.005;
  // left: each patient's chance at this effect
  const PX = (p: number) => r2(M.l + p * (PW - M.l - M.r));
  const lane = (k: number) => r2(M.t + 8 + JITTER[k] * (PH - M.t - M.b - 16));
  // right: the expected count against the effect
  const x0 = narrow ? 0 : PW + gap, y0 = narrow ? PH + 16 : 0;
  const DX = (v: number) => r2(x0 + M.l + ((v - D_LO) / (D_HI - D_LO)) * (PW - M.l - M.r));
  const EY = (v: number) => r2(y0 + M.t + (1 - v / Y_MAX) * (PH - M.t - M.b));
  const dFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    const v = D_LO + ((x - x0 - M.l) / (PW - M.l - M.r)) * (D_HI - D_LO);
    return Math.round(Math.max(D_LO, Math.min(D_HI, v)) * 100) / 100;
  };
  const onRight = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width, y = ((ev.clientY - b.top) * H) / b.height;
    return narrow ? y > y0 : x > x0;
  };

  return (
    <div className="ec">
      <div className="ec-controls">
        <div className="slider"><label htmlFor="ec-effect">This facility&rsquo;s effect</label>
          <input id="ec-effect" type="range" min={D_LO} max={D_HI} step="0.01" value={d}
            aria-valuetext={`${signed(d)} on the log-odds scale; ${fixed(e, 1)} readmissions expected, ${OBSERVED} observed`}
            onChange={(ev) => setD(+ev.target.value)} />
          <output htmlFor="ec-effect">{signed(d)}</output></div>
        <button type="button" className="btn secondary ec-btn" onClick={() => setD(Math.round(FIT * 100) / 100)} disabled={atFit}>Fit</button>
        <button type="button" className="btn secondary ec-btn" onClick={() => setD(0)} disabled={atMedian}>Median facility</button>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`At an effect of ${signed(d)} against the median facility, ${N} patients would expect ${fixed(e, 1)} readmissions; ${OBSERVED} were observed. The fitted effect is ${signed(FIT)}.`}
          onPointerDown={(ev) => { if (!onRight(ev)) return; dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setD(dFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setD(dFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }}>
          <text x={0} y={14} className="ec-panel">Each patient&rsquo;s chance of readmission</text>
          {[0, 0.25, 0.5, 0.75, 1].map((p) => <g key={p}>
            <line x1={PX(p)} x2={PX(p)} y1={M.t} y2={PH - M.b} className="grid" />
            <text x={PX(p)} y={PH - M.b + 16} textAnchor="middle">{`${Math.round(100 * p)}%`}</text>
          </g>)}
          {ETA.map((eta, k) => <circle key={k} cx={PX(expit(BASE + d + eta))} cy={lane(k)} r={4.5} className={Y[k] ? 'ec-yes' : 'ec-no'} />)}
          <text x={M.l} y={PH - 6} className="ec-key"><tspan className="ec-key-yes">&#9679;</tspan> readmitted&ensp;<tspan className="ec-key-no">&#9675;</tspan> not</text>

          <text x={x0} y={y0 + 14} className="ec-panel">Readmissions these patients would expect</text>
          {[0, 5, 10, 15, 20, 25, 30].filter((v) => v <= Y_MAX).map((v) => <g key={v}>
            <line x1={x0 + M.l} x2={x0 + PW - M.r} y1={EY(v)} y2={EY(v)} className="grid" />
            <text x={x0 + M.l - 6} y={EY(v) + 4} textAnchor="end">{v}</text>
          </g>)}
          {[-1, 0, 1].map((v) => <text key={v} x={DX(v)} y={y0 + PH - M.b + 16} textAnchor="middle">{v === 0 ? 'median' : v > 0 ? '+1' : '\u22121'}</text>)}
          <line x1={x0 + M.l} x2={x0 + PW - M.r} y1={EY(OBSERVED)} y2={EY(OBSERVED)} className="ec-obs" />
          <text x={x0 + M.l + 6} y={EY(OBSERVED) - 6} className="ec-note">{OBSERVED} observed</text>
          <path d={path(CURVE.map(([v, c]) => [DX(v), EY(c)] as [number, number]))} className="ec-curve" />
          <circle cx={DX(0)} cy={EY(E0)} r={4} className="ec-mark" />
          <text x={DX(0) + 8} y={EY(E0) + 14} className="ec-note">{fixed(E0, 1)} at the median</text>
          <circle cx={DX(FIT)} cy={EY(OBSERVED)} r={4} className="ec-mark" />
          <line x1={DX(d)} x2={DX(d)} y1={y0 + M.t} y2={y0 + PH - M.b} className="ec-cursor" />
          <circle cx={DX(d)} cy={EY(e)} r={5.5} className="ec-knob" />
          <text x={x0 + M.l + (PW - M.l - M.r) / 2} y={y0 + PH - 6} textAnchor="middle" className="axis-title">Effect against the median facility, log-odds</text>
        </svg>
      </div>
      <div className="ec-readouts">
        <div className="readout"><span className="v">{fixed(e, 1)}</span><span className="k">Expected at this effect</span></div>
        <div className="readout"><span className="v">{OBSERVED}</span><span className="k">Observed</span></div>
        <div className="readout"><span className="v">{fixed(OBSERVED / E0, 2)}</span><span className="k">Ratio, observed over expected at the median</span></div>
      </div>
      <p className="fig-say ec-say" aria-live="polite">
        At an effect of {signed(d)} against the median facility&rsquo;s, these {N} patients would expect {fixed(e, 1)} readmissions; they had {OBSERVED}.{' '}
        {atFit
          ? 'This is the fitted effect: the one at which expected and observed agree.'
          : `The fitted effect, ${signed(FIT)}, is the one at which they agree.`}{' '}
        At the median facility&rsquo;s effect they would expect {fixed(E0, 1)}, the expected count in this facility&rsquo;s standardized ratio, {OBSERVED}&thinsp;/&thinsp;{fixed(E0, 1)} = {fixed(OBSERVED / E0, 2)}.
      </p>
    </div>
  );
}
