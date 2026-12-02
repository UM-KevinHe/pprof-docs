'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { upperQuantile } from '@/lib/normal';
import { EXPECTED, MULTIPLIER, OBSERVED, PHI } from '@/lib/recurrent200';
import { useWidth } from '@/lib/useWidth';

const Q = upperQuantile(0.025);
const P_MIN = 1, P_MAX = 5, E_MIN = 20, E_MAX = 150, S_MIN = 0.2, S_MAX = 3, C_MAX = 60;
const ORDINARY = MULTIPLIER.map((m) => m === 1);
const N_ORDINARY = ORDINARY.filter(Boolean).length, N_DIFFERENT = ORDINARY.length - N_ORDINARY;
/** R pprof's Wald test: log(O/E) over its standard error √(φ/O); +1 above the reference, −1 below, 0 not different. */
const flag = (o: number, e: number, phi: number) => { const z = Math.log(o / e) / Math.sqrt(phi / o); return z > Q ? 1 : z < -Q ? -1 : 0; };
function tally(phi: number) {
  const t = { above: 0, below: 0, ordinary: 0, different: 0, flags: [] as number[] };
  OBSERVED.forEach((o, i) => {
    const f = flag(o, EXPECTED[i], phi);
    t.flags.push(f);
    if (f > 0) t.above++;
    if (f < 0) t.below++;
    if (f !== 0) { if (ORDINARY[i]) t.ordinary++; else t.different++; }
  });
  return t;
}
/** Ordinary and different facilities flagged at every φ from 1 to 5 in steps of 0.01. */
const GRID = Array.from({ length: 401 }, (_, k) => { const phi = P_MIN + k / 100, t = tally(phi); return { phi, ordinary: t.ordinary, different: t.different }; });
const POISSON = GRID[0];
/** Where the dashed line is labelled: at φ = 3, above it, clear of the solid line below. */
const LABEL_AT = GRID[200];
/** The smallest φ on the grid at which no more than 5% of the ordinary facilities are flagged. */
const FIVE = GRID.find((g) => g.ordinary <= 0.05 * N_ORDINARY) ?? GRID[GRID.length - 1];
/**
 * The band at E expected: the ratios r a facility can have unflagged. On its edges log r = ±k/√r with k = Q√(φ/E):
 * above, t = log r solves t·e^(t/2) = k; below, u = −log r solves u·e^(−u/2) = k, which has no solution once k > 2/e.
 */
