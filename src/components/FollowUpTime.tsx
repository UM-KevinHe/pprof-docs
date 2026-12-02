'use client';
import { useState } from 'react';
import { rng } from '@/lib/draw';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** Forty simulated patients of one facility, every one dying at 0.2 a year, over a three-year period. */
const N = 40, RATE = 0.2, END = 3, LATE = 16, SEED = 372;
type Patient = { entry: number; death: number; leave: number };

/** A random permutation of 0..n−1 from the seeded generator. */
function shuffle(r: () => number, n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/**
 * Each patient's start, death time and an Exp(1) draw that the leaving rate scales into a leaving time.
 * The draws are stratified, one per 1/40 of the distribution, so that forty patients behave like many.
 * The last sixteen start dialysis during the period; the rest are on dialysis when it begins.
 */
const PATIENTS: Patient[] = (() => {
  const r = rng(SEED), p1 = shuffle(r, N), p2 = shuffle(r, N);
  const raw = Array.from({ length: N }, (_, j) => {
    const entry = j < N - LATE ? 0 : 2.5 * r();
    const e = -Math.log(1 - (p1[j] + 0.02 + 0.96 * r()) / N);
    const f = -Math.log(1 - (p2[j] + 0.02 + 0.96 * r()) / N);
    return { entry, death: entry + e / RATE, leave: f };
  });
  const order = shuffle(r, N).map((k) => raw[k]);
  return [...order.filter((p) => p.entry === 0), ...order.filter((p) => p.entry > 0).sort((a, b) => a.entry - b.entry)];
})();

type Outcome = { exit: number; died: boolean; left: boolean; lost: boolean };
/** What the facility sees at leaving rate c: the patient's exit and how the follow-up ended. */
function outcome(p: Patient, c: number): Outcome {
  const leave = c > 0 ? p.entry + p.leave / c : Infinity;
  const exit = Math.min(p.death, leave, END);
  const died = p.death <= Math.min(leave, END), left = leave < Math.min(p.death, END);
  return { exit, died, left, lost: left && p.death <= END };
}
function totals(c: number) {
  let deaths = 0, years = 0;
  for (const p of PATIENTS) { const o = outcome(p, c); years += o.exit - p.entry; if (o.died) deaths++; }
  return { deaths, years, share: deaths / N, rate: deaths / years };
}
const NONE = totals(0);
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Forty patients make every share a multiple of 2.5%, so one decimal shows it exactly. */
const pct = (x: number) => `${fixed(100 * x, 1)}%`;

/** Patients followed for different lengths of time: the share who died against deaths per year followed. */
export function FollowUpTime() {
  const [p, setP] = useState(40);
  const c = -Math.log(1 - p / 100);
  const now = totals(c);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const rowH = 7, M = { l: narrow ? 8 : 12, r: narrow ? 10 : 16, t: 14, b: 40 };
  const H = M.t + N * rowH + M.b;
  const X = (t: number) => r2(M.l + (t / END) * (W - M.l - M.r));
  const Y = (k: number) => M.t + (k + 0.5) * rowH;

  return (
    <div className="fu">
      <div className="fu-controls">
        <div className="slider"><label htmlFor="fu-leave">Leaving alive</label>
          <input id="fu-leave" type="range" min="0" max="60" step="1" value={p} aria-valuetext={`${p}% a year`} onChange={(e) => setP(+e.target.value)} /><output htmlFor="fu-leave">{p}% a year</output></div>
      </div>
      <div className="fu-legend" aria-hidden="true">
        <span><i className="dot" />Died while followed</span>
        <span><i className="tick" />Left alive</span>
        <span><i className="lost" />Died after leaving, unseen</span>
        <span><i className="ghost" />Time they would have been followed</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Follow-up of forty patients over three years; ${now.deaths} die while followed`}>
          {[0, 1, 2, 3].map((t) => <g key={t}><line x1={X(t)} x2={X(t)} y1={M.t - 6} y2={H - M.b + 4} className={t === END ? 'ref' : 'grid'} /><text x={X(t)} y={H - M.b + 20} textAnchor="middle">{t}</text></g>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Years since the start of the period</text>
          {PATIENTS.map((pt, k) => {
            const o = outcome(pt, c), y = Y(k), seen = Math.min(pt.death, END);
            return (
              <g key={k}>
                {o.left && <line x1={X(o.exit)} x2={X(seen)} y1={y} y2={y} className="fu-ghost" />}
                <line x1={X(pt.entry)} x2={X(o.exit)} y1={y} y2={y} className="fu-line" />
                {o.died && <circle cx={X(o.exit)} cy={y} r={3.1} className="fu-death" />}
                {o.left && <line x1={X(o.exit)} x2={X(o.exit)} y1={y - 3.2} y2={y + 3.2} className="fu-leave" />}
                {o.lost && <circle cx={X(pt.death)} cy={y} r={2.6} className="fu-lost" />}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="fu-readouts">
        <div className="readout"><span className="v">{now.deaths} of {N}</span><span className="k">Died while followed</span></div>
        <div className="readout"><span className="v">{pct(now.share)}</span><span className="k">Share who died</span></div>
        <div className="readout"><span className="v">{fixed(now.years, 1)}</span><span className="k">Patient-years followed</span></div>
        <div className="readout"><span className="v">{fixed(now.rate, 2)}</span><span className="k">Deaths per patient-year</span></div>
      </div>
      <p className="fig-say fu-say" aria-live="polite">
        {p === 0
          ? `No one leaves alive: ${now.deaths} of the ${N} patients die while followed, ${pct(now.share)}, over ${fixed(now.years, 1)} patient-years, ${fixed(now.rate, 2)} deaths per patient-year.`
          : `With ${p}% leaving alive each year, ${now.deaths} of the ${N} patients die while followed, ${pct(now.share)}, against ${pct(NONE.share)} if no one left. They are followed for ${fixed(now.years, 1)} patient-years, so the rate is ${fixed(now.rate, 2)} deaths per patient-year, against ${fixed(NONE.rate, 2)} if no one left.`}
      </p>
    </div>
  );
}
