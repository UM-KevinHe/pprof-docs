'use client';
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { flagRates, type FlagRates } from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';

const E_MIN = 0.5, E_MAX = 100, N = 1200, Y_MAX = 0.1;
const SPAN = Math.log(E_MAX / E_MIN);
const TICKS = [0.5, 1, 2, 5, 10, 20, 50, 100];
const pct = (v: number) => `${(100 * v).toFixed(1)}%`;
const fmtE = (e: number) => (e < 10 ? fixed(e, 2) : fixed(e, 1));

/** The providers a test flags on one side, in words. */
const above = (k: number | null) => (k === null ? 'none' : `providers with ${k} or more events`);
const below = (k: number | null) => (k === null ? 'none' : k === 0 ? 'only providers with no events' : `providers with ${k} or fewer events`);

/** The chance that each test flags a provider whose count really is Poisson with mean E, across E. */
export function FlagRateByExpected() {
  const [e, setE] = useState(3);
  const [box, W] = useWidth<HTMLDivElement>();
  const curve = useMemo(() => Array.from({ length: N }, (_, i) => {
    const x = E_MIN * Math.exp((SPAN * i) / (N - 1));
    return [x, flagRates(x)] as [number, FlagRates];
  }), []);
  const at = useMemo(() => flagRates(e), [e]);

  const H = W < 520 ? 240 : 270, M = { l: 40, r: 14, t: 16, b: 44 };
  const X = (v: number) => M.l + (Math.log(v / E_MIN) / SPAN) * (W - M.l - M.r);
  const Y = (v: number) => M.t + (1 - Math.min(v, Y_MAX) / Y_MAX) * (H - M.t - M.b);
  const line = (key: 'exact' | 'midp') => path(curve.map(([x, r]) => [X(x), Y(r[key])] as [number, number]));
  const pick = (ev: ReactPointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - r.left) * W) / r.width;
    setE(E_MIN * Math.exp(Math.max(0, Math.min(1, (x - M.l) / (W - M.l - M.r))) * SPAN));
  };
  const slider = Math.round((1000 * Math.log(e / E_MIN)) / SPAN);
  const xc = X(e);

  return (
    <div className="fr">
      <div className="fr-controls">
        <div className="slider"><label htmlFor="fr-e">Expected</label><input id="fr-e" type="range" min="0" max="1000" step="1" value={slider} onChange={(ev) => setE(E_MIN * Math.exp((SPAN * +ev.target.value) / 1000))} /><output htmlFor="fr-e">{fmtE(e)}</output></div>
      </div>
      <div className="fr-legend"><span><i className="sw" />Mid-p test</span><span><i className="sw exact" />Exact test</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`At ${fmtE(e)} expected events the exact test flags ${pct(at.exact)} and the mid-p test ${pct(at.midp)} of providers at the national rate`}
          onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); pick(ev); }}
          onPointerMove={(ev) => { if (ev.currentTarget.hasPointerCapture(ev.pointerId)) pick(ev); }}>
          {[0, 0.025, 0.075, 0.1].map((v) => <line key={v} x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="grid" />)}
          <line x1={M.l} x2={W - M.r} y1={Y(0.05)} y2={Y(0.05)} className="ref" />
          <text x={M.l + 6} y={Y(0.05) - 6} textAnchor="start" className="fr-note">5%, the nominal level</text>
          {[0, 0.05, 0.1].map((v) => <text key={v} x={M.l - 8} y={Y(v) + 4} textAnchor="end">{Math.round(100 * v)}%</text>)}
          {TICKS.map((v) => <text key={v} x={X(v)} y={H - M.b + 18} textAnchor="middle">{v}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Expected events E, log scale</text>
          <path d={line('exact')} className="fr-exact" />
          <path d={line('midp')} className="fr-midp" />
          <line x1={xc} x2={xc} y1={M.t} y2={H - M.b} className="fr-cursor" />
          <circle cx={xc} cy={Y(at.exact)} r={4.5} className="fr-dot exact" />
          <circle cx={xc} cy={Y(at.midp)} r={4.5} className="fr-dot" />
          <circle cx={xc} cy={M.t} r={7} className="fr-knob" />
        </svg>
      </div>
      <div className="fr-readouts">
        <div className="readout"><span className="v">{pct(at.midp)}</span><span className="k">Mid-p test flags</span></div>
        <div className="readout"><span className="v">{pct(at.exact)}</span><span className="k">Exact test flags</span></div>
      </div>
      <p className="fig-say fr-say" aria-live="polite">
        At {fmtE(e)} expected events, a provider at the national rate is flagged {pct(at.exact)} of the time by the exact test
        and {pct(at.midp)} by the mid-p test, against a nominal 5%. Above the reference, the exact test flags {above(at.exactUp)} and
        the mid-p test {above(at.midpUp)}; below it, the exact test flags {below(at.exactDown)} and the mid-p test {below(at.midpDown)}.
      </p>
    </div>
  );
}