function band(e: number, phi: number) {
  const k = (Q * Math.sqrt(phi)) / Math.sqrt(e);
  let t = k;
  for (let i = 0; i < 40; i++) t -= (t * Math.exp(t / 2) - k) / (Math.exp(t / 2) * (1 + t / 2));
  let lo = 0;
  if (k < 2 / Math.E) {
    let u = k;
    for (let i = 0; i < 60; i++) u -= (u * Math.exp(-u / 2) - k) / (Math.exp(-u / 2) * (1 - u / 2));
    lo = Math.exp(-u);
  }
  return { lo, hi: Math.exp(t) };
}
const BAND_E = Array.from({ length: 121 }, (_, k) => E_MIN * Math.pow(E_MAX / E_MIN, k / 120));
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (x: number) => `${Math.round(100 * x)}%`;
const step = (pts: [number, number][]) => pts.map(([x, y], i) => (i ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`)).join('');

/** Two hundred facilities' hospitalizations, tested with a dispersion the reader sets, and the flags it costs and saves. */
export function DispersionFunnel() {
  const [phi, setPhi] = useState(PHI);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const t = tally(phi);

  const M = { l: 40, r: 14, t: 26 }, H1 = narrow ? 260 : 300, base1 = M.t + H1, gap = 70, top2 = base1 + gap, H2 = 130, base2 = top2 + H2, H = base2 + 40;
  const X = (e: number) => r2(M.l + (Math.log(e / E_MIN) / Math.log(E_MAX / E_MIN)) * (W - M.l - M.r));
  const Y = (s: number) => r2(M.t + (Math.log(S_MAX / Math.max(S_MIN, Math.min(S_MAX, s))) / Math.log(S_MAX / S_MIN)) * H1);
  const PX = (p: number) => r2(M.l + ((p - P_MIN) / (P_MAX - P_MIN)) * (W - M.l - M.r));
  const CY = (c: number) => r2(top2 + (1 - Math.min(C_MAX, c) / C_MAX) * H2);
  const pFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return Math.round(100 * (P_MIN + Math.max(0, Math.min(1, (x - M.l) / (W - M.l - M.r))) * (P_MAX - P_MIN))) / 100;
  };
  const onLower = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), y = ((ev.clientY - b.top) * H) / b.height;
    return y > top2 - 20;
  };
  const edges = BAND_E.map((e) => ({ e, ...band(e, phi) }));
  const area = path([
    ...edges.map((b) => [X(b.e), Y(b.hi)] as [number, number]),
    ...edges.map((b) => [X(b.e), Y(b.lo > 0 ? b.lo : S_MIN)] as [number, number]).reverse(),
  ]) + 'Z';
  const tone = (f: number) => (f > 0 ? 'above' : f < 0 ? 'below' : 'none');

  return (
    <div className="od">
      <div className="od-controls">
        <div className="slider"><label htmlFor="od-phi">Dispersion φ</label>
          <input id="od-phi" type="range" min={P_MIN} max={P_MAX} step="0.01" value={phi} aria-valuetext={`dispersion ${fixed(phi, 2)}`}
            onChange={(e) => setPhi(+e.target.value)} /><output htmlFor="od-phi">{fixed(phi, 2)}</output></div>
        <button type="button" className="btn secondary od-reset" onClick={() => setPhi(PHI)} disabled={Math.abs(phi - PHI) < 1e-9}>Back to the estimate</button>
      </div>
      <div className="od-legend" aria-hidden="true">
        <span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span><span><i className="none" />Not different</span><span><i className="ring" />Truly different</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Two hundred facilities' ratios against expected hospitalizations, tested at dispersion ${fixed(phi, 2)}: ${t.ordinary} of ${N_ORDINARY} ordinary facilities and ${t.different} of ${N_DIFFERENT} truly different ones flagged`}
          onPointerDown={(ev) => { if (!onLower(ev)) return; dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setPhi(pFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setPhi(pFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }}>
          <text x={M.l} y={M.t - 12} className="od-panel">{narrow ? 'O/E against expected, log scales' : 'Ratio O/E against expected hospitalizations, log scales'}</text>
          <path d={area} className="od-band" />
          {[0.25, 0.5, 1, 2].map((s) => <g key={s}><line x1={M.l} x2={W - M.r} y1={Y(s)} y2={Y(s)} className={s === 1 ? 'ref' : 'grid'} /><text x={M.l - 6} y={Y(s) + 4} textAnchor="end">{s}</text></g>)}
          {OBSERVED.map((o, i) => <circle key={i} cx={X(EXPECTED[i])} cy={Y(o / EXPECTED[i])} r={narrow ? 2.8 : 3.2} className={`od-pt ${tone(t.flags[i])}`} />)}
          {OBSERVED.map((o, i) => !ORDINARY[i] && <circle key={i} cx={X(EXPECTED[i])} cy={Y(o / EXPECTED[i])} r={narrow ? 5 : 5.6} className="od-ring" />)}
          {[20, 30, 50, 100, 150].map((e) => <text key={e} x={X(e)} y={base1 + 18} textAnchor="middle">{e}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={base1 + 36} textAnchor="middle" className="axis-title">Expected hospitalizations</text>
          <text x={M.l} y={top2 - 12} className="od-panel">{narrow ? 'Facilities flagged' : 'Facilities flagged, of 160 ordinary and 40 truly different'}</text>
          {[0, 20, 40, 60].map((c) => <g key={c}><line x1={M.l} x2={W - M.r} y1={CY(c)} y2={CY(c)} className="grid" /><text x={M.l - 6} y={CY(c) + 4} textAnchor="end">{c}</text></g>)}
          <line x1={M.l} x2={W - M.r} y1={CY(0.05 * N_ORDINARY)} y2={CY(0.05 * N_ORDINARY)} className="od-five" />
          <path d={step(GRID.map((g) => [PX(g.phi), CY(g.ordinary)] as [number, number]))} className="od-ord" />
          <path d={step(GRID.map((g) => [PX(g.phi), CY(g.different)] as [number, number]))} className="od-diff" />
          <line x1={PX(PHI)} x2={PX(PHI)} y1={base2} y2={base2 + 6} className="od-fit" />
          {[1, 2, 3, 4, 5].map((p) => <text key={p} x={PX(p)} y={base2 + 18} textAnchor="middle">{p}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{narrow ? 'Dispersion φ' : 'Dispersion φ; the tick marks R pprof’s estimate'}</text>
          <line x1={PX(phi)} x2={PX(phi)} y1={top2} y2={base2} className="od-cursor" />
          <text x={PX(1.06)} y={CY(0.05 * N_ORDINARY) + 13} className="od-note">5% of the ordinary</text>
          <text x={PX(1.06)} y={CY(POISSON.ordinary) - 6} className="od-note">Ordinary</text>
          <text x={PX(3)} y={CY(LABEL_AT.different) - 7} className="od-note">Truly different</text>
          <circle cx={PX(phi)} cy={CY(t.ordinary)} r={4.5} className="od-knob" />
          <circle cx={PX(phi)} cy={CY(t.different)} r={4.5} className="od-knob" />
        </svg>
      </div>
      <div className="od-readouts">
        <div className="readout above"><span className="v">{t.above}</span><span className="k">Flagged above</span></div>
        <div className="readout below"><span className="v">{t.below}</span><span className="k">Flagged below</span></div>
        <div className="readout"><span className="v">{t.ordinary} of {N_ORDINARY}</span><span className="k">Ordinary, flagged</span></div>
        <div className="readout"><span className="v">{t.different} of {N_DIFFERENT}</span><span className="k">Truly different, flagged</span></div>
      </div>
      <p className="fig-say od-say" aria-live="polite">
        At φ = {fixed(phi, 2)}, the band is {fixed(Math.sqrt(phi), 2)} times as wide on the log scale as a Poisson count&rsquo;s. The test flags {t.ordinary} of
        the {N_ORDINARY} ordinary facilities ({pct(t.ordinary / N_ORDINARY)}) and {t.different} of the {N_DIFFERENT} truly different ones; at φ = 1 it
        flags {POISSON.ordinary} and {POISSON.different}. No more than 5% of the ordinary facilities are flagged from φ = {fixed(FIVE.phi, 2)}, where {FIVE.different} of
        the truly different still are.
      </p>
    </div>
  );
}
