'use client';
import { useMemo, useState } from 'react';
import { Seg } from './Seg';
import { fixed, path, sigmoid } from '@/lib/figures';
import { sci } from '@/lib/draw';
import { useWidth } from '@/lib/useWidth';

type Nodes = '1' | '3' | '5' | '9';
const P0 = 0.2, ETA0 = Math.log(P0 / (1 - P0)), U_MAX = 4.2, LOG_2PI = Math.log(2 * Math.PI);
/** Probabilists' Gauss–Hermite rules, weights normalized to sum to 1 (numpy's hermegauss). */
const RULES: Record<Nodes, { x: number[]; w: number[] }> = {
  1: { x: [0.0], w: [1.0] },
  3: { x: [-1.7320508075688774, 0.0, 1.7320508075688774], w: [0.1666666666666666, 0.6666666666666669, 0.1666666666666666] },
  5: { x: [-2.8569700138728056, -1.355626179974266, 0.0, 1.355626179974266, 2.8569700138728056], w: [0.011257411327720677, 0.22207592200561257, 0.5333333333333335, 0.22207592200561257, 0.011257411327720677] },
  9: { x: [-4.512745863399783, -3.20542900285647, -2.07684797867783, -1.0232556637891326, 0.0, 1.0232556637891326, 2.07684797867783, 3.20542900285647, 4.512745863399783], w: [2.2345844007746607e-05, 0.0027891413212317692, 0.04991640676521782, 0.24409750289493953, 0.40634920634920635, 0.24409750289493953, 0.04991640676521782, 0.0027891413212317692, 2.2345844007746607e-05] }
};
const logSigmoid = (x: number) => (x >= 0 ? -Math.log1p(Math.exp(-x)) : x - Math.log1p(Math.exp(x)));

/**
 * One provider of n patients at a baseline risk of 20%, y of whom had the event, with a random effect σu, u ~ N(0, 1).
 * log f(u) is the log of the integrand: the provider's likelihood given u times the standard normal density.
 */
function provider(n: number, y: number, sigma: number) {
  const logf = (u: number) => y * logSigmoid(ETA0 + sigma * u) + (n - y) * logSigmoid(-(ETA0 + sigma * u)) - 0.5 * u * u - 0.5 * LOG_2PI;
  // the mode: the root of σ(y − nμ) − u, which falls strictly, by bisection
  let lo = -40, hi = 40;
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (sigma * (y - n * sigmoid(ETA0 + sigma * mid)) - mid > 0) lo = mid; else hi = mid; }
  const mode = (lo + hi) / 2, mu = sigmoid(ETA0 + sigma * mode);
  const h = 1 + sigma * sigma * n * mu * (1 - mu), s = 1 / Math.sqrt(h), top = logf(mode);
  // the integral, by Simpson's rule over ±12 standard deviations of the Laplace Gaussian
  const K = 1200, a = mode - 12 * s, step = (24 * s) / K;
  let sum = 0;
  for (let k = 0; k <= K; k++) sum += (k === 0 || k === K ? 1 : k % 2 ? 4 : 2) * Math.exp(logf(a + k * step) - top);
  const exact = top + Math.log((sum * step) / 3);
  const rule = (r: { x: number[]; w: number[] }) =>
    top + Math.log(s) + 0.5 * LOG_2PI + Math.log(r.x.reduce((t, x, k) => t + r.w[k] * Math.exp(logf(mode + s * x) - top + 0.5 * x * x), 0));
  return { logf, mode, s, top, exact, rule };
}

