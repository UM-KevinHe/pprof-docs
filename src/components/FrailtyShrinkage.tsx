'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { EXPECTED, OBSERVED, TRUE_MULTIPLIER } from '@/lib/survival200';
import { useWidth } from '@/lib/useWidth';

/** The frailty variance pprof_py's FrailtyCoxPH estimates on these data. */
const THETA_FIT = 0.24443;
const T_MIN = 0.01, T_MAX = 10, E_MIN = 3, E_MAX = 40, S_MIN = 0.15, S_MAX = 8;
const toTheta = (v: number) => Math.exp(Math.log(T_MIN) + (v / 1000) * Math.log(T_MAX / T_MIN));
const toSlider = (t: number) => Math.round((1000 * Math.log(t / T_MIN)) / Math.log(T_MAX / T_MIN));
/** The gamma posterior mean of each facility's multiplier: its ratio O/E pulled toward 1, by more the fewer deaths it expects. */
const shrunk = (theta: number) => OBSERVED.map((o, i) => (1 / theta + o) / (1 / theta + EXPECTED[i]));
/** Root mean square distance from the true multipliers, on the log scale. */
const error = (est: number[]) => Math.sqrt(est.reduce((s, v, i) => s + (Math.log(v) - Math.log(TRUE_MULTIPLIER[i])) ** 2, 0) / est.length);
const RATIO = OBSERVED.map((o, i) => o / EXPECTED[i]);
const RATIO_ERROR = error(RATIO);
const CURVE = Array.from({ length: 121 }, (_, k) => { const t = toTheta((1000 * k) / 120); return [t, error(shrunk(t))] as [number, number]; });
const BEST = CURVE.reduce((b, c) => (c[1] < b[1] ? c : b));
const ERR_LO = 0.22, ERR_HI = 0.47;
/** The facilities the text follows: the smallest, and the one with the highest ratio. */
const NAMED: Record<number, string> = { 185: 'P186', 112: 'P113' };
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (x: number) => `${Math.round(100 * x)}%`;

