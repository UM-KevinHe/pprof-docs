'use client';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { gammaQuantile, logGammaDensity } from '@/lib/gamma';
import { CUT, DROP, FROM, INTERVAL, R_DEFAULT, STEP, THETA_HAT } from '@/lib/frailty200';
import { useWidth } from '@/lib/useWidth';

const T_LO = FROM, T_HI = FROM + STEP * (DROP.length - 1);
/** The slider's position closest to the estimate. */
const K_HAT = Math.round((THETA_HAT - FROM) / STEP);
/** The multipliers' axis and the density's, fixed so that a wider population is visibly flatter. */
const W_MAX = 3, D_MAX = 1.4;
const W_GRID = Array.from({ length: 301 }, (_, i) => (i / 300) * W_MAX);
/** The drop in log-likelihood below the maximum, between the stored values. */
const dropAt = (t: number) => {
  const u = (t - FROM) / STEP, i = Math.min(DROP.length - 2, Math.max(0, Math.floor(u)));
  return DROP[i] + (u - i) * (DROP[i + 1] - DROP[i]);
};
const R_LIKELIHOOD = Math.exp(-dropAt(R_DEFAULT));
/** The 2.5% and 97.5% points of the multipliers: gamma with shape and rate 1/θ. */
const middle = (t: number) => [gammaQuantile(0.025, 1 / t, 1 / t), gammaQuantile(0.975, 1 / t, 1 / t)];
const density = (w: number, t: number) => (w <= 0 ? 0 : Math.exp(logGammaDensity(w, 1 / t, 1 / t)));
const [LO_HAT, HI_HAT] = middle(THETA_HAT);
const W_TICKS: [number, string][] = [[0, '0'], [0.5, '0.5'], [1, '1'], [1.5, '1.5'], [2, '2'], [2.5, '2.5'], [3, '3']];
const T_TICKS: [number, string][] = [[0.1, '0.1'], [0.15, '0.15'], [0.2, '0.2'], [0.25, '0.25'], [0.3, '0.3'], [0.35, '0.35'], [0.4, '0.4'], [0.45, '0.45']];
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
/** A relative likelihood for reading: two decimals, three below 0.1, and "below 0.001" under that. */
const share = (v: number) => (v >= 0.995 ? '1' : v >= 0.1 ? fixed(v, 2) : v >= 0.001 ? fixed(v, 3) : 'below 0.001');

