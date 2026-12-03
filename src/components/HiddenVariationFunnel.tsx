'use client';
import { useMemo, useState } from 'react';
import { Seg } from './Seg';
import { gauss, rng } from '@/lib/draw';
import { huber, rankGroups, type LocationScale } from '@/lib/empiricalNull';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

type NullKind = 'theory' | 'empirical';
const P = 0.2, LOGIT0 = Math.log(P / (1 - P)), FACILITIES = 600, CRITICAL = 1.959964, GROUPS = 4;
const N_MIN = 10, N_MAX = 1500, SHIFT = 0.6, ABOVE = 20, BELOW = 10, DIFFERENT = ABOVE + BELOW;
const E_MIN = P * N_MIN, E_MAX = P * N_MAX, Y_MAX = 3;
const THEORY: LocationScale = { location: 0, scale: 1, nIter: 0, converged: true };
const halfWidth = (e: number) => Math.sqrt((1 - P) / e); // √V / E for a facility whose patients all have risk P

type Facility = { n: number; e: number; u: number; d: number; draws: Float64Array };

/** 600 simulated facilities of 10 to 1,500 patients: each patient's uniform draw, a hidden deviation, and the truly different. */
function population(): Facility[] {
  const r = rng(20261201);
  const pop: Facility[] = [];
  for (let i = 0; i < FACILITIES; i++) {
    const n = Math.round(N_MIN * Math.pow(N_MAX / N_MIN, r()));
    const draws = new Float64Array(n);
    for (let j = 0; j < n; j++) draws[j] = r();
    draws.sort();
    pop.push({ n, e: P * n, u: gauss(r), d: 0, draws });
  }
  const order = pop.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  order.slice(0, ABOVE).forEach((i) => { pop[i].d = SHIFT; });
  order.slice(ABOVE, DIFFERENT).forEach((i) => { pop[i].d = -SHIFT; });
  return pop;
}
/** A facility's readmissions when each of its patients has risk p: how many of its sorted draws fall below p. */
function readmissions(draws: Float64Array, p: number): number {
  let lo = 0, hi = draws.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (draws[mid] < p) lo = mid + 1; else hi = mid; }
  return lo;
}
const pct = (v: number) => `${Math.round(100 * v)}%`;

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Simulated facilities on the funnel when they differ in ways the model does not record. With `calibrate`, the reader
 * can switch from N(0, 1) to an empirical null fitted within each quarter of the facilities by size.
 */
