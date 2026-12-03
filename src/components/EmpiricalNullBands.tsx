'use client';
import { useMemo, useState } from 'react';
import { Seg } from './Seg';
import { gauss, rng } from '@/lib/draw';
import { huber, rankGroups, type LocationScale } from '@/lib/empiricalNull';
import { fixed, grouped } from '@/lib/figures';
import { midpTest } from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';

type NullKind = 'theory' | 'one' | 'groups';
const PROVIDERS = 1000, GROUPS = 4, CRITICAL = 1.959964, E_MIN = 3, E_MAX = 300, Z_MAX = 5.4;
const UP = 30, DOWN = 20; // simulated as truly different: twice and half the national rate
const THEORY: LocationScale = { location: 0, scale: 1, nIter: 0, converged: true };

type Provider = { e: number; u: number; draw: number; diff: number };
/** A fixed simulated population: expected events, unexplained deviations, Poisson draws and the truly different. */
function population(): Provider[] {
  const r = rng(20261201);
  const pop: Provider[] = [];
  while (pop.length < PROVIDERS) {
    const e = Math.exp(Math.log(20) + 0.9 * gauss(r));
    if (e >= E_MIN && e <= E_MAX) pop.push({ e, u: gauss(r), draw: r(), diff: 0 });
  }
  const order = pop.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  order.slice(0, UP).forEach((i) => { pop[i].diff = Math.log(2); });
  order.slice(UP, UP + DOWN).forEach((i) => { pop[i].diff = Math.log(0.5); });
  return pop;
}
/** The Poisson quantile at u, summing the mass from 0, so that a provider's count moves smoothly with its mean. */
function poissonQuantile(lambda: number, u: number): number {
  let logf = -lambda, cdf = 0, k = 0;
  const cap = lambda + 40 * Math.sqrt(lambda) + 60;
  for (;;) {
    cdf += Math.exp(logf);
    if (cdf >= u || k > cap) return k;
    k++;
    logf += Math.log(lambda / k);
  }
}

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Simulated providers' mid-p statistics against the theoretical null, one empirical null, or one per size quarter. */
export function EmpiricalNullBands() {
  const [kind, setKind] = useState<NullKind>('theory');
  const [tau, setTau] = useState(0.15);
  const [box, W] = useWidth<HTMLDivElement>();
  const pop = useMemo(population, []);
  const groups = useMemo(() => rankGroups(pop.map((p) => p.e), GROUPS), [pop]);
  const z = useMemo(() => pop.map((p) => {
    const lambda = p.e * Math.exp(-tau * tau / 2 + tau * p.u + p.diff);
    return midpTest(p.e, poissonQuantile(lambda, p.draw)).z;
  }), [pop, tau]);
  const fits = useMemo(() => ({
    one: huber(z),
    groups: Array.from({ length: GROUPS }, (_, g) => huber(z.filter((_, i) => groups[i] === g))),
  }), [z, groups]);
  const nullOf = (i: number) => (kind === 'theory' ? THEORY : kind === 'one' ? fits.one : fits.groups[groups[i]]);
  const flags = z.map((v, i) => { const n = nullOf(i), a = (v - n.location) / n.scale; return a > CRITICAL ? 1 : a < -CRITICAL ? -1 : 0; });
  const flagged = flags.filter((f) => f !== 0).length;
  const found = flags.filter((f, i) => f * pop[i].diff > 0).length;
  const others = flags.filter((f, i) => f !== 0 && pop[i].diff === 0).length;
  const othersLargest = flags.filter((f, i) => f !== 0 && pop[i].diff === 0 && groups[i] === GROUPS - 1).length;

  const H = W < 520 ? 320 : 360, M = { l: 34, r: 12, t: 30, b: 40 };
  const X = (e: number) => r2(M.l + (Math.log(e / E_MIN) / Math.log(E_MAX / E_MIN)) * (W - M.l - M.r));
  const Y = (v: number) => r2(M.t + ((Z_MAX - Math.max(-Z_MAX, Math.min(Z_MAX, v))) / (2 * Z_MAX)) * (H - M.t - M.b));
  const sizes = Array.from({ length: GROUPS }, (_, g) => pop.filter((_, i) => groups[i] === g).map((p) => p.e));
  const cuts = sizes.slice(0, -1).map((s, g) => Math.sqrt(Math.max(...s) * Math.min(...sizes[g + 1])));
  const segments = kind === 'groups'
    ? fits.groups.map((f, g) => ({ x0: g ? cuts[g - 1] : E_MIN, x1: g < GROUPS - 1 ? cuts[g] : E_MAX, f }))
    : [{ x0: E_MIN, x1: E_MAX, f: kind === 'one' ? fits.one : THEORY }];
  const radius = W < 520 ? 2.3 : 2.8;
  const order = pop.map((_, i) => i).sort((a, b) => Math.abs(pop[a].diff) - Math.abs(pop[b].diff));
  const T = UP + DOWN;
  const tail = `${found} of the ${T} simulated as truly different, and ${others} others`;
  const say = kind === 'theory'
    ? `N(0, 1) flags ${flagged} providers: ${tail}${others ? `, ${othersLargest} of them in the largest quarter by size` : ''}.`
    : kind === 'one'
      ? `One empirical null, centred at ${fixed(fits.one.location, 2)} with standard deviation ${fixed(fits.one.scale, 2)}, flags ${flagged}: ${tail}, ${othersLargest} of them in the largest quarter.${tau >= 0.05 ? ' A single spread is too narrow for large providers and too wide for small ones.' : ''}`
      : `Fitted within each quarter by size, the null's standard deviation runs from ${fixed(fits.groups[0].scale, 2)} for the smallest providers to ${fixed(fits.groups[GROUPS - 1].scale, 2)} for the largest. It flags ${flagged}: ${tail}.`;

  return (
    <div className="en">
      <div className="en-controls">
        <div className="slider"><label htmlFor="en-tau">Unexplained variation</label><input id="en-tau" type="range" min="0" max="0.3" step="0.01" value={tau} onChange={(ev) => setTau(+ev.target.value)} /><output htmlFor="en-tau">{fixed(tau, 2)}</output></div>
        <div className="toolbar"><Seg id="en-null" label="Null" value={kind} onChange={setKind} options={[{ value: 'theory', label: 'N(0, 1)' }, { value: 'one', label: 'Empirical' }, { value: 'groups', label: 'By size' }]} /></div>
      </div>
      <div className="en-legend"><span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span><span><i className="none" />Not flagged</span><span><i className="ring" />Simulated as truly different</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${grouped(PROVIDERS)} simulated providers; the chosen null flags ${flagged}, ${found} of ${T} truly different and ${others} others`}>
          {segments.map((s, k) => {
            const top = Y(s.f.location + CRITICAL * s.f.scale), bottom = Y(s.f.location - CRITICAL * s.f.scale);
            return (
              <g key={k}>
                <rect x={X(s.x0)} y={top} width={X(s.x1) - X(s.x0)} height={bottom - top} className="en-band" />
                <line x1={X(s.x0)} x2={X(s.x1)} y1={top} y2={top} className="en-edge" />
                <line x1={X(s.x0)} x2={X(s.x1)} y1={bottom} y2={bottom} className="en-edge" />
                {(W >= 520 || k === 0 || k === segments.length - 1) && (
                  <text x={Math.max(M.l + 24, Math.min(W - M.r - 24, (X(s.x0) + X(s.x1)) / 2))} y={M.t - 10} textAnchor="middle" className="en-sd">
                    {kind === 'theory' ? 'N(0, 1)' : `σ ${fixed(s.f.scale, 2)}`}
                  </text>
                )}
              </g>
            );
          })}
          {kind === 'groups' && cuts.map((c) => <line key={c} x1={X(c)} x2={X(c)} y1={M.t} y2={H - M.b} className="en-split" />)}
          <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="en-zero" />
          {order.map((i) => (
            <circle key={i} cx={X(pop[i].e)} cy={Y(z[i])} r={pop[i].diff ? radius + 0.8 : radius}
              className={`en-pt ${flags[i] > 0 ? 'above' : flags[i] < 0 ? 'below' : 'none'}${pop[i].diff ? ' ring' : ''}`} />
          ))}
          {[-4, -2, 0, 2, 4].map((v) => <text key={v} x={M.l - 7} y={Y(v) + 4} textAnchor="end">{fixed(v, 0)}</text>)}
          {[3, 10, 30, 100, 300].map((v) => <text key={v} x={X(v)} y={H - M.b + 18} textAnchor="middle">{v}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Expected events, log scale</text>
        </svg>
      </div>
      <div className="en-readouts">
        <div className="readout"><span className="v">{flagged}</span><span className="k">Flagged</span></div>
        <div className="readout"><span className="v">{found} of {T}</span><span className="k">Truly different flagged</span></div>
        <div className="readout"><span className="v">{others}</span><span className="k">Others flagged</span></div>
      </div>
      <p className="fig-say en-say" aria-live="polite">{say}</p>
    </div>
  );
}