/** How much facilities differ: the likelihood of the frailty variance θ, and the population of multipliers each θ implies. */
export function FrailtyVariance() {
  const [k, setK] = useState(K_HAT);
  const [atHat, setAtHat] = useState(true);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const theta = atHat ? THETA_HAT : FROM + k * STEP;
  const likelihood = atHat ? 1 : Math.exp(-DROP[k]);
  const inside = theta >= INTERVAL[0] && theta <= INTERVAL[1];
  const [lo, hi] = useMemo(() => middle(theta), [theta]);

  const narrow = W < 560;
  const M = { l: 34, r: 14, t: 28 }, H1 = narrow ? 150 : 170, base1 = M.t + H1;
  const top2 = base1 + 74, P0 = top2 + 18, H2 = narrow ? 120 : 140, base2 = P0 + H2, H = base2 + 42;
  const WX = (w: number) => r2(M.l + (w / W_MAX) * (W - M.l - M.r));
  const DY = (v: number) => r2(M.t + (1 - Math.min(v, D_MAX) / D_MAX) * H1);
  const TX = (t: number) => r2(M.l + ((t - T_LO) / (T_HI - T_LO)) * (W - M.l - M.r));
  const PY = (v: number) => r2(P0 + (1 - v) * H2);
  const curve = (t: number) => path(W_GRID.map((w) => [WX(w), DY(density(w, t))] as [number, number]));
  const inner = [lo, ...W_GRID.filter((w) => w > lo && w < hi), hi];
  const band = `${path(inner.map((w) => [WX(w), DY(density(w, theta))] as [number, number]))}L${WX(hi)} ${DY(0)}L${WX(lo)} ${DY(0)}Z`;
  const profile = path(DROP.map((d, i) => [TX(FROM + i * STEP), PY(Math.exp(-d))] as [number, number]));

  const kFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    const t = T_LO + ((x - M.l) / (W - M.l - M.r)) * (T_HI - T_LO);
    return Math.max(0, Math.min(DROP.length - 1, Math.round((t - FROM) / STEP)));
  };
  const onLower = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect();
    return ((ev.clientY - b.top) * H) / b.height > top2 - 20;
  };
  const move = (next: number) => { setAtHat(false); setK(next); };
  const wTicks = narrow ? W_TICKS.filter(([w]) => w % 1 === 0) : W_TICKS;
  const tTicks = narrow ? T_TICKS.filter((_, i) => i % 2 === 0) : T_TICKS;
  const range = `${fixed(INTERVAL[0], 3)} to ${fixed(INTERVAL[1], 3)}`;
  const verdict = atHat
    ? <>The data allow θ from {range}, the 95% profile-likelihood interval, where the likelihood is at least {fixed(Math.exp(-CUT), 2)} of its maximum.</>
    : inside
      ? <>The likelihood of θ = {fixed(theta, 3)} is {share(likelihood)} of its maximum, inside the 95% interval from {range}.</>
      : <>The likelihood of θ = {fixed(theta, 3)} is {likelihood < 0.001 ? 'below a thousandth' : share(likelihood)} of its maximum, outside the 95% interval from {range}: the data say that the facilities differ {theta < INTERVAL[0] ? 'more' : 'less'} than that.</>;

  return (
    <div className="fv">
      <div className="fv-controls">
        <div className="slider"><label htmlFor="fv-theta">Frailty variance θ</label>
          <input id="fv-theta" type="range" min={0} max={DROP.length - 1} step={1} value={atHat ? K_HAT : k}
            aria-valuetext={`frailty variance ${fixed(theta, 3)}${atHat ? ', the estimate' : ''}`} onChange={(ev) => move(+ev.target.value)} />
          <output htmlFor="fv-theta">{fixed(theta, 3)}</output></div>
        <button type="button" className="btn secondary fv-btn" onClick={() => setAtHat(true)} disabled={atHat}>Back to the estimate</button>
      </div>
      <div className="fv-legend">
        <span><i className="sw pop" />Multipliers at θ</span>
        <span><i className="sw mid" />Their middle 95%</span>
        <span><i className="sw hat" />At the estimate</span>
        <span><i className="sw iv" />95% interval for θ</span>
        <span><i className="mk" />R&rsquo;s default stop</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`At frailty variance ${fixed(theta, 3)}, the middle 95% of facilities' multipliers run from ${fixed(lo, 2)} to ${fixed(hi, 2)}; its likelihood is ${share(likelihood)} of the maximum, at ${fixed(THETA_HAT, 3)}`}
          onPointerDown={(ev) => { if (!onLower(ev)) return; dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); move(kFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) move(kFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
          <text x={M.l} y={M.t - 12} className="fv-panel">{narrow ? 'Facilities’ multipliers at θ' : 'Facilities’ multipliers at θ: gamma, with mean 1 and variance θ'}</text>
          <path d={band} className="fv-mid" />
          <line x1={M.l} x2={W - M.r} y1={DY(0)} y2={DY(0)} className="fv-axis" />
          <line x1={WX(1)} x2={WX(1)} y1={M.t} y2={DY(0)} className="fv-one" />
          {!atHat && <path d={curve(THETA_HAT)} className="fv-hat" />}
          <path d={curve(theta)} className="fv-pop" />
          {[lo, hi].map((q, i) => <g key={i}>
            <line x1={WX(q)} x2={WX(q)} y1={DY(density(q, theta))} y2={DY(0)} className="fv-edge" />
            {/* the lower edge's value sits inside the shading, where the density is high; the upper's beyond it, above the tail */}
            <text x={WX(q) + 5} y={i ? DY(density(q, theta)) - 5 : DY(0) - 6} className="fv-val">{fixed(q, 2)}</text>
          </g>)}
          {wTicks.map(([w, label]) => <text key={label} x={WX(w)} y={base1 + 18} textAnchor="middle">{label}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={base1 + 36} textAnchor="middle" className="axis-title">{narrow ? 'Multiplier of a facility’s hazards' : 'Multiplier of the hazards of a facility’s patients'}</text>

          <text x={M.l} y={top2 - 12} className="fv-panel">{narrow ? 'Likelihood of θ, relative to the estimate' : 'The likelihood of each θ, relative to the estimate’s'}</text>
          <rect x={TX(INTERVAL[0])} width={r2(TX(INTERVAL[1]) - TX(INTERVAL[0]))} y={PY(1)} height={r2(PY(0) - PY(1))} className="fv-band" />
          {[0, 0.5, 1].map((v) => <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={PY(v)} y2={PY(v)} className="grid" />
            <text x={M.l - 6} y={PY(v) + 4} textAnchor="end">{v === 0.5 ? '0.5' : v}</text>
          </g>)}
          <path d={profile} className="fv-like" />
          {!narrow && <text x={TX(INTERVAL[0]) + 6} y={PY(1) + 14} className="fv-note">95% interval</text>}
          <circle cx={TX(R_DEFAULT)} cy={PY(R_LIKELIHOOD)} r={4} className="fv-r" />
          <text x={TX(R_DEFAULT) + 8} y={PY(R_LIKELIHOOD) - 6} className="fv-note">R&rsquo;s default</text>
          <text x={TX(THETA_HAT)} y={PY(1) - 11} textAnchor="middle" className="fv-note">Estimate, {fixed(THETA_HAT, 3)}</text>
          <line x1={TX(theta)} x2={TX(theta)} y1={PY(likelihood)} y2={PY(0)} className="fv-handle" />
          <circle cx={TX(theta)} cy={PY(likelihood)} r={6} className="fv-knob" />
          {tTicks.map(([t, label]) => <text key={label} x={TX(t)} y={base2 + 18} textAnchor="middle">{label}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={base2 + 36} textAnchor="middle" className="axis-title">Frailty variance θ</text>
        </svg>
      </div>
      <div className="fv-readouts">
        <div className="readout"><span className="v">{fixed(theta, 3)}</span><span className="k">Frailty variance θ</span></div>
        <div className="readout"><span className="v">{share(likelihood)}</span><span className="k">Likelihood, relative to the estimate</span></div>
        <div className="readout"><span className="v">{fixed(lo, 2)} to {fixed(hi, 2)}</span><span className="k">Middle 95% of multipliers</span></div>
        <div className="readout"><span className="v">{fixed(hi / lo, 1)}</span><span className="k">Its top over its bottom</span></div>
      </div>
      <p className="fig-say fv-say" aria-live="polite">
        At θ = {fixed(theta, 3)}{atHat ? ', the most likely value' : ''}, the middle 95% of facilities&rsquo; multipliers run from {fixed(lo, 2)} to {fixed(hi, 2)}: for patients with the same risk factors, the hazard at a facility at the top of that range is {fixed(hi / lo, 1)} times that at the bottom{atHat ? '' : `, against ${fixed(HI_HAT / LO_HAT, 1)} at the estimate`}. {verdict}
      </p>
    </div>
  );
}