export function HiddenVariationFunnel({ calibrate = false }: { calibrate?: boolean }) {
  const [tau, setTau] = useState(0.15);
  const [kind, setKind] = useState<NullKind>(calibrate ? 'empirical' : 'theory');
  const [box, W] = useWidth<HTMLDivElement>();
  const pop = useMemo(population, []);
  const groups = useMemo(() => rankGroups(pop.map((f) => f.n), GROUPS), [pop]);
  const sim = useMemo(() => {
    const obs = pop.map((f) => readmissions(f.draws, 1 / (1 + Math.exp(-(LOGIT0 + tau * f.u + f.d)))));
    const z = obs.map((o, i) => (o - pop[i].e) / Math.sqrt(P * (1 - P) * pop[i].n));
    const fits = Array.from({ length: GROUPS }, (_, g) => huber(z.filter((_, i) => groups[i] === g)));
    return { obs, z, fits };
  }, [pop, groups, tau]);
  const nullOf = (i: number) => (kind === 'theory' ? THEORY : sim.fits[groups[i]]);
  const flags = sim.z.map((v, i) => { const n = nullOf(i), a = (v - n.location) / n.scale; return a > CRITICAL ? 1 : a < -CRITICAL ? -1 : 0; });
  const flagged = flags.filter((f) => f !== 0).length;
  const found = flags.filter((f, i) => f * pop[i].d > 0).length;
  const others = flags.filter((f, i) => f !== 0 && pop[i].d === 0).length;
  const quarters = Array.from({ length: GROUPS }, (_, g) => {
    const members = pop.map((_, i) => i).filter((i) => groups[i] === g && pop[i].d === 0);
    const es = pop.filter((_, i) => groups[i] === g).map((f) => f.e);
    return { share: members.filter((i) => flags[i] !== 0).length / members.length, lo: Math.min(...es), hi: Math.max(...es) };
  });

  // the funnel
  const H = W < 520 ? 270 : 310, M = { l: 30, r: 12, t: 14, b: 40 };
  const X = (e: number) => r2(M.l + (Math.log(e / E_MIN) / Math.log(E_MAX / E_MIN)) * (W - M.l - M.r));
  const Y = (v: number) => r2(M.t + (1 - Math.max(0, Math.min(Y_MAX, v)) / Y_MAX) * (H - M.t - M.b));
  const cuts = quarters.slice(0, -1).map((q, g) => Math.sqrt(q.hi * quarters[g + 1].lo));
  const segments = kind === 'theory'
    ? [{ x0: E_MIN, x1: E_MAX, f: THEORY }]
    : sim.fits.map((f, g) => ({ x0: g ? cuts[g - 1] : E_MIN, x1: g < GROUPS - 1 ? cuts[g] : E_MAX, f }));
  const band = (x0: number, x1: number, f: LocationScale) => {
    const es = Array.from({ length: 41 }, (_, k) => x0 * Math.pow(x1 / x0, k / 40));
    const up = es.map((e) => [X(e), Y(1 + (f.location + CRITICAL * f.scale) * halfWidth(e))] as [number, number]);
    const down = es.map((e) => [X(e), Y(1 + (f.location - CRITICAL * f.scale) * halfWidth(e))] as [number, number]);
    return { up, down };
  };
  const order = pop.map((_, i) => i).sort((a, b) => Math.abs(pop[a].d) - Math.abs(pop[b].d));
  const narrow = W < 520, radius = narrow ? 2.1 : 2.6;
  const ticks = [2, 5, 10, 30, 100, 300].filter((t) => W >= 520 || t !== 5);

  // the bars: ordinary facilities flagged in each quarter by size
  const HB = 96, B = { l: 30, r: 12, t: 18, b: 30 };
  const barTop = Math.max(0.3, ...quarters.map((q) => q.share)) * 1.1;
  const BY = (v: number) => B.t + (1 - v / barTop) * (HB - B.t - B.b);
  const slot = (W - B.l - B.r) / GROUPS;
  const range = (q: { lo: number; hi: number }) => `${q.lo < 10 ? fixed(q.lo, 0) : Math.round(q.lo)}–${Math.round(q.hi)}`;

  const say = kind === 'theory'
    ? `N(0, 1) flags ${flagged} facilities: ${found} of the ${DIFFERENT} simulated as truly different, and ${others} ordinary ones. `
      + `Among ordinary facilities, ${pct(quarters[0].share)} of the smallest quarter are flagged and ${pct(quarters[GROUPS - 1].share)} of the largest.`
    : `Fitted within each quarter by size, the null's standard deviation runs from ${fixed(sim.fits[0].scale, 2)} for the smallest facilities to ${fixed(sim.fits[GROUPS - 1].scale, 2)} for the largest, `
      + `and the funnel widens to match. It flags ${flagged}: ${found} of the ${DIFFERENT} truly different, and ${others} ordinary ones.`;

  return (
    <div className="hv">
      <div className={`hv-controls${calibrate ? ' two' : ''}`}>
        <div className="slider"><label htmlFor={`hv-tau-${calibrate ? 'c' : 'u'}`}>Hidden variation</label><input id={`hv-tau-${calibrate ? 'c' : 'u'}`} type="range" min="0" max="0.4" step="0.01" value={tau} aria-valuetext={`${fixed(tau, 2)} on the log-odds scale`} onChange={(ev) => setTau(+ev.target.value)} /><output>{fixed(tau, 2)}</output></div>
        {calibrate && <div className="toolbar"><Seg id="hv-null" label="Null" value={kind} onChange={setKind} options={[{ value: 'theory', label: 'N(0, 1)' }, { value: 'empirical', label: 'Empirical, by size' }]} /></div>}
      </div>
      <div className="hv-legend"><span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span><span><i className="none" />Not flagged</span><span><i className="ring" />Truly different</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${FACILITIES} simulated facilities on the funnel; ${flagged} flagged, ${found} of ${DIFFERENT} truly different and ${others} ordinary`}>
          {[0, 1, 2, 3].map((v) => <line key={v} x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="grid" />)}
          {segments.map((s, k) => {
            const b = band(s.x0, s.x1, s.f);
            return (
              <g key={k}>
                <path d={path(b.up) + [...b.down].reverse().map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z'} className="corridor" />
                <path d={path(b.up)} className="limit" />
                <path d={path(b.down)} className="limit" />
              </g>
            );
          })}
          {kind === 'empirical' && cuts.map((c) => <line key={c} x1={X(c)} x2={X(c)} y1={M.t} y2={H - M.b} className="hv-split" />)}
          <line x1={M.l} x2={W - M.r} y1={Y(1)} y2={Y(1)} className="ref" />
          {order.map((i) => (
            <circle key={i} cx={X(pop[i].e)} cy={Y(sim.obs[i] / pop[i].e)} r={pop[i].d ? radius + 0.9 : radius}
              className={`hv-pt ${flags[i] > 0 ? 'above' : flags[i] < 0 ? 'below' : 'none'}${pop[i].d ? ' ring' : ''}`} />
          ))}
          {[0, 1, 2, 3].map((v) => <text key={v} x={M.l - 8} y={Y(v) + 4} textAnchor="end">{v}</text>)}
          {ticks.map((t) => <text key={t} x={X(t)} y={H - M.b + 18} textAnchor="middle">{t}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{narrow ? 'Expected readmissions, log scale' : 'Expected readmissions, log scale; the vertical axis is observed ÷ expected'}</text>
        </svg>
        <svg className="chart hv-bars" viewBox={`0 0 ${W} ${HB}`} style={{ height: HB }} role="img"
          aria-label={`Ordinary facilities flagged, by size quarter: ${quarters.map((q) => pct(q.share)).join(', ')}`}>
          <text x={B.l} y={11} className="hv-note">{narrow ? 'Ordinary facilities flagged, by size' : 'Ordinary facilities flagged, by quarter of size (expected readmissions)'}</text>
          <line x1={B.l} x2={W - B.r} y1={BY(0.05)} y2={BY(0.05)} className="ref" />
          <text x={B.l - 6} y={BY(0.05) + 4} textAnchor="end" className="hv-note">5%</text>
          {quarters.map((q, g) => {
            const x = B.l + g * slot + slot * 0.2, w = slot * 0.6;
            return (
              <g key={g}>
                <rect x={x} y={BY(q.share)} width={w} height={Math.max(0, BY(0) - BY(q.share))} rx={2} className="hv-bar" />
                <text x={x + w / 2} y={BY(q.share) - 4} textAnchor="middle" className="hv-val">{pct(q.share)}</text>
                <text x={x + w / 2} y={HB - B.b + 16} textAnchor="middle">{range(q)}</text>
              </g>
            );
          })}
          <line x1={B.l} x2={W - B.r} y1={BY(0)} y2={BY(0)} className="hv-axis" />
        </svg>
      </div>
      <div className="hv-readouts">
        <div className="readout"><span className="v">{flagged}</span><span className="k">Flagged</span></div>
        <div className="readout"><span className="v">{found} of {DIFFERENT}</span><span className="k">Truly different flagged</span></div>
        <div className="readout"><span className="v">{others} of {FACILITIES - DIFFERENT}</span><span className="k">Ordinary flagged</span></div>
      </div>
      <p className="fig-say hv-say" aria-live="polite">{say}</p>
    </div>
  );
}
