'use client';
import { useMemo, useState } from 'react';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** A continuous outcome: true slope 0.5, patient noise 1, facility effects of SD 0.5, risk varying as much within as between. */
const BETA = 0.5, NOISE = 1, SIGMA_U = 0.5, VAR_BETWEEN = 1, VAR_WITHIN = 1;
const N_MIN = 2, N_MAX = 500, Y_LO = 0.2, Y_HI = 0.8;
const toN = (v: number) => N_MIN * Math.pow(N_MAX / N_MIN, v / 1000);

/**
 * Expected slopes with many facilities of n patients each, when facility effects correlate rho with the facilities' mean
 * risk. Within facilities the slope is unbiased; between them it absorbs the correlation; random effects weigh the
 * between comparison by λ² = noise² / (noise² + n σ_u²), pooled least squares by 1.
 */
function slopes(n: number, rho: number) {
  const between = BETA + (rho * SIGMA_U * Math.sqrt(VAR_BETWEEN)) / (VAR_BETWEEN + VAR_WITHIN / n);
  const w = (n - 1) * VAR_WITHIN, b = n * VAR_BETWEEN + VAR_WITHIN;
  const lambda2 = NOISE ** 2 / (NOISE ** 2 + n * SIGMA_U ** 2);
  return { pooled: (w * BETA + b * between) / (w + b), random: (w * BETA + lambda2 * b * between) / (w + lambda2 * b) };
}

/** Pooled, random-effects and fixed-effects slopes as facilities grow, when their effects follow case mix. */
export function CaseMixSlopes() {
  const [rho, setRho] = useState(0.6);
  const [v, setV] = useState(Math.round((1000 * Math.log(20 / N_MIN)) / Math.log(N_MAX / N_MIN)));
  const n = toN(v), at = slopes(n, rho);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const grid = useMemo(() => Array.from({ length: 161 }, (_, k) => toN((1000 * k) / 160)), []);
  const curves = useMemo(() => grid.map((g) => slopes(g, rho)), [grid, rho]);

  const H = narrow ? 250 : 280, M = { l: 34, r: 14, t: 14, b: 40 };
  const X = (x: number) => M.l + (Math.log(x / N_MIN) / Math.log(N_MAX / N_MIN)) * (W - M.l - M.r);
  const Y = (s: number) => M.t + ((Y_HI - Math.max(Y_LO, Math.min(Y_HI, s))) / (Y_HI - Y_LO)) * (H - M.t - M.b);
  const line = (k: 'pooled' | 'random') => path(grid.map((g, i) => [X(g), Y(curves[i][k])] as [number, number]));
  const ticks = [2, 5, 10, 20, 50, 100, 200, 500].filter((t) => !narrow || [2, 10, 100, 500].includes(t));
  const share = Math.abs(at.pooled - BETA) > 1e-9 ? (at.random - BETA) / (at.pooled - BETA) : 0;
  const size = n < 10 ? fixed(n, 1) : String(Math.round(n));

  const say = Math.abs(rho) < 0.025
    ? 'With facility effects unrelated to case mix, pooled, random and fixed effects all estimate the true slope, 0.50.'
    : `With ${size} patients per facility, random effects estimate ${fixed(at.random, 3)}: ${Math.round(100 * share)}% of the way from the fixed-effects slope, 0.500, `
      + `to the pooled ${fixed(at.pooled, 3)}. Adding each facility's mean of the risk factor, the correlated random-effects model, brings the slope back to 0.500.`;

  return (
    <div className="cm">
      <div className="cm-controls">
        <div className="slider"><label htmlFor="cm-rho">Effects follow case mix</label><input id="cm-rho" type="range" min="-0.8" max="0.8" step="0.05" value={rho} aria-valuetext={`correlation ${fixed(rho, 2)}`} onChange={(ev) => setRho(+ev.target.value)} /><output>{fixed(rho, 2)}</output></div>
        <div className="slider"><label htmlFor="cm-n">Patients per facility</label><input id="cm-n" type="range" min="0" max="1000" step="1" value={v} aria-valuetext={`${size} patients per facility`} onChange={(ev) => setV(+ev.target.value)} /><output>{size}</output></div>
      </div>
      <div className="cm-legend"><span><i className="sw fixed" />Fixed effects, and correlated random effects</span><span><i className="sw random" />Random effects</span><span><i className="sw pooled" />Pooled, facilities ignored</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`At ${size} patients per facility: pooled ${fixed(at.pooled, 3)}, random effects ${fixed(at.random, 3)}, fixed effects 0.500`}>
          {[0.2, 0.4, 0.6, 0.8].map((s) => <g key={s}><line x1={M.l} x2={W - M.r} y1={Y(s)} y2={Y(s)} className="grid" /><text x={M.l - 7} y={Y(s) + 4} textAnchor="end">{fixed(s, 1)}</text></g>)}
          <line x1={M.l} x2={W - M.r} y1={Y(BETA)} y2={Y(BETA)} className="cm-fixed" />
          <path d={line('pooled')} className="cm-pooled" />
          <path d={line('random')} className="cm-random" />
          <line x1={X(n)} x2={X(n)} y1={M.t} y2={H - M.b} className="cm-cursor" />
          <circle cx={X(n)} cy={Y(at.pooled)} r={4} className="cm-dot pooled" />
          <circle cx={X(n)} cy={Y(at.random)} r={4.5} className="cm-dot random" />
          <circle cx={X(n)} cy={Y(BETA)} r={4.5} className="cm-dot fixed" />
          {ticks.map((t) => <text key={t} x={X(t)} y={H - M.b + 18} textAnchor="middle">{t}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{narrow ? 'Patients per facility, log scale' : 'Patients per facility, log scale; the vertical axis is the estimated slope'}</text>
        </svg>
      </div>
      <div className="cm-readouts">
        <div className="readout"><span className="v">{fixed(at.pooled, 3)}</span><span className="k">Pooled</span></div>
        <div className="readout"><span className="v">{fixed(at.random, 3)}</span><span className="k">Random effects</span></div>
        <div className="readout"><span className="v">{fixed(BETA, 3)}</span><span className="k">Fixed effects</span></div>
      </div>
      <p className="fig-say cm-say" aria-live="polite">{say}</p>
    </div>
  );
}