/** One provider's integrand against the Laplace Gaussian, and adaptive Gauss–Hermite rules of 1 to 9 nodes. */
export function LaplaceIntegrand() {
  const [n, setN] = useState(5);
  const [events, setEvents] = useState(5);
  const [sigma, setSigma] = useState(1);
  const [nodes, setNodes] = useState<Nodes>('1');
  const [box, W] = useWidth<HTMLDivElement>();
  const y = Math.min(events, n);
  const m = useMemo(() => provider(n, y, sigma), [n, y, sigma]);
  const errLaplace = -2 * (m.rule(RULES['1']) - m.exact), errRule = -2 * (m.rule(RULES[nodes]) - m.exact);
  const H = W < 520 ? 250 : 280, M = { l: 14, r: 14, t: 16, b: 40 };
  const X = (u: number) => M.l + ((u + U_MAX) / (2 * U_MAX)) * (W - M.l - M.r);
  const Y = (v: number) => M.t + (1 - v / 1.08) * (H - M.t - M.b);
  const grid = Array.from({ length: 281 }, (_, i) => -U_MAX + (2 * U_MAX * i) / 280);
  const integrand = path(grid.map((u) => [X(u), Y(Math.exp(m.logf(u) - m.top))] as [number, number]));
  const gaussian = path(grid.map((u) => [X(u), Y(Math.exp(-0.5 * ((u - m.mode) / m.s) ** 2))] as [number, number]));
  const prior = path(grid.map((u) => [X(u), Y(Math.exp(-0.5 * u * u))] as [number, number]));
  const pts = RULES[nodes].x.map((x) => m.mode + m.s * x).filter((u) => Math.abs(u) <= U_MAX);
  const fmtErr = (v: number) => (v === 0 ? '0' : (v < 0 ? '−' : '+') + (Math.abs(v) >= 0.001 ? fixed(Math.abs(v), 4) : sci(Math.abs(v))));
  const say = `The integrand peaks at u = ${fixed(m.mode, 2)}, pulled from the likelihood's peak toward 0 by the prior. ` +
    `The Laplace approximation replaces it by the Gaussian with the same peak and curvature, and misstates −2 log L by ${fmtErr(errLaplace)}` +
    (nodes === '1' ? '.' : `; ${nodes} adaptive Gauss–Hermite nodes, placed around the same peak, by ${fmtErr(errRule)}.`);

  return (
    <div className="lp">
      <div className="lp-controls">
        <div className="slider"><label htmlFor="lp-n">Patients</label><input id="lp-n" type="range" min="1" max="100" step="1" value={n} onChange={(ev) => setN(+ev.target.value)} /><output htmlFor="lp-n">{n}</output></div>
        <div className="slider"><label htmlFor="lp-y">Events</label><input id="lp-y" type="range" min="0" max={n} step="1" value={y} onChange={(ev) => setEvents(+ev.target.value)} /><output htmlFor="lp-y">{y}</output></div>
        <div className="slider"><label htmlFor="lp-s">σ</label><input id="lp-s" type="range" min="0.1" max="2" step="0.1" value={sigma} onChange={(ev) => setSigma(+ev.target.value)} /><output htmlFor="lp-s">{fixed(sigma, 1)}</output></div>
        <div className="toolbar"><Seg id="lp-nodes" label="Nodes" value={nodes} onChange={setNodes} options={[{ value: '1', label: '1' }, { value: '3', label: '3' }, { value: '5', label: '5' }, { value: '9', label: '9' }]} /></div>
      </div>
      <div className="lp-legend"><span><i className="sw f" />Integrand: likelihood × prior</span><span><i className="sw g" />Laplace Gaussian</span><span><i className="sw p" />Prior N(0, 1)</span><span><i className="dot" />Gauss–Hermite nodes</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${y} events among ${n} patients with sigma ${fixed(sigma, 1)}: the Laplace approximation is off by ${fmtErr(errLaplace)} in −2 log L`}>
          <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="lp-axis" />
          <path d={prior} className="lp-prior" />
          <path d={gaussian} className="lp-gauss" />
          <path d={integrand} className="lp-f" />
          {pts.map((u, k) => <circle key={k} cx={X(u)} cy={Y(Math.exp(m.logf(u) - m.top))} r={4} className="lp-node" />)}
          {[-4, -2, 0, 2, 4].map((u) => <text key={u} x={X(u)} y={H - M.b + 18} textAnchor="middle">{fixed(u, 0)}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">The provider&rsquo;s standardized effect u</text>
        </svg>
      </div>
      <div className="lp-readouts">
        <div className="readout"><span className="v">{fixed(-2 * m.exact, 4)}</span><span className="k">−2 log L, exact</span></div>
        <div className="readout"><span className="v">{fmtErr(errLaplace)}</span><span className="k">Laplace error</span></div>
        <div className="readout"><span className="v">{fmtErr(errRule)}</span><span className="k">Error with {nodes} {nodes === '1' ? 'node' : 'nodes'}</span></div>
      </div>
      <p className="fig-say lp-say" aria-live="polite">{say}</p>
    </div>
  );
}
