'use client';
import { useMemo, useState } from 'react';
import { fixed } from '@/lib/figures';
import { SPLIT_DATA, bootstrapLimit, decompose, measures, simulate, truth } from '@/lib/reliability';
import { useWidth } from '@/lib/useWidth';

type Result = { truth: number; patients: number; rows: number; foundPatients: number; foundRows: number };
const cache = new Map<string, Result>();
/**
 * The lesson's 200 facilities with a fixed number of rows per patient and patients' own effects of the chosen spread:
 * the true reliability, and the bootstrap's estimate when it resamples patients or rows, from the bootstrap's variance
 * to first order (Σ(o − R·e)²/E² over the units it resamples). Noise found is pooled with the same weights.
 */
function compute(rows: number, sd: number): Result {
  const key = `${rows}-${sd}`, hit = cache.get(key);
  if (hit) return hit;
  const d = simulate({ ...SPLIT_DATA, rows: [rows, rows], patientSd: sd });
  const m = measures(d), t = truth(d), zero = new Float64Array(m.patients.length);
  const noise = decompose(m.patients, t.v, t.T).pooled, between = decompose(m.patients, zero, t.T).s2b;
  const vp = bootstrapLimit(d, 'patients'), vr = bootstrapLimit(d, 'rows');
  const res: Result = {
    truth: between / (between + noise),
    patients: decompose(m.patients, vp, m.ratio).iur,
    rows: decompose(m.rows, vr, m.ratio).iur,
    foundPatients: decompose(m.patients, vp, m.ratio).pooled / noise,
    foundRows: decompose(m.patients, vr, m.ratio).pooled / noise,
  };
  cache.set(key, res);
  return res;
}
const R_LO = 0.4, R_HI = 1, F_HI = 1.1;
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (x: number) => `${Math.round(100 * x)}%`;

/** Resampling rows or patients: when a patient's rows share their own effect, rows hide part of the noise. */
export function RowsOrPatients() {
  const [rows, setRows] = useState(6);
  const [sd, setSd] = useState(0.5);
  const res = useMemo(() => compute(rows, sd), [rows, sd]);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 640, gap = 36, PW = narrow ? W : (W - gap) / 2, PH = 150, labelW = 82, M = { r: 34, t: 30, b: 34 };
  const H = narrow ? 2 * PH + 24 : PH;
  // left: reliability, the truth as a line and each estimate as a dot on its own row
  const RX = (v: number) => r2(labelW + ((Math.min(R_HI, Math.max(R_LO, v)) - R_LO) / (R_HI - R_LO)) * (PW - labelW - M.r));
  const rowY = (k: number) => M.t + 26 + k * 38;
  // right: the share of the true noise each finds
  const x0 = narrow ? 0 : PW + gap, y0 = narrow ? PH + 24 : 0;
  const FX = (v: number) => r2(x0 + labelW + (Math.min(F_HI, v) / F_HI) * (PW - labelW - M.r));

  return (
    <div className="rp">
      <div className="rp-controls">
        <div className="slider"><label htmlFor="rp-rows">Rows per patient</label>
          <input id="rp-rows" type="range" min="1" max="12" step="1" value={rows} aria-valuetext={`${rows} rows per patient`} onChange={(e) => setRows(+e.target.value)} />
          <output htmlFor="rp-rows">{rows}</output></div>
        <div className="slider"><label htmlFor="rp-sd">How much patients differ</label>
          <input id="rp-sd" type="range" min="0" max="1.5" step="0.1" value={sd} aria-valuetext={`standard deviation ${fixed(sd, 1)} on the log-odds scale`} onChange={(e) => setSd(+e.target.value)} />
          <output htmlFor="rp-sd">{fixed(sd, 1)}</output></div>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`With ${rows} rows per patient: true reliability ${fixed(res.truth, 2)}; resampling patients ${fixed(res.patients, 2)}, finding ${pct(res.foundPatients)} of the noise; resampling rows ${fixed(res.rows, 2)}, finding ${pct(res.foundRows)}`}>
          <text x={0} y={14} className="rp-panel">Reliability, bootstrap resampling</text>
          {[0.4, 0.6, 0.8, 1].map((v) => <g key={v}>
            <line x1={RX(v)} x2={RX(v)} y1={M.t} y2={PH - M.b} className="grid" />
            <text x={RX(v)} y={PH - M.b + 16} textAnchor="middle">{fixed(v, 1)}</text>
          </g>)}
          <line x1={RX(res.truth)} x2={RX(res.truth)} y1={M.t} y2={PH - M.b} className="rp-truth" />
          <text x={RX(res.truth)} y={M.t - 4} textAnchor="middle" className="rp-note">true {fixed(res.truth, 2)}</text>
          {[['By patients', res.patients, 'pat'], ['By rows', res.rows, 'row']].map(([label, v, cls], k) => <g key={cls as string}>
            <text x={0} y={rowY(k) + 4} className="rp-label">{label as string}</text>
            <circle cx={RX(v as number)} cy={rowY(k)} r={6} className={`rp-dot ${cls}`} />
            <text x={RX(v as number) + 10} y={rowY(k) + 4} className="rp-val">{fixed(v as number, 2)}</text>
          </g>)}
          <text x={x0} y={y0 + 14} className="rp-panel">{narrow ? 'Noise found, of the true' : 'Noise the bootstrap finds, share of the true'}</text>
          {[0, 0.5, 1].map((v) => <g key={v}>
            <line x1={FX(v)} x2={FX(v)} y1={y0 + M.t} y2={y0 + PH - M.b} className={v === 1 ? 'ref' : 'grid'} />
            <text x={FX(v)} y={y0 + PH - M.b + 16} textAnchor="middle">{pct(v)}</text>
          </g>)}
          {[['By patients', res.foundPatients, 'pat'], ['By rows', res.foundRows, 'row']].map(([label, v, cls], k) => <g key={cls as string}>
            <text x={x0} y={y0 + rowY(k) + 4} className="rp-label">{label as string}</text>
            <rect x={FX(0)} y={y0 + rowY(k) - 7} width={r2(FX(v as number) - FX(0))} height={14} className={`rp-bar ${cls}`} />
            <text x={FX(v as number) + 6} y={y0 + rowY(k) + 4} className="rp-val">{pct(v as number)}</text>
          </g>)}
        </svg>
      </div>
      <p className="fig-say rp-say" aria-live="polite">
        With {rows} {rows === 1 ? 'row' : 'rows'} per patient and patients&rsquo; own effects spread {fixed(sd, 1)} on the log-odds scale, resampling rows finds {pct(res.foundRows)} of
        the noise and puts the reliability at {fixed(res.rows, 2)}; resampling patients finds {pct(res.foundPatients)} and puts it at {fixed(res.patients, 2)}. The
        true reliability is {fixed(res.truth, 2)}.
      </p>
    </div>
  );
}
