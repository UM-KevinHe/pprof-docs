'use client';
import { useMemo, useState } from 'react';
import { rng } from '@/lib/draw';
import { fixed, grouped } from '@/lib/figures';
import { poissonPmf } from '@/lib/poisson';
import { draws, facility, replay } from '@/lib/recurrent';
import { useWidth } from '@/lib/useWidth';

/**
 * One simulated facility of forty patients at the national rate of hospitalization, replayed 2,000 times. The patients
 * keep their risk factors and follow-up; every replay draws each patient's own multiplier and hospitalizations anew.
 */
const N = 40, REPLAYS = 2000, SEED = 69, TIMES = 7000, BIN = 4, LO = 20;
const PATIENTS = facility(SEED, N);
const DRAWS = draws(SEED + 1, REPLAYS, N);
const ALIKE = replay(PATIENTS, DRAWS, REPLAYS, 0);
const E = ALIKE.E;
/** Each patient's hospitalization times in one replay: the first c of the patient's own uniform draws, sorted. */
function times(s: number, j: number, c: number) {
  const r = rng(TIMES + s * N + j), t = Array.from({ length: c }, () => r() * PATIENTS[j].years);
  return t.sort((a, b) => a - b);
}
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (x: number) => `${fixed(100 * x, 1)}%`;
const share = (v: Float64Array) => v.reduce((a, b) => a + b, 0) / v.length;

