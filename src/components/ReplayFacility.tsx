'use client';
import { useMemo, useState } from 'react';
import { gauss, rng } from '@/lib/draw';
import { fixed, path } from '@/lib/figures';
import { exactTest, flagRates, midpTest, poissonPmf } from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';

/**
 * One simulated facility of forty patients at the national rate, replayed 2,000 times. The patients stay the same:
 * four in ten start dialysis during the period, and each has a relative risk from their risk factors. Each replay
 * draws new death and leaving times; everyone dies at 0.2 a year times their relative risk and leaves alive at 0.1.
 */
const N = 40, REPLAYS = 2000, RATE = 0.2, LEAVE = 0.1, SEED = 31;
const FACILITY = (() => {
  const r = rng(SEED);
  return Array.from({ length: N }, () => { const late = r() < 0.4, u = r(), rr = Math.exp(0.5 * gauss(r) - 0.125); return { late, u, rr }; });
})();
/** Exp(1) draws for every replay and patient, a death draw and a leaving draw, scaled to times below. */
const DRAWS = (() => {
  const r = rng(SEED + 1), d = new Float64Array(2 * N * REPLAYS);
  for (let k = 0; k < d.length; k++) d[k] = -Math.log(1 - r());
  return d;
})();
/** Deaths and expected deaths in every replay of a period of the given length, with each replay's test decisions. */
function replay(years: number) {
  const O: number[] = [], E: number[] = [];
  let midp = 0, exact = 0, midpTheory = 0, exactTheory = 0;
  for (let s = 0; s < REPLAYS; s++) {
    let o = 0, e = 0;
    for (let j = 0; j < N; j++) {
      const p = FACILITY[j], entry = p.late ? 0.8 * years * p.u : 0, k = 2 * (s * N + j);
      const t = entry + DRAWS[k] / (RATE * p.rr), c = entry + DRAWS[k + 1] / LEAVE, x = Math.min(t, c, years);
      if (t <= Math.min(c, years)) o++;
      e += RATE * p.rr * (x - entry);
    }
    O.push(o); E.push(e);
    if (midpTest(e, o).flag !== 0) midp++;
    if (exactTest(e, o).flag !== 0) exact++;
    const f = flagRates(e);
    midpTheory += f.midp; exactTheory += f.exact;
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const sd = (v: number[]) => { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length); };
  const D = O.map((o, s) => o - E[s]);
  return {
    O, D, meanO: mean(O), meanE: mean(E), sdO: sd(O), sdD: sd(D),
    midp: midp / REPLAYS, exact: exact / REPLAYS, midpTheory: midpTheory / REPLAYS, exactTheory: exactTheory / REPLAYS,
  };
}
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (x: number) => `${fixed(100 * x, 1)}%`;

