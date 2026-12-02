'use client';
import { useState } from 'react';
import { Seg } from './Seg';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

type Side = 'above' | 'below';
type Test = 'score' | 'midp' | 'exact';
const P = 0.2, N_MIN = 5, N_MAX = 500, CRITICAL = 1.959964, HALF = 0.025, Y_MAX = 0.07;
const TESTS: Test[] = ['score', 'midp', 'exact'];
const NAMES: Record<Test, string> = { score: 'Score test', midp: 'Exact, mid-p (pprof)', exact: 'Exact, classical' };
const SHORT: Record<Test, string> = { score: 'score', midp: 'mid-p', exact: 'classical' };
type Size = { n: number; e: number; f: number[]; rate: Record<Test, [number, number]>; cut: Record<Test, [number | null, number | null]> };

/** P(O = k) for O ~ Binomial(n, 0.2), by the ratio of consecutive terms. */
function binomial(n: number): number[] {
  const f = new Array<number>(n + 1);
  f[0] = Math.pow(1 - P, n);
  for (let k = 0; k < n; k++) f[k + 1] = (f[k] * (n - k) * P) / ((k + 1) * (1 - P));
  return f;
}
/** Each test's chance of flagging a typical facility of n patients above and below the reference, and where it starts. */
function size(n: number): Size {
  const f = binomial(n), e = P * n, sd = Math.sqrt(n * P * (1 - P));
  const ge = new Array<number>(n + 2).fill(0), le = new Array<number>(n + 1).fill(0);
  for (let k = n; k >= 0; k--) ge[k] = ge[k + 1] + f[k];
  for (let k = 0; k <= n; k++) le[k] = (k ? le[k - 1] : 0) + f[k];
  const rate: Record<Test, [number, number]> = { score: [0, 0], midp: [0, 0], exact: [0, 0] };
  const cut: Record<Test, [number | null, number | null]> = { score: [null, null], midp: [null, null], exact: [null, null] };
  for (let k = 0; k <= n; k++) {
    const z = (k - e) / sd;
    const flagged: Record<Test, [boolean, boolean]> = {
      score: [z > CRITICAL, z < -CRITICAL],
      midp: [ge[k] - f[k] / 2 < HALF, le[k] - f[k] / 2 < HALF],
      exact: [ge[k] < HALF, le[k] < HALF],
    };
    for (const t of TESTS) {
      if (flagged[t][0] && k > e) { rate[t][0] += f[k]; if (cut[t][0] === null) cut[t][0] = k; }
      if (flagged[t][1] && k < e) { rate[t][1] += f[k]; cut[t][1] = k; }
    }
  }
  return { n, e, f, rate, cut };
}
const SIZES = Array.from({ length: N_MAX - N_MIN + 1 }, (_, i) => size(N_MIN + i));
const toN = (v: number) => Math.round(N_MIN * Math.pow(N_MAX / N_MIN, v / 1000));
const pct = (v: number) => `${(100 * v).toFixed(1)}%`;