/** Replays of one facility: when patients differ, its hospitalizations spread far wider than a Poisson count's. */
export function RecurrentReplay() {
  const [sd, setSd] = useState(0.8);
  const [shown, setShown] = useState(0);
  const st = useMemo(() => replay(PATIENTS, DRAWS, REPLAYS, sd), [sd]);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560, gap = 28, PW = narrow ? W : (W - gap) / 2, PH = narrow ? 190 : 230, M = { l: 8, r: 8, t: 26, b: 34 };

  // left: the facility's hospitalizations in each replay, in bins of four, and a Poisson count with mean E
  const maxO = Math.max(...st.O), HI = Math.max(180, Math.ceil((maxO + 1) / 20) * 20), bins = (HI - LO) / BIN;
  const hist = new Array<number>(bins).fill(0);
  st.O.forEach((o) => { hist[Math.min(bins - 1, Math.max(0, Math.floor((o - LO) / BIN)))]++; });
  const pmf = poissonPmf(E, HI), pois = Array.from({ length: bins }, (_, b) => { let p = 0; for (let k = LO + b * BIN; k < LO + (b + 1) * BIN; k++) p += pmf[k]; return p; });
  const top = Math.max(...hist.map((c) => c / REPLAYS), ...pois) * 1.1;
  const xO = (o: number) => r2(M.l + ((o - LO) / (HI - LO)) * (PW - M.l - M.r));
  const yO = (p: number) => r2(M.t + (1 - p / top) * (PH - M.t - M.b));
  const bw = Math.max(1, (PW - M.l - M.r) / bins - 1.2);
  const ticks = Array.from({ length: (HI - LO) / 20 + 1 }, (_, k) => LO + 20 * k).filter((v) => v % (narrow || HI > 180 ? 40 : 20) === 0);
  const o = st.O[shown];

  // right: one replay's patients, most hospitalizations expected first, each with their follow-up and hospitalizations
  const x0 = (narrow ? 0 : PW + gap) + M.l, y0 = narrow ? PH + gap : 0, rowH = (PH - M.t - M.b) / N;
  const xT = (t: number) => r2(x0 + (t / 2) * (PW - M.l - M.r));
  const H = narrow ? 2 * PH + gap : PH;
  const rows = PATIENTS.map((p, j) => ({ y: r2(y0 + M.t + (j + 0.5) * rowH), end: xT(p.years), t: times(shown, j, st.counts[shown * N + j]) }));
  const counts = Array.from(st.counts.subarray(shown * N, (shown + 1) * N)).sort((a, b) => b - a);
  const busiestShown = o > 0 ? counts.slice(0, 4).reduce((a, b) => a + b, 0) / o : 0;

  return (
    <div className="rr">
      <div className="rr-controls">
        <div className="slider"><label htmlFor="rr-sd">How much patients differ</label>
          <input id="rr-sd" type="range" min="0" max="1" step="0.05" value={sd} aria-valuetext={`standard deviation ${fixed(sd, 2)} on the log scale`} onChange={(e) => setSd(+e.target.value)} />
          <output htmlFor="rr-sd">{fixed(sd, 2)}</output></div>
        <button type="button" className="btn secondary rr-next" onClick={() => setShown((shown + 1) % REPLAYS)}>Another replay</button>
      </div>
      <div className="rr-legend" aria-hidden="true">
        <span><i className="bar" />2,000 replays</span><span><i className="ref" />Patients alike: a Poisson count</span><span><i className="tick" />One hospitalization</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Hospitalizations at the facility in 2,000 replays: spread ${fixed(st.sdO, 1)} against a Poisson count's ${fixed(Math.sqrt(E), 1)}; replay ${shown + 1} has ${o}, and its four busiest patients have ${Math.round(100 * busiestShown)}% of them`}>
          <text x={M.l} y={14} className="rr-panel">Hospitalizations at the facility, O</text>
          <line x1={M.l} x2={PW - M.r} y1={PH - M.b} y2={PH - M.b} className="rr-axis" />
          <line x1={xO(E)} x2={xO(E)} y1={M.t} y2={PH - M.b} className="ref" />
          {hist.map((c, b) => c > 0 && <rect key={b} x={r2(xO(LO + b * BIN) + 0.6)} y={yO(c / REPLAYS)} width={r2(bw)} height={r2(PH - M.b - yO(c / REPLAYS))} className="rr-bar" />)}
          {pois.map((p, b) => p > 0.0008 && <circle key={b} cx={r2(xO(LO + (b + 0.5) * BIN))} cy={yO(p)} r={narrow ? 2.4 : 2.8} className="rr-ref" />)}
          <path d={`M${xO(o + 0.5)} ${PH - M.b + 2}l5 7h-10z`} className="rr-this" />
          {ticks.map((v) => <text key={v} x={xO(v)} y={PH - M.b + 20} textAnchor={v === LO ? 'start' : v === HI ? 'end' : 'middle'}>{v}</text>)}
          <text x={x0} y={y0 + 14} className="rr-panel">{narrow ? `Replay ${grouped(shown + 1)}: its 40 patients` : `Replay ${grouped(shown + 1)}: its 40 patients, most expected first`}</text>
          {rows.map((r, j) => <g key={j}>
            <line x1={x0} x2={r.end} y1={r.y} y2={r.y} className="rr-life" />
            {r.t.map((t, k) => <line key={k} x1={xT(t)} x2={xT(t)} y1={r2(r.y - rowH * 0.42)} y2={r2(r.y + rowH * 0.42)} className="rr-tick" />)}
          </g>)}
          <line x1={x0} x2={xT(2)} y1={y0 + PH - M.b} y2={y0 + PH - M.b} className="rr-axis" />
          {[0, 1, 2].map((t) => <text key={t} x={xT(t)} y={y0 + PH - M.b + 20} textAnchor={t === 0 ? 'start' : t === 2 ? 'end' : 'middle'}>{t === 2 ? '2 years' : t}</text>)}
        </svg>
      </div>
      <table className="rr-table">
        <thead><tr><th scope="col">Over 2,000 replays</th><th scope="col">Patients differ</th><th scope="col">Patients alike</th></tr></thead>
        <tbody>
          <tr><th scope="row">Hospitalizations, on average</th><td>{fixed(st.meanO, 1)}</td><td>{fixed(ALIKE.meanO, 1)}</td></tr>
          <tr><th scope="row">Their spread (SD)</th><td>{fixed(st.sdO, 1)}</td><td>{fixed(ALIKE.sdO, 1)}</td></tr>
          <tr><th scope="row">Variance over expected</th><td>{fixed(st.dispersion, 2)}</td><td>{fixed(ALIKE.dispersion, 2)}</td></tr>
          <tr><th scope="row">Dispersion estimated from the patients</th><td>{fixed(st.deviance, 2)}</td><td>{fixed(ALIKE.deviance, 2)}</td></tr>
          <tr><th scope="row">Flagged by the mid-p test</th><td>{pct(st.midp)}</td><td>{pct(ALIKE.midp)}</td></tr>
        </tbody>
      </table>
      <p className="fig-say rr-say" aria-live="polite">
        {sd === 0
          ? <>With patients alike, each patient&rsquo;s hospitalizations are a Poisson count, and so is the facility&rsquo;s: they average {fixed(st.meanO, 1)} where {fixed(E, 1)} are
            expected, with a spread of {fixed(st.sdO, 1)}, and the mid-p test flags {pct(st.midp)} of the replays of this ordinary facility.</>
          : <>With patients&rsquo; own multipliers spread by {fixed(sd, 2)} on the log scale, the facility&rsquo;s hospitalizations still average {fixed(st.meanO, 1)} where {fixed(E, 1)} are
            expected, but they spread {fixed(st.sdO, 1)} where a Poisson count spreads {fixed(Math.sqrt(E), 1)}: a variance {fixed(st.dispersion, 2)} times the expected count.
            The busiest four patients have {Math.round(100 * share(st.busiest))}% of a replay&rsquo;s hospitalizations on average, against {Math.round(100 * share(ALIKE.busiest))}% when
            patients are alike, and the mid-p test flags {pct(st.midp)} of the replays of this ordinary facility.</>}
      </p>
    </div>
  );
}
