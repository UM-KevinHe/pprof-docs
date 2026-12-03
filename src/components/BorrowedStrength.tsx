'use client';
import { useMemo, useState } from 'react';
import { rng, gauss } from '@/lib/draw';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** The binary track's running example: a typical patient's risk of readmission is 20% at the population's middle. */
const BASE = Math.log(0.2 / 0.8), BETA = [0.5, -0.4, 0.3];
/** The facility of the fixed-effects page (40 patients, true effect 0.5), with patients 41 to 400 drawn the same way. */
const TRUE = 0.5, SEED = 19, N0 = 40, N_MAX = 400, A_LO = -2, A_HI = 2;
const expit = (x: number) => 1 / (1 + Math.exp(-x));
const { ETA, Y } = (() => {
  const r = rng(SEED);
  const score = () => BETA.reduce((s, b) => s + b * gauss(r), 0);
  const eta = Array.from({ length: N0 }, score);
  const y = eta.map((e): number => (r() < expit(BASE + TRUE + e) ? 1 : 0));
  for (let k = 0; k < N0; k++) r();                      // the fixed-effects page's figure draws its jitter here
  for (let k = N0; k < N_MAX; k++) { const e = score(); eta.push(e); y.push(r() < expit(BASE + TRUE + e) ? 1 : 0); }
  return { ETA: eta, Y: y };
})();
/** Facility sizes on the slider: every size up to about 50, then steps of about 1.5%. */
const SIZES = (() => {
  const out: number[] = [];
  for (let k = 0; k <= 300; k++) { const n = Math.round(5 * Math.pow(N_MAX / 5, k / 300)); if (n !== out[out.length - 1]) out.push(n); }
  return out;
})();
const GRID = Array.from({ length: 241 }, (_, k) => A_LO + (k / 240) * (A_HI - A_LO));
/** The root of a decreasing function on [−10, 10]. */
const root = (f: (a: number) => number) => {
  let lo = -10, hi = 10;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
};
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const signed = (d: number) => (Math.abs(d) < 0.005 ? '0' : `${d > 0 ? '+' : '−'}${fixed(Math.abs(d), 2)}`);