/** How often each test flags a typical facility as its size grows, and where each draws its line at one size. */
export function TestsBySize() {
  const [v, setV] = useState(Math.round((1000 * Math.log(25 / N_MIN)) / Math.log(N_MAX / N_MIN)));
  const [side, setSide] = useState<Side>('above');
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const s = SIZES[toN(v) - N_MIN], d = side === 'above' ? 0 : 1;

  // flag rates by size
  const H = narrow ? 220 : 240, M = { l: 38, r: 12, t: 14, b: 40 };
  const X = (e: number) => M.l + (Math.log(e / (P * N_MIN)) / Math.log(N_MAX / N_MIN)) * (W - M.l - M.r);
  const Y = (r: number) => M.t + (1 - Math.min(r, Y_MAX) / Y_MAX) * (H - M.t - M.b);
  const line = (t: Test) => path(SIZES.map((z) => [X(z.e), Y(z.rate[t][d])] as [number, number]));
  const eTicks = [1, 2, 5, 10, 20, 50, 100].filter((t) => !narrow || [1, 5, 20, 100].includes(t));

  // the count's distribution at the chosen size
  const sd = Math.sqrt(s.n * P * (1 - P));
  const lo = Math.max(0, Math.floor(s.e - 4.5 * sd)), hi = Math.min(s.n, Math.ceil(s.e + 4.5 * sd) + 1);
  const H2 = narrow ? 200 : 210, N2 = { l: 38, r: 12, t: 30, b: 36 };
  const span = hi - lo + 1, bw = (W - N2.l - N2.r) / span;
  const X2 = (k: number) => N2.l + (k - lo + 0.5) * bw;
  const top = Math.max(...s.f.slice(lo, hi + 1)) * 1.1;
  const Y2 = (p: number) => N2.t + (1 - p / top) * (H2 - N2.t - N2.b);
  const [up, down] = s.cut.midp;
  const edges = TESTS.map((t) => ({ t, k: s.cut[t][d] })).filter((x): x is { t: Test; k: number } => x.k !== null);
  const at = new Map<number, Test[]>();
  edges.forEach(({ t, k }) => at.set(k, [...(at.get(k) ?? []), t]));
  const every = Math.max(1, Math.ceil(span / Math.max(4, Math.floor((W - N2.l - N2.r) / 30))));

  /** The counts a test flags on one side, or null when even the most extreme count is not flagged. */
  const counts = (k: number | null, dir: Side) => (k === null ? null : dir === 'above' ? `${k} or more readmissions` : k === 0 ? 'zero readmissions' : `${k} or fewer readmissions`);
  const sc = counts(s.cut.score[d], side), mp = counts(s.cut.midp[d], side);
  const cuts = sc && mp ? `The score test flags ${sc}, pprof ${mp}.`
    : sc ? `The score test flags ${sc}; pprof cannot flag a facility this small ${side} the reference.`
    : mp ? `The score test cannot flag a facility this small ${side} the reference; pprof flags ${mp}.`
    : `Neither the score test nor pprof can flag a facility this small ${side} the reference: even ${side === 'above' ? `${s.n} readmissions is` : 'zero readmissions is'} not unusual enough.`;
  const say = `With ${s.n} patients and ${fixed(s.e, 1)} expected readmissions, a typical facility is flagged ${side} the reference ${pct(s.rate.score[d])} of the time by the score test, `
    + `${pct(s.rate.midp[d])} by pprof's mid-p test and ${pct(s.rate.exact[d])} by the classical exact test, against a nominal 2.5% for one side. ${cuts}`;

  return (
    <div className="tbs">
      <div className="tbs-controls">
        <div className="slider"><label htmlFor="tbs-n">Patients</label><input id="tbs-n" type="range" min="0" max="1000" step="1" value={v} aria-valuetext={`${s.n} patients, ${fixed(s.e, 1)} expected readmissions`} onChange={(ev) => setV(+ev.target.value)} /><output>{s.n}</output></div>
        <div className="toolbar"><Seg id="tbs-side" label="Flagged" value={side} onChange={setSide} options={[{ value: 'above', label: 'Above' }, { value: 'below', label: 'Below' }]} /></div>
      </div>
      <div className="tbs-legend">{TESTS.map((t) => <span key={t}><i className={`sw ${t}`} />{NAMES[t]}</span>)}</div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Chance of flagging a typical facility ${side} the reference, by size: at ${s.n} patients, score ${pct(s.rate.score[d])}, mid-p ${pct(s.rate.midp[d])}, classical ${pct(s.rate.exact[d])}`}>
          {[0, 0.02, 0.04, 0.06].map((r) => <g key={r}><line x1={M.l} x2={W - M.r} y1={Y(r)} y2={Y(r)} className="grid" /><text x={M.l - 7} y={Y(r) + 4} textAnchor="end">{Math.round(100 * r)}%</text></g>)}
          <line x1={M.l} x2={W - M.r} y1={Y(HALF)} y2={Y(HALF)} className="ref" />
          <text x={W - M.r} y={Y(HALF) - 5} textAnchor="end" className="tbs-note">2.5%, nominal for one side</text>
          <path d={line('exact')} className="tbs-line exact" />
          <path d={line('score')} className="tbs-line score" />
          <path d={line('midp')} className="tbs-line midp" />
          <line x1={X(s.e)} x2={X(s.e)} y1={M.t} y2={H - M.b} className="tbs-cursor" />
          {TESTS.map((t) => <circle key={t} cx={X(s.e)} cy={Y(s.rate[t][d])} r={4} className={`tbs-dot ${t}`} />)}
          {eTicks.map((t) => <text key={t} x={X(t)} y={H - M.b + 18} textAnchor="middle">{t}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{narrow ? 'Expected readmissions, log scale' : 'Expected readmissions, log scale; each patient’s risk is 20%'}</text>
        </svg>
        <svg className="chart tbs-dist" viewBox={`0 0 ${W} ${H2}`} style={{ height: H2 }} role="img"
          aria-label={`The count's distribution for ${s.n} typical patients; pprof flags ${counts(up, 'above') ?? 'no count'} above the reference and ${counts(down, 'below') ?? 'no count'} below`}>
          <text x={N2.l} y={12} className="tbs-note">{narrow ? `Chance of each count, ${s.n} patients` : `Chance of each count for a typical facility of ${s.n} patients`}</text>
          {s.f.slice(lo, hi + 1).map((p, i) => {
            const k = lo + i, cls = up !== null && k >= up ? 'above' : down !== null && k <= down ? 'below' : 'none';
            return <rect key={k} x={X2(k) - bw * 0.36} y={Y2(p)} width={Math.max(1, bw * 0.72)} height={Math.max(0, Y2(0) - Y2(p))} rx={1.5} className={`tbs-bar ${cls}`} />;
          })}
          {[...at.entries()].map(([k, ts], i) => {
            const x = side === 'above' ? X2(k) - bw / 2 : X2(k) + bw / 2;
            return (
              <g key={k}>
                {ts.map((t) => <line key={t} x1={x} x2={x} y1={N2.t - 4} y2={Y2(0)} className={`tbs-edge ${t}`} />)}
                <text x={x + (side === 'above' ? 4 : -4)} y={N2.t + 8 + 13 * i} textAnchor={side === 'above' ? 'start' : 'end'} className="tbs-note">{ts.map((t) => SHORT[t]).join(', ')}</text>
              </g>
            );
          })}
          <line x1={N2.l} x2={W - N2.r} y1={Y2(0)} y2={Y2(0)} className="tbs-axis" />
          {Array.from({ length: span }, (_, i) => lo + i).filter((k) => k % every === 0).map((k) => <text key={k} x={X2(k)} y={H2 - N2.b + 16} textAnchor="middle">{k}</text>)}
          <text x={N2.l + (W - N2.l - N2.r) / 2} y={H2 - 3} textAnchor="middle" className="axis-title">Readmissions; colored where pprof flags</text>
        </svg>
      </div>
      <div className="tbs-readouts">
        {TESTS.map((t) => <div key={t} className="readout"><span className="v">{pct(s.rate[t][d])}</span><span className="k">{NAMES[t]}</span></div>)}
      </div>
      <p className="fig-say tbs-say" aria-live="polite">{say}</p>
    </div>
  );
}
