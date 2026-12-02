'use client';
import { useId, useMemo, useState } from 'react';
import { gauss, rng } from '@/lib/draw';
import { fixed, path, sigmoid } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const N_MAX = 60, G_LO = -8, G_HI = 8, Y_LO = -6, Y_HI = 0.6;
const NORMALS = (() => { const r = rng(1993); return Array.from({ length: N_MAX }, () => gauss(r)); })();
const softplus = (x: number) => (x > 0 ? x + Math.log1p(Math.exp(-x)) : Math.log1p(Math.exp(x)));
const logit = (p: number) => Math.log(p / (1 - p));
/** Two decimals, without a negative zero. */
const two = (v: number) => fixed(Math.abs(v) < 0.005 ? 0 : v, 2);

/** The root of a decreasing function on [lo, hi], by bisection. */
function root(f: (g: number) => number, lo = -40, hi = 40): number {
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/**
 * One provider with n patients and y events, its effect γ the only unknown: patient j's risk is σ(γ + o_j), with
 * offsets o_j of the chosen spread summing to zero. The likelihood, Jeffreys' penalty ½ log I(γ), and both estimates.
 */
function provider(n: number, y: number, spread: number) {
  const z = NORMALS.slice(0, n), mean = z.reduce((s, v) => s + v, 0) / n, o = z.map((v) => spread * (v - mean));
  const probs = (g: number) => o.map((v) => sigmoid(g + v));
  const loglik = (g: number) => y * g - o.reduce((s, v) => s + softplus(g + v), 0);
  const info = (g: number) => probs(g).reduce((s, p) => s + p * (1 - p), 0);
  const penalty = (g: number) => 0.5 * Math.log(info(g));
  const ml = y === 0 ? -Infinity : y === n ? Infinity : root((g) => y - probs(g).reduce((s, p) => s + p, 0));
  // Firth's modified score: y − Σ p_j + Σ h_j (½ − p_j), with leverages h_j = p_j (1 − p_j) / I(γ)
  const firth = root((g) => {
    const p = probs(g), I = p.reduce((s, q) => s + q * (1 - q), 0);
    return p.reduce((u, q) => u - q + ((q * (1 - q)) / I) * (0.5 - q), y);
  });
  return { loglik, penalty, ml, firth, risk: probs(firth).reduce((s, p) => s + p, 0) / n };
}

/** Maximum likelihood against Firth's penalized likelihood for one provider's effect. */
export function FirthPenalty() {
  const [n, setN] = useState(20);
  const [events, setEvents] = useState(0);
  const [spread, setSpread] = useState(0);
  const [box, W] = useWidth<HTMLDivElement>();
  const clip = useId().replace(/:/g, '');
  const y = Math.min(events, n);
  const m = useMemo(() => provider(n, y, spread), [n, y, spread]);

  const H = W < 520 ? 270 : 300, M = { l: 34, r: 14, t: 26, b: 42 };
  const X = (g: number) => M.l + ((g - G_LO) / (G_HI - G_LO)) * (W - M.l - M.r);
  const Y = (v: number) => M.t + ((Y_HI - v) / (Y_HI - Y_LO)) * (H - M.t - M.b);
  const grid = Array.from({ length: 321 }, (_, i) => G_LO + ((G_HI - G_LO) * i) / 320);
  const supL = Number.isFinite(m.ml) ? m.loglik(m.ml) : 0;
  const supP = m.loglik(m.firth) + m.penalty(m.firth);
  const topPenalty = Math.max(...grid.map(m.penalty));
  const curve = (f: (g: number) => number) => path(grid.map((g) => [X(g), Y(Math.max(Y_LO - 1, f(g)))] as [number, number]));
  const inPlot = (g: number) => Math.max(G_LO, Math.min(G_HI, g));
  const shownFirth = inPlot(m.firth);
  const fmtG = (g: number) => (Number.isFinite(g) ? two(g) : g > 0 ? '+∞' : '−∞');
  const separated = y === 0 || y === n;

  let say = separated
    ? `With ${y === 0 ? 'no events' : 'an event for every patient'} among ${n} patients, the likelihood rises without end as γ ${y === 0 ? 'falls' : 'grows'}: maximum likelihood has no finite estimate. Jeffreys' penalty falls away instead of levelling off, and the penalized curve turns back at γ = ${fixed(m.firth, 2)}, a risk of ${fixed(100 * m.risk, 1)}%.`
    : `With ${y} events among ${n} patients, maximum likelihood gives γ = ${two(m.ml)} and Firth's estimate ${two(m.firth)}: the penalty pulls the estimate toward a risk of one half, by ${fixed(Math.abs(m.firth - m.ml), 2)} on the log-odds scale.`;
  say += spread === 0
    ? ` With equal risks the estimate is exactly the proportion (y + ½)/(n + 1) = ${fixed(y + 0.5, 1)}/${n + 1} = ${fixed(100 * (y + 0.5) / (n + 1), 1)}%: half an event and half a non-event added.`
    : ' With unequal risks the half event and half non-event are shared among the patients in proportion to their leverages.';

  return (
    <div className="fp">
      <div className="fp-controls">
        <div className="slider"><label htmlFor="fp-n">Patients</label><input id="fp-n" type="range" min="5" max={N_MAX} step="1" value={n} onChange={(ev) => setN(+ev.target.value)} /><output htmlFor="fp-n">{n}</output></div>
        <div className="slider"><label htmlFor="fp-y">Events</label><input id="fp-y" type="range" min="0" max={n} step="1" value={y} onChange={(ev) => setEvents(+ev.target.value)} /><output htmlFor="fp-y">{y}</output></div>
        <div className="slider"><label htmlFor="fp-s">Risk spread</label><input id="fp-s" type="range" min="0" max="2" step="0.1" value={spread} onChange={(ev) => setSpread(+ev.target.value)} /><output htmlFor="fp-s">{spread === 0 ? 'none' : fixed(spread, 1)}</output></div>
      </div>
      <div className="fp-legend"><span><i className="sw pen" />Penalized likelihood</span><span><i className="sw lik" />Likelihood</span><span><i className="sw jef" />Penalty, ½ log I(γ)</span><span><i className="dot firth" />Firth&rsquo;s estimate</span><span><i className="dot ml" />Maximum likelihood</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${y} events among ${n} patients: maximum likelihood estimate ${fmtG(m.ml)}, Firth estimate ${fixed(m.firth, 2)}`}>
          <defs><clipPath id={clip}><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath></defs>
          {[0, -2, -4, -6].map((v) => <line key={v} x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="grid" />)}
          {[0, -2, -4, -6].map((v) => <text key={v} x={M.l - 7} y={Y(v) + 4} textAnchor="end">{fixed(v, 0)}</text>)}
          <text x={M.l} y={M.t - 10} className="fp-note">Log-likelihood, from its highest value</text>
          <g clipPath={`url(#${clip})`}>
            <path d={curve((g) => m.penalty(g) - topPenalty)} className="fp-jef" />
            <path d={curve((g) => m.loglik(g) - supL)} className="fp-lik" />
            <path d={curve((g) => m.loglik(g) + m.penalty(g) - supP)} className="fp-pen" />
          </g>
          {Number.isFinite(m.ml) && m.ml >= G_LO && m.ml <= G_HI
            ? <circle cx={X(m.ml)} cy={Y(0)} r={5} className="fp-ml" />
            : <text x={separated && y === 0 ? M.l + 4 : W - M.r - 4} y={Y(0) - 8} textAnchor={y === 0 ? 'start' : 'end'} className="fp-label">{y === 0 ? '← maximum likelihood: −∞' : 'maximum likelihood: +∞ →'}</text>}
          <circle cx={X(shownFirth)} cy={Y(0)} r={5} className="fp-firth" />
          {[-8, -4, 0, 4, 8].map((g) => <text key={g} x={X(g)} y={H - M.b + 18} textAnchor="middle">{fixed(g, 0)}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Provider effect γ, the log-odds of the event</text>
        </svg>
      </div>
      <div className="fp-readouts">
        <div className="readout"><span className="v">{fmtG(m.ml)}</span><span className="k">Maximum likelihood</span></div>
        <div className="readout"><span className="v">{two(m.firth)}</span><span className="k">Firth</span></div>
        <div className="readout"><span className="v">{fixed(100 * m.risk, 1)}%</span><span className="k">Risk at Firth&rsquo;s estimate</span></div>
        <div className="readout"><span className="v">{two(logit((y + 0.5) / (n + 1)))}</span><span className="k">logit((y + ½)/(n + 1))</span></div>
      </div>
      <p className="fig-say fp-say" aria-live="polite">{say}</p>
    </div>
  );
}