/** One facility's effect between its own patients and the population: the likelihood, the normal prior and their product. */
export function BorrowedStrength() {
  const [k, setK] = useState(SIZES.indexOf(N0));
  const [sigma, setSigma] = useState(0.5);
  const [box, W] = useWidth<HTMLDivElement>();
  const n = SIZES[k];
  const f = useMemo(() => {
    let O = 0;
    for (let j = 0; j < n; j++) O += Y[j];
    const expected = (a: number) => { let t = 0; for (let j = 0; j < n; j++) t += expit(BASE + a + ETA[j]); return t; };
    const own = O === 0 || O === n ? null : root((a) => O - expected(a));
    const post = root((a) => O - expected(a) - a / (sigma * sigma));
    let V = 0;
    if (own !== null) for (let j = 0; j < n; j++) { const p = expit(BASE + own + ETA[j]); V += p * (1 - p); }
    // log-likelihood of the facility's outcomes, log prior and their sum on the grid, each scaled to a peak of 1
    const lik = GRID.map((a) => { let t = 0; for (let j = 0; j < n; j++) { const e = BASE + a + ETA[j]; t += Y[j] * e - Math.log1p(Math.exp(e)); } return t; });
    const prior = GRID.map((a) => (-a * a) / (2 * sigma * sigma));
    const norm = (v: number[]) => { const top = Math.max(...v); return v.map((x) => Math.exp(x - top)); };
    return {
      O, own, post, V, w: own === null ? null : (sigma * sigma * V) / (1 + sigma * sigma * V),
      likelihood: norm(lik), prior: norm(prior), posterior: norm(lik.map((v, i) => v + prior[i])),
    };
  }, [n, sigma]);

  const H = W < 520 ? 250 : 270, M = { l: 14, r: 14, t: 16, b: 42 };
  const X = (a: number) => r2(M.l + ((a - A_LO) / (A_HI - A_LO)) * (W - M.l - M.r));
  const Yp = (v: number) => r2(M.t + (1 - v / 1.08) * (H - M.t - M.b));
  const curve = (v: number[]) => path(GRID.map((a, i) => [X(a), Yp(v[i])] as [number, number]));
  const side = f.post > 0.005 ? 'above' : f.post < -0.005 ? 'below' : '';
  const share = f.own === null ? null : f.post / f.own;
  const none = f.O === 0 ? 'none' : f.O === n ? 'all' : null;

  return (
    <div className="bw">
      <div className="bw-controls">
        <div className="slider"><label htmlFor="bw-n">Patients at this facility</label>
          <input id="bw-n" type="range" min={0} max={SIZES.length - 1} step={1} value={k}
            aria-valuetext={`${n} patients, ${f.O} readmitted`} onChange={(ev) => setK(+ev.target.value)} />
          <output htmlFor="bw-n">{n}</output></div>
        <div className="slider"><label htmlFor="bw-s">How much facilities differ, σ</label>
          <input id="bw-s" type="range" min={0.05} max={1.5} step={0.01} value={sigma}
            aria-valuetext={`sigma ${fixed(sigma, 2)} on the log-odds scale`} onChange={(ev) => setSigma(+ev.target.value)} />
          <output htmlFor="bw-s">{fixed(sigma, 2)}</output></div>
      </div>
      <div className="bw-legend">
        <span><i className="sw post" />Both together</span><span><i className="sw lik" />Its own patients</span>
        <span><i className="sw prior" />The population, N(0, σ²)</span>
        <span><i className="mk own" />Own estimate</span><span><i className={`mk pred ${side}`} />Predicted effect</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${n} patients, ${f.O} readmitted, sigma ${fixed(sigma, 2)}: own estimate ${f.own === null ? 'none' : signed(f.own)}, predicted effect ${signed(f.post)}`}>
          <line x1={M.l} x2={W - M.r} y1={Yp(0)} y2={Yp(0)} className="bw-axis" />
          <line x1={X(0)} x2={X(0)} y1={M.t} y2={Yp(0)} className="bw-zero" />
          <path d={curve(f.prior)} className="bw-prior" />
          <path d={curve(f.likelihood)} className="bw-lik" />
          <path d={curve(f.posterior)} className="bw-post" />
          {f.own !== null && f.own > A_LO && f.own < A_HI && Math.abs(f.own - f.post) > 0.03 && (
            <line x1={X(f.own)} x2={X(f.post)} y1={Yp(0) - 9} y2={Yp(0) - 9} className="bw-pull" markerEnd="url(#bw-arrow)" />
          )}
          <defs><marker id="bw-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L8 4L0 8Z" className="bw-head" /></marker></defs>
          <line x1={X(f.post)} x2={X(f.post)} y1={Yp(1)} y2={Yp(0)} className={`bw-mode ${side}`} />
          {f.own !== null && f.own > A_LO && f.own < A_HI && <circle cx={X(f.own)} cy={Yp(0)} r={5} className="bw-own" />}
          <circle cx={X(f.post)} cy={Yp(0)} r={5.5} className={`bw-dot ${side}`} />
          {[-2, -1, 0, 1, 2].map((a) => <text key={a} x={X(a)} y={H - M.b + 18} textAnchor="middle">{a === 0 ? '0' : a > 0 ? `+${a}` : `−${-a}`}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{W < 560 ? 'Effect against the middle, log-odds' : 'Effect against the population\u2019s middle, log-odds; each curve scaled to a peak of 1'}</text>
        </svg>
      </div>
      <div className="bw-readouts">
        <div className="readout"><span className="v">{f.O} of {n}</span><span className="k">Readmitted</span></div>
        <div className="readout"><span className="v">{f.own === null ? 'none' : signed(f.own)}</span><span className="k">Own estimate</span></div>
        <div className={`readout ${side}`}><span className="v">{signed(f.post)}</span><span className="k">Predicted effect</span></div>
        <div className="readout"><span className="v">{share === null ? '—' : `${Math.round(100 * share)}%`}</span><span className="k">Share of its own difference kept</span></div>
      </div>
      <p className="fig-say bw-say" aria-live="polite">
        {none === 'none'
          ? <>None of its {n} patients was readmitted, so their likelihood keeps rising toward lower effects and gives no finite estimate of its own. With the population, its predicted effect is {signed(f.post)}: finite, and below the middle by less than its patients alone suggest.</>
          : none === 'all'
            ? <>All {n} of its patients were readmitted, so their likelihood keeps rising toward higher effects and gives no finite estimate of its own. With the population, its predicted effect is {signed(f.post)}.</>
            : <>Its {n} patients, {f.O} of them readmitted, put its own estimate at {signed(f.own!)}. With facilities spread by σ = {fixed(sigma, 2)} around the middle, its predicted effect is {signed(f.post)}: it keeps {Math.round(100 * share!)}% of its own difference from the middle, close to σ²V&thinsp;/&thinsp;(1 + σ²V) = {fixed(f.w!, 2)}, with V = {fixed(f.V, 1)} the information in its patients&rsquo; outcomes.</>}
      </p>
    </div>
  );
}
