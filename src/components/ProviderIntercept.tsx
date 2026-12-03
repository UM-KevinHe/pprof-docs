'use client';
import { useMemo, useState } from 'react';
import { rng, gauss } from '@/lib/draw';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** Risk factors as in sim_kecc(): x1 standard normal, x2 present in 40% of patients, x3 standard normal. */
const BETA = [0.5, -0.4, 0.3];
/** One simulated facility, 0.5 above the population's middle; outcomes vary around its line with standard deviation 1. */
const TRUE = 0.5, SIGMA = 1, SEED = 23, N_MAX = 200, X_LO = -2, X_HI = 2, Y_LO = -3.5, Y_HI = 4;
const { ZB, Y } = (() => {
  const r = rng(SEED), zb: number[] = [], y: number[] = [];
  for (let k = 0; k < N_MAX; k++) {
    const x1 = gauss(r), x2 = r() < 0.4 ? 1 : 0, x3 = gauss(r);
    const s = BETA[0] * x1 + BETA[1] * x2 + BETA[2] * x3;
    zb.push(s); y.push(TRUE + s + SIGMA * gauss(r));
  }
  return { ZB: zb, Y: y };
})();
/** Facility sizes on the slider: every size up to about 40, then steps of about 2%. */
const SIZES = (() => {
  const out: number[] = [];
  for (let k = 0; k <= 300; k++) { const n = Math.round(2 * Math.pow(N_MAX / 2, k / 300)); if (n !== out[out.length - 1]) out.push(n); }
  return out;
})();
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const signed = (d: number) => (Math.abs(d) < 0.005 ? '0' : `${d > 0 ? '+' : '−'}${fixed(Math.abs(d), 2)}`);

/** One facility's patients around the population's middle line: its own intercept, and the random-effect prediction. */
export function ProviderIntercept() {
  const [k, setK] = useState(SIZES.indexOf(10));
  const [sa, setSa] = useState(0.5);
  const [box, W] = useWidth<HTMLDivElement>();
  const n = SIZES[k];
  const f = useMemo(() => {
    let m = 0;
    for (let j = 0; j < n; j++) m += Y[j] - ZB[j];
    const own = m / n, se = SIGMA / Math.sqrt(n), w = (sa * sa) / (sa * sa + (SIGMA * SIGMA) / n);
    return { own, se, w, pred: w * own };
  }, [n, sa]);

  const narrow = W < 560, H = narrow ? 280 : 320, M = { l: 36, r: 14, t: 14, b: 42 };
  const X = (v: number) => r2(M.l + ((v - X_LO) / (X_HI - X_LO)) * (W - M.l - M.r));
  const Yp = (v: number) => r2(M.t + (1 - (v - Y_LO) / (Y_HI - Y_LO)) * (H - M.t - M.b));
  const line = (c: number) => path([[X(X_LO), Yp(c + X_LO)], [X(X_HI), Yp(c + X_HI)]]);
  const band = `M${X(X_LO)} ${Yp(f.own + 1.96 * f.se + X_LO)}L${X(X_HI)} ${Yp(f.own + 1.96 * f.se + X_HI)}L${X(X_HI)} ${Yp(f.own - 1.96 * f.se + X_HI)}L${X(X_LO)} ${Yp(f.own - 1.96 * f.se + X_LO)}Z`;
  const side = f.pred > 0.005 ? 'above' : f.pred < -0.005 ? 'below' : '';

  return (
    <div className="pi">
      <div className="pi-controls">
        <div className="slider"><label htmlFor="pi-n">Patients at this facility</label>
          <input id="pi-n" type="range" min={0} max={SIZES.length - 1} step={1} value={k}
            aria-valuetext={`${n} patients`} onChange={(ev) => setK(+ev.target.value)} />
          <output htmlFor="pi-n">{n}</output></div>
        <div className="slider"><label htmlFor="pi-s">How much facilities differ, σ<sub>α</sub></label>
          <input id="pi-s" type="range" min={0.05} max={1.5} step={0.01} value={sa}
            aria-valuetext={`sigma alpha ${fixed(sa, 2)}`} onChange={(ev) => setSa(+ev.target.value)} />
          <output htmlFor="pi-s">{fixed(sa, 2)}</output></div>
      </div>
      <div className="pi-legend">
        <span><i className="sw mid" />The population&rsquo;s middle</span>
        <span><i className="sw own" />Its own estimate, with 95% band</span>
        <span><i className={`sw pred ${side}`} />Random-effect prediction</span>
        <span><i className="dot" />Its patients</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${n} patients: own estimate ${signed(f.own)} above the middle, standard error ${fixed(f.se, 2)}; random effects keep ${Math.round(100 * f.w)}%, a prediction of ${signed(f.pred)}`}>
          <defs><clipPath id="pi-clip"><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath></defs>
          {[-3, -2, -1, 0, 1, 2, 3, 4].map((v) => <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={Yp(v)} y2={Yp(v)} className="grid" />
            <text x={M.l - 6} y={Yp(v) + 4} textAnchor="end">{v < 0 ? `−${-v}` : v}</text>
          </g>)}
          {[-2, -1, 0, 1, 2].map((v) => <text key={v} x={X(v)} y={H - M.b + 16} textAnchor="middle">{v < 0 ? `−${-v}` : v > 0 ? `+${v}` : '0'}</text>)}
          <g clipPath="url(#pi-clip)">
            <path d={band} className="pi-band" />
            <path d={line(0)} className="pi-mid" />
            <path d={line(f.own)} className="pi-own" />
            <path d={line(f.pred)} className={`pi-pred ${side}`} />
            {ZB.slice(0, n).map((z, j) => <circle key={j} cx={X(z)} cy={Yp(Y[j])} r={3.4} className="pi-pt" />)}
          </g>
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 6} textAnchor="middle" className="axis-title">{narrow ? 'Risk factors’ part, Zβ' : 'Each patient’s risk factors’ part of the outcome, Zβ; the vertical axis is the outcome'}</text>
        </svg>
      </div>
      <div className="pi-readouts">
        <div className="readout"><span className="v">{signed(f.own)}</span><span className="k">Own estimate, the mean residual</span></div>
        <div className="readout"><span className="v">{fixed(f.se, 2)}</span><span className="k">Its standard error, σ/√n</span></div>
        <div className="readout"><span className="v">{Math.round(100 * f.w)}%</span><span className="k">Share kept by random effects</span></div>
        <div className={`readout ${side}`}><span className="v">{signed(f.pred)}</span><span className="k">Random-effect prediction</span></div>
      </div>
      <p className="fig-say pi-say" aria-live="polite">
        Its {n} patients sit on average {signed(f.own)} from the population&rsquo;s middle line: that mean residual is its fixed effect, give or take {fixed(1.96 * f.se, 2)} (95%).
        With facilities spread by σ<sub>α</sub>&nbsp;=&nbsp;{fixed(sa, 2)} and patients by σ&nbsp;=&nbsp;1, random effects keep σ<sub>α</sub>²&thinsp;/&thinsp;(σ<sub>α</sub>² + σ²/n)&nbsp;= {Math.round(100 * f.w)}% of it: {signed(f.pred)}.
      </p>
    </div>
  );
}
