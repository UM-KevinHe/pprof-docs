'use client';
import { useMemo, useState } from 'react';
import { Seg } from './Seg';
import { gauss, rng } from '@/lib/draw';
import { huber } from '@/lib/empiricalNull';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

type Method = 'theory' | 'moments' | 'robust';
const N = 250, SHIFT = 6, CRITICAL = 1.959964, BIN = 0.25, Z_LO = -8, Z_HI = 14, BINS = (Z_HI - Z_LO) / BIN;
const S_MIN = 1, S_MAX = 2.4, Q_MAX = 0.4;
const NAMES: Record<Method, string> = { theory: 'N(0, 1)', moments: 'Mean and SD', robust: 'Robust fit' };
const DRAWS = (() => {
  const r = rng(4711);
  const g = Array.from({ length: N }, () => gauss(r));
  const order = g.map((_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const rank = new Array<number>(N);
  order.forEach((i, k) => { rank[i] = k; });
  return { g, rank };
})();
const binOf = (z: number) => Math.max(0, Math.min(BINS - 1, Math.floor((z - Z_LO) / BIN)));
/** The tallest column the figure can draw, over every spread on its slider. */
const MOST = (() => {
  let most = 0;
  for (let s = S_MIN; s <= S_MAX + 1e-9; s += 0.05) {
    const c = new Array<number>(BINS).fill(0);
    DRAWS.g.forEach((v) => { c[binOf(s * v)]++; });
    most = Math.max(most, ...c);
  }
  return most + 2;
})();

function meanSd(z: number[]) {
  const m = z.reduce((a, v) => a + v, 0) / z.length;
  return { location: m, scale: Math.sqrt(z.reduce((a, v) => a + (v - m) ** 2, 0) / (z.length - 1)) };
}

/** One group of facilities of similar size: ordinary ones spread by hidden variation, and a share truly worse. */
export function RobustNullFit() {
  const [spread, setSpread] = useState(1.6);
  const [share, setShare] = useState(0.1);
  const [method, setMethod] = useState<Method>('robust');
  const [box, W] = useWidth<HTMLDivElement>();
  const worse = Math.round(share * N);
  const z = useMemo(() => DRAWS.g.map((v, i) => spread * v + (DRAWS.rank[i] < worse ? SHIFT : 0)), [spread, worse]);
  const fits = useMemo(() => {
    const h = huber(z);
    return { theory: { location: 0, scale: 1 }, moments: meanSd(z), robust: { location: h.location, scale: h.scale } } as Record<Method, { location: number; scale: number }>;
  }, [z]);
  const verdict = (m: Method) => {
    const f = fits[m];
    const flags = z.map((v) => { const a = (v - f.location) / f.scale; return a > CRITICAL ? 1 : a < -CRITICAL ? -1 : 0; });
    return {
      flags,
      found: flags.filter((f2, i) => f2 > 0 && DRAWS.rank[i] < worse).length,
      others: flags.filter((f2, i) => f2 !== 0 && DRAWS.rank[i] >= worse).length,
    };
  };
  const all = { theory: verdict('theory'), moments: verdict('moments'), robust: verdict('robust') };
  const shown = all[method], fit = fits[method];

  // a unit histogram: one square per facility, ordinary ones below the truly worse in each column
  const M = { l: 12, r: 12, t: 8, b: 40 }, ROW = 18, LANES = 3;
  const bw = (W - M.l - M.r) / BINS, hu = Math.min(bw, 220 / MOST), sq = Math.max(2, bw - 1), sh = Math.max(1.5, hu - 1);
  const top = M.t + LANES * ROW + 10, H = top + MOST * hu + M.b;
  const X = (v: number) => M.l + ((v - Z_LO) / (Z_HI - Z_LO)) * (W - M.l - M.r);
  const base = H - M.b;
  const columns: number[][] = Array.from({ length: BINS }, () => []);
  z.map((v, i) => i).sort((a, b) => Number(DRAWS.rank[a] < worse) - Number(DRAWS.rank[b] < worse) || z[a] - z[b])
    .forEach((i) => columns[binOf(z[i])].push(i));
  const lanes: Method[] = ['theory', 'moments', 'robust'];
  const ticks = [-6, -4, -2, 0, 2, 4, 6, 8, 10, 12].filter((t) => W >= 520 || t % 4 === 0);
  const lo = fit.location - CRITICAL * fit.scale, hi = fit.location + CRITICAL * fit.scale;

  const m = fits.moments, r = fits.robust;
  const say = `${worse} of the ${N} facilities are truly worse. The mean and standard deviation are pulled toward them: center ${fixed(m.location, 2)}, standard deviation ${fixed(m.scale, 2)}, `
    + `flagging ${all.moments.found} of the ${worse}. The robust fit follows the ordinary facilities: center ${fixed(r.location, 2)}, standard deviation ${fixed(r.scale, 2)}, `
    + `flagging ${all.robust.found} of the ${worse}${all.robust.others ? ` and ${all.robust.others} ordinary ones` : ''}. Against N(0, 1), ${all.theory.others} ordinary facilities would be flagged.`;

  return (
    <div className="nf">
      <div className="nf-controls">
        <div className="slider"><label htmlFor="nf-s">Spread of ordinary facilities</label><input id="nf-s" type="range" min={S_MIN} max={S_MAX} step="0.05" value={spread} aria-valuetext={`standard deviation ${fixed(spread, 2)}`} onChange={(ev) => setSpread(+ev.target.value)} /><output>{fixed(spread, 2)}</output></div>
        <div className="slider"><label htmlFor="nf-q">Truly worse</label><input id="nf-q" type="range" min="0" max={Q_MAX} step="0.02" value={share} aria-valuetext={`${Math.round(100 * share)} percent`} onChange={(ev) => setShare(+ev.target.value)} /><output>{Math.round(100 * share)}%</output></div>
        <div className="toolbar"><Seg id="nf-method" label="Flag by" value={method} onChange={setMethod} options={lanes.map((l) => ({ value: l, label: NAMES[l] }))} /></div>
      </div>
      <div className="nf-legend"><span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span><span><i className="none" />Not flagged</span><span><i className="ring" />Truly worse</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${N} facilities' statistics; ${NAMES[method]} flags ${shown.found} of ${worse} truly worse and ${shown.others} ordinary facilities`}>
          {lanes.map((l, k) => {
            const f = fits[l], y = M.t + k * ROW + 9, sel = l === method;
            const a = Math.max(Z_LO, f.location - CRITICAL * f.scale), b = Math.min(Z_HI, f.location + CRITICAL * f.scale);
            return (
              <g key={l} className={`nf-lane${sel ? ' sel' : ''}`}>
                <line x1={X(a)} x2={X(b)} y1={y} y2={y} />
                <circle cx={X(f.location)} cy={y} r={3.5} />
                {X(b) + 84 < W - M.r
                  ? <text x={X(b) + 6} y={y + 4}>{NAMES[l]}</text>
                  : <text x={X(a) - 6} y={y + 4} textAnchor="end">{NAMES[l]}</text>}
              </g>
            );
          })}
          {[lo, hi].filter((v) => v > Z_LO && v < Z_HI).map((v, k) => <line key={k} x1={X(v)} x2={X(v)} y1={top - 4} y2={base} className="nf-cut" />)}
          {columns.map((col, b) => col.map((i, k) => (
            <rect key={i} x={M.l + b * bw + (bw - sq) / 2} y={base - (k + 1) * hu + (hu - sh) / 2} width={sq} height={sh} rx={Math.min(1.5, sh / 4)}
              className={`nf-unit ${shown.flags[i] > 0 ? 'above' : shown.flags[i] < 0 ? 'below' : 'none'}${DRAWS.rank[i] < worse ? ' ring' : ''}`} />
          )))}
          <line x1={M.l} x2={W - M.r} y1={base} y2={base} className="nf-axis" />
          {ticks.map((t) => <text key={t} x={X(t)} y={base + 18} textAnchor="middle">{t}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{W < 520 ? 'Each facility’s z, its score statistic' : 'Each facility’s z, its score statistic; the lines above span where each null does not flag'}</text>
        </svg>
      </div>
      <div className="table-scroll"><table className="data nf-table">
        <thead><tr><th scope="col">Null</th><th scope="col">Center</th><th scope="col">SD</th><th scope="col">Truly worse flagged</th><th scope="col">Ordinary flagged</th></tr></thead>
        <tbody>{lanes.map((l) => (
          <tr key={l} className={l === method ? 'sel' : undefined}><th scope="row">{NAMES[l]}</th><td>{fixed(fits[l].location, 2)}</td><td>{fixed(fits[l].scale, 2)}</td><td>{all[l].found} of {worse}</td><td>{all[l].others} of {N - worse}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="fig-say nf-say" aria-live="polite">{say}</p>
    </div>
  );
}