/** Replays of one facility: its deaths vary less than a Poisson count, deaths minus expected vary just as much. */
export function ReplayFacility() {
  const [years, setYears] = useState(3);
  const st = useMemo(() => replay(years), [years]);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560, gap = 28, PW = narrow ? W : (W - gap) / 2, PH = narrow ? 170 : 190, M = { l: 8, r: 8, t: 26, b: 34 };

  // left: the deaths in each replay, and a Poisson count with the same mean
  const maxO = Math.max(...st.O, Math.ceil(st.meanO + 4 * Math.sqrt(st.meanO)));
  const countO = new Array<number>(maxO + 1).fill(0);
  st.O.forEach((o) => countO[o]++);
  const pois = poissonPmf(st.meanO, maxO);
  const topO = Math.max(...countO.map((c) => c / REPLAYS), ...pois) * 1.1;
  const xO = (k: number) => r2(M.l + ((k + 0.5) / (maxO + 1)) * (PW - M.l - M.r));
  const yO = (p: number) => r2(M.t + (1 - p / topO) * (PH - M.t - M.b));
  const bw = Math.max(1, (PW - M.l - M.r) / (maxO + 1) - 1.5);

  // right: deaths minus expected, in bins one death wide, and the spread of a Poisson count about its mean
  const half = Math.ceil(4 * Math.sqrt(st.meanE)), bins = 2 * half + 1;
  const countD = new Array<number>(bins).fill(0);
  st.D.forEach((d) => { const b = Math.round(d) + half; if (b >= 0 && b < bins) countD[b]++; });
  const dens = (x: number) => Math.exp((-x * x) / (2 * st.meanE)) / Math.sqrt(2 * Math.PI * st.meanE);
  const topD = Math.max(...countD.map((c) => c / REPLAYS), dens(0)) * 1.1;
  const xD = (v: number) => r2((narrow ? 0 : PW + gap) + M.l + ((v + half + 0.5) / bins) * (PW - M.l - M.r));
  const y0D = narrow ? PH + gap : 0;
  const yD = (p: number) => r2(y0D + M.t + (1 - p / topD) * (PH - M.t - M.b));
  const bwD = Math.max(1, (PW - M.l - M.r) / bins - 1.5);
  const curve = Array.from({ length: 121 }, (_, i) => { const v = -half - 0.5 + ((2 * half + 1) * i) / 120; return [xD(v), yD(dens(v))] as [number, number]; });
  const H = narrow ? 2 * PH + gap : PH;
  const ticksO = Array.from({ length: maxO + 1 }, (_, k) => k).filter((k) => k % (maxO > 30 ? 10 : 5) === 0);
  const stepD = half > 12 ? 10 : 5;
  const ticksD = Array.from({ length: bins }, (_, i) => i - half).filter((v) => v % stepD === 0);

  return (
    <div className="rf">
      <div className="rf-controls">
        <div className="slider"><label htmlFor="rf-years">Years of follow-up</label>
          <input id="rf-years" type="range" min="1" max="6" step="0.5" value={years} aria-valuetext={`${years} years`} onChange={(e) => setYears(+e.target.value)} />
          <output htmlFor="rf-years">{fixed(years, 1)}</output></div>
      </div>
      <div className="rf-legend" aria-hidden="true">
        <span><i className="bar" />2,000 replays</span><span><i className="ref" />A Poisson count with the same mean</span><span><i className="line" />A Poisson count&rsquo;s spread about its mean</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Deaths in 2,000 replays, spread ${fixed(st.sdO, 2)}, and deaths minus expected, spread ${fixed(st.sdD, 2)}, against a Poisson count's ${fixed(Math.sqrt(st.meanE), 2)}`}>
          <text x={M.l} y={14} className="rf-panel">Deaths, O</text>
          <line x1={M.l} x2={PW - M.r} y1={PH - M.b} y2={PH - M.b} className="rf-axis" />
          {countO.map((c, k) => c > 0 && <rect key={k} x={r2(xO(k) - bw / 2)} y={yO(c / REPLAYS)} width={r2(bw)} height={r2(PH - M.b - yO(c / REPLAYS))} className="rf-bar" />)}
          {pois.map((p, k) => p > 0.0005 && <circle key={k} cx={xO(k)} cy={yO(p)} r={narrow ? 2.4 : 3} className="rf-ref" />)}
          {ticksO.map((k) => <text key={k} x={xO(k)} y={PH - M.b + 16} textAnchor="middle">{k}</text>)}
          <text x={(narrow ? 0 : PW + gap) + M.l} y={y0D + 14} className="rf-panel">Deaths minus expected, O − E</text>
          <line x1={xD(-half - 0.5)} x2={xD(half + 0.5)} y1={y0D + PH - M.b} y2={y0D + PH - M.b} className="rf-axis" />
          <line x1={xD(0)} x2={xD(0)} y1={y0D + M.t} y2={y0D + PH - M.b} className="ref" />
          {countD.map((c, i) => c > 0 && <rect key={i} x={r2(xD(i - half) - bwD / 2)} y={yD(c / REPLAYS)} width={r2(bwD)} height={r2(y0D + PH - M.b - yD(c / REPLAYS))} className="rf-bar" />)}
          <path d={path(curve)} className="rf-curve" />
          {ticksD.map((v) => <text key={v} x={xD(v)} y={y0D + PH - M.b + 16} textAnchor="middle">{v > 0 ? `+${v}` : v}</text>)}
        </svg>
      </div>
      <table className="rf-table">
        <thead><tr><th scope="col">Over {fixed(years, 1)} years</th><th scope="col">2,000 replays</th><th scope="col">A Poisson count</th></tr></thead>
        <tbody>
          <tr><th scope="row">Average deaths</th><td>{fixed(st.meanO, 2)}</td><td>{fixed(st.meanE, 2)}</td></tr>
          <tr><th scope="row">Spread of deaths (SD)</th><td>{fixed(st.sdO, 2)}</td><td>{fixed(Math.sqrt(st.meanO), 2)}</td></tr>
          <tr><th scope="row">Spread of deaths minus expected</th><td>{fixed(st.sdD, 2)}</td><td>{fixed(Math.sqrt(st.meanE), 2)}</td></tr>
          <tr><th scope="row">Flagged by the mid-p test</th><td>{pct(st.midp)}</td><td>{pct(st.midpTheory)}</td></tr>
          <tr><th scope="row">Flagged by the exact test</th><td>{pct(st.exact)}</td><td>{pct(st.exactTheory)}</td></tr>
        </tbody>
      </table>
      <p className="fig-say rf-say" aria-live="polite">
        Over {fixed(years, 1)} years the facility&rsquo;s patients are expected to have {fixed(st.meanE, 1)} deaths. The deaths vary less than a Poisson
        count&rsquo;s, a spread of {fixed(st.sdO, 2)} against {fixed(Math.sqrt(st.meanO), 2)}, because each patient dies at most once; deaths minus
        expected vary as a Poisson count does, {fixed(st.sdD, 2)} against {fixed(Math.sqrt(st.meanE), 2)}, and the tests flag the replays about as often
        as Poisson theory says.
      </p>
    </div>
  );
}