/** Two hundred ratios and their shrunken versions at a frailty variance the reader sets, and the error of each against the truth. */
export function FrailtyShrinkage() {
  const [theta, setTheta] = useState(THETA_FIT);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const est = shrunk(theta), err = error(est), a = 1 / theta;

  const M = { l: 40, r: 14, t: 26 }, H1 = narrow ? 260 : 300, base1 = M.t + H1, gap = 70, top2 = base1 + gap, H2 = 120, base2 = top2 + H2, H = base2 + 40;
  const X = (e: number) => r2(M.l + (Math.log(e / E_MIN) / Math.log(E_MAX / E_MIN)) * (W - M.l - M.r));
  const Y = (s: number) => r2(M.t + (Math.log(S_MAX / Math.max(S_MIN, Math.min(S_MAX, s))) / Math.log(S_MAX / S_MIN)) * H1);
  const TX = (t: number) => r2(M.l + (Math.log(t / T_MIN) / Math.log(T_MAX / T_MIN)) * (W - M.l - M.r));
  const EY = (v: number) => r2(top2 + ((ERR_HI - Math.min(ERR_HI, v)) / (ERR_HI - ERR_LO)) * H2);
  const tFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return T_MIN * Math.pow(T_MAX / T_MIN, Math.max(0, Math.min(1, (x - M.l) / (W - M.l - M.r))));
  };
  const onLower = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), y = ((ev.clientY - b.top) * H) / b.height;
    return y > top2 - 20;
  };

  return (
    <div className="fs">
      <div className="fs-controls">
        <div className="slider"><label htmlFor="fs-theta">Frailty variance θ</label>
          <input id="fs-theta" type="range" min="0" max="1000" step="1" value={toSlider(theta)} aria-valuetext={`frailty variance ${fixed(theta, 3)}`}
            onChange={(e) => setTheta(toTheta(+e.target.value))} /><output htmlFor="fs-theta">{fixed(theta, theta < 0.1 ? 3 : 2)}</output></div>
        <button type="button" className="btn secondary fs-reset" onClick={() => setTheta(THETA_FIT)} disabled={Math.abs(theta - THETA_FIT) < 1e-9}>Back to the fitted value</button>
      </div>
      <div className="fs-legend" aria-hidden="true">
        <span><i className="ratio" />O/E</span><span><i className="est" />Shrunk toward 1</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Two hundred facilities' standardized ratios and their shrunken estimates at frailty variance ${fixed(theta, 3)}; error against the truth ${fixed(err, 3)}, against ${fixed(RATIO_ERROR, 3)} for the ratios`}
          onPointerDown={(ev) => { if (!onLower(ev)) return; dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setTheta(tFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setTheta(tFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }}>
          <text x={M.l} y={M.t - 12} className="fs-panel">Ratio against expected deaths, log scales</text>
          {[0.2, 0.5, 1, 2, 5].map((s) => <g key={s}><line x1={M.l} x2={W - M.r} y1={Y(s)} y2={Y(s)} className={s === 1 ? 'ref' : 'grid'} /><text x={M.l - 6} y={Y(s) + 4} textAnchor="end">{s}</text></g>)}
          {OBSERVED.map((_, i) => <line key={i} x1={X(EXPECTED[i])} x2={X(EXPECTED[i])} y1={Y(RATIO[i])} y2={Y(est[i])} className="fs-move" />)}
          {OBSERVED.map((_, i) => <circle key={i} cx={X(EXPECTED[i])} cy={Y(RATIO[i])} r={narrow ? 2.6 : 3} className="fs-ratio" />)}
          {OBSERVED.map((_, i) => <circle key={i} cx={X(EXPECTED[i])} cy={Y(est[i])} r={narrow ? 2.6 : 3} className="fs-est" />)}
          {Object.entries(NAMED).map(([i, name]) => <text key={name} x={X(EXPECTED[+i]) + 7} y={Y(RATIO[+i]) + 4} className="fs-name">{name}</text>)}
          {[3, 5, 10, 20, 30].map((e) => <text key={e} x={X(e)} y={base1 + 18} textAnchor="middle">{e}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={base1 + 36} textAnchor="middle" className="axis-title">Expected deaths</text>
          <text x={M.l} y={top2 - 12} className="fs-panel">{narrow ? 'Error against the true multipliers' : 'Error against the true multipliers, root mean square on the log scale'}</text>
          {[0.25, 0.35, 0.45].map((v) => <g key={v}><line x1={M.l} x2={W - M.r} y1={EY(v)} y2={EY(v)} className="grid" /><text x={M.l - 6} y={EY(v) + 4} textAnchor="end">{v}</text></g>)}
          <line x1={M.l} x2={W - M.r} y1={EY(RATIO_ERROR)} y2={EY(RATIO_ERROR)} className="fs-ratioline" />
          <text x={W - M.r} y={EY(RATIO_ERROR) - 5} textAnchor="end" className="fs-note">Ratios</text>
          <path d={path(CURVE.map(([t, v]) => [TX(t), EY(v)] as [number, number]))} className="fs-curve" />
          <line x1={TX(THETA_FIT)} x2={TX(THETA_FIT)} y1={base2} y2={base2 + 6} className="fs-fit" />
          {[0.01, 0.1, 1, 10].map((t) => <text key={t} x={TX(t)} y={base2 + 18} textAnchor="middle">{t}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{narrow ? 'Frailty variance θ, log scale' : 'Frailty variance θ, log scale; the tick marks pprof_py\u2019s estimate'}</text>
          <line x1={TX(theta)} x2={TX(theta)} y1={top2} y2={base2} className="fs-cursor" />
          <circle cx={TX(theta)} cy={EY(err)} r={4.5} className="fs-knob" />
        </svg>
      </div>
      <div className="fs-readouts">
        <div className="readout"><span className="v">{pct(5 / (a + 5))}</span><span className="k">Weight on its ratio at 5 expected</span></div>
        <div className="readout"><span className="v">{pct(30 / (a + 30))}</span><span className="k">At 30 expected</span></div>
        <div className="readout"><span className="v">{fixed(err, 3)}</span><span className="k">Error, shrunk</span></div>
        <div className="readout"><span className="v">{fixed(RATIO_ERROR, 3)}</span><span className="k">Error, ratios</span></div>
      </div>
      <p className="fig-say fs-say" aria-live="polite">
        At a frailty variance of {fixed(theta, 3)}, a facility expecting 5 deaths keeps {pct(5 / (a + 5))} of its ratio&rsquo;s distance from 1,
        and one expecting 30 keeps {pct(30 / (a + 30))}. Against the simulation&rsquo;s true multipliers, the shrunken estimates are off by {fixed(err, 3)} on
        the log scale, the ratios by {fixed(RATIO_ERROR, 3)}{err < RATIO_ERROR ? '' : ': too little variance pulls every facility to 1, the good with the bad'}.
        The error is smallest, {fixed(BEST[1], 3)}, near θ = {fixed(BEST[0], 2)}.
      </p>
    </div>
  );
}
