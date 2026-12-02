'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

/** An illustrative baseline hazard per year of dialysis: high in the first months, then low and slowly rising. */
const hazard0 = (t: number) => 0.15 + 0.25 * Math.exp(-t / 0.25) + 0.015 * t;
/** Its integral from 0 to t, the cumulative hazard. */
const cum0 = (t: number) => 0.15 * t + 0.0625 * (1 - Math.exp(-t / 0.25)) + 0.0075 * t * t;
const T_MAX = 5, HR_MIN = 0.25, HR_MAX = 4;
const toHr = (v: number) => Math.exp(Math.log(HR_MIN) + (v / 1000) * Math.log(HR_MAX / HR_MIN));
const toSlider = (hr: number) => Math.round((1000 * Math.log(hr / HR_MIN)) / Math.log(HR_MAX / HR_MIN));
const pct = (x: number) => `${Math.round(100 * x)}%`;
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const GRID = Array.from({ length: 201 }, (_, k) => (T_MAX * k) / 200);

/** Two patients' hazards on a log scale and the share of them still alive, for a hazard ratio the reader sets. */
export function HazardCurves() {
  const [hr, setHr] = useState(2);
  const [t, setT] = useState(1);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;

  const M = { l: narrow ? 38 : 46, r: narrow ? 12 : 128, t: 22 };
  const H1 = narrow ? 190 : 200, H2 = narrow ? 170 : 180, gap = 46, base1 = M.t + H1, top2 = base1 + gap, base2 = top2 + H2, H = base2 + 44;
  const X = (x: number) => r2(M.l + (x / T_MAX) * (W - M.l - M.r));
  const LO = 0.03, HI = 2;
  const Y1 = (h: number) => r2(M.t + (Math.log(HI / Math.max(LO, Math.min(HI, h))) / Math.log(HI / LO)) * H1);
  const Y2 = (s: number) => r2(top2 + (1 - s) * H2);

  const h0 = hazard0(t), c0 = cum0(t), dead0 = 1 - Math.exp(-c0), dead1 = 1 - Math.exp(-hr * c0);
  const setTime = (x: number) => setT(Math.max(0.05, Math.min(T_MAX, Math.round(x * 20) / 20)));
  const tFrom = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return ((((e.clientX - b.left) * W) / b.width - M.l) / (W - M.l - M.r)) * T_MAX;
  };
  const onKey = (e: KeyboardEvent<SVGCircleElement>) => {
    const step = e.shiftKey ? 0.5 : 0.1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setTime(t + step); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setTime(t - step); }
    if (e.key === 'Home') { e.preventDefault(); setTime(0.05); }
    if (e.key === 'End') { e.preventDefault(); setTime(T_MAX); }
  };
  const curve1 = (k: number) => path(GRID.map((x) => [X(x), Y1(k * hazard0(x))] as [number, number]));
  const curve2 = (k: number) => path(GRID.map((x) => [X(x), Y2(Math.exp(-k * cum0(x)))] as [number, number]));
  const years = (x: number) => (x === 1 ? '1 year' : `${fixed(x, x % 1 ? 2 : 0).replace(/0$/, '')} years`);
  /** Baselines for two end labels at heights a and b, at least 13 pixels apart. */
  const spread = (a: number, b: number): [number, number] => {
    const mid = (a + b) / 2, half = Math.max(13, Math.abs(a - b)) / 2;
    return a <= b ? [mid - half + 4, mid + half + 4] : [mid + half + 4, mid - half + 4];
  };
  const [l1a, l1b] = spread(Y1(hazard0(T_MAX)), Y1(hr * hazard0(T_MAX)));
  const [l2a, l2b] = spread(Y2(Math.exp(-cum0(T_MAX))), Y2(Math.exp(-hr * cum0(T_MAX))));
  const same = Math.abs(hr - 1) < 0.005;
  const hrText = fixed(hr, 2);

  return (
    <div className="hc">
      <div className="hc-controls">
        <div className="slider"><label htmlFor="hc-hr">Hazard ratio</label>
          <input id="hc-hr" type="range" min="0" max="1000" step="1" value={toSlider(hr)} aria-valuetext={`hazard ratio ${hrText}`} onChange={(e) => setHr(toHr(+e.target.value))} /><output htmlFor="hc-hr">{hrText}</output></div>
        <button type="button" className="btn secondary hc-reset" onClick={() => setHr(2)} disabled={Math.abs(hr - 2) < 0.005}>Back to 2</button>
      </div>
      <div className="hc-legend" aria-hidden="true">
        <span><i className="sw base" />Typical patient</span>
        <span><i className="sw risk" />With the risk factor</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Hazard and survival over five years of dialysis; at ${years(t)} the hazards are ${fixed(h0, 2)} and ${fixed(hr * h0, 2)} per year`}
          onPointerDown={(e) => { const x = tFrom(e); if (x < -0.2 || x > T_MAX + 0.2) return; dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); setTime(x); }}
          onPointerMove={(e) => { if (dragging.current) setTime(tFrom(e)); }}
          onPointerUp={() => { dragging.current = false; }}>
          <text x={M.l} y={M.t - 9} className="hc-panel">Hazard, deaths per year at risk (log scale)</text>
          {[0.05, 0.1, 0.2, 0.5, 1, 2].map((h) => <g key={h}><line x1={M.l} x2={W - M.r} y1={Y1(h)} y2={Y1(h)} className="grid" /><text x={M.l - 6} y={Y1(h) + 4} textAnchor="end">{h}</text></g>)}
          <path d={curve1(1)} className="hc-base" />
          <path d={curve1(hr)} className="hc-risk" />
          <text x={M.l} y={top2 - 9} className="hc-panel">Still alive</text>
          {[0, 0.25, 0.5, 0.75, 1].map((s) => <g key={s}><line x1={M.l} x2={W - M.r} y1={Y2(s)} y2={Y2(s)} className="grid" /><text x={M.l - 6} y={Y2(s) + 4} textAnchor="end">{pct(s)}</text></g>)}
          <path d={curve2(1)} className="hc-base" />
          <path d={curve2(hr)} className="hc-risk" />
          {!narrow && <>
            <text x={W - M.r + 8} y={l1a} className="hc-end">Typical</text>
            <text x={W - M.r + 8} y={l1b} className="hc-end">Risk factor</text>
            <text x={W - M.r + 8} y={l2a} className="hc-end">Typical</text>
            <text x={W - M.r + 8} y={l2b} className="hc-end">Risk factor</text>
          </>}
          {[0, 1, 2, 3, 4, 5].map((x) => <text key={x} x={X(x)} y={base2 + 20} textAnchor="middle">{x}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Years since starting dialysis</text>
          <line x1={X(t)} x2={X(t)} y1={M.t - 2} y2={base2} className="hc-cursor" />
          <circle cx={X(t)} cy={Y1(h0)} r={3.5} className="hc-dot base" />
          <circle cx={X(t)} cy={Y1(hr * h0)} r={3.5} className="hc-dot risk" />
          <circle cx={X(t)} cy={Y2(1 - dead0)} r={3.5} className="hc-dot base" />
          <circle cx={X(t)} cy={Y2(1 - dead1)} r={3.5} className="hc-dot risk" />
          <circle cx={X(t)} cy={base1 + 15} r={9} className="hc-handle" tabIndex={0} role="slider" aria-label="Time since starting dialysis"
            aria-valuemin={0} aria-valuemax={T_MAX} aria-valuenow={t} aria-valuetext={years(t)} onKeyDown={onKey} />
        </svg>
      </div>
      <table className="hc-table">
        <caption className="visually-hidden">At {years(t)}</caption>
        <thead><tr><th scope="col">At {years(t)}</th><th scope="col">Hazard, per year</th><th scope="col">Cumulative hazard</th><th scope="col">Died by then</th></tr></thead>
        <tbody>
          <tr><th scope="row">Typical patient</th><td>{fixed(h0, 2)}</td><td>{fixed(c0, 2)}</td><td>{pct(dead0)}</td></tr>
          <tr><th scope="row">With the risk factor</th><td>{fixed(hr * h0, 2)}</td><td>{fixed(hr * c0, 2)}</td><td>{pct(dead1)}</td></tr>
          <tr className="ratio"><th scope="row">Ratio</th><td>{hrText}</td><td>{hrText}</td><td>{fixed(dead1 / dead0, 2)}</td></tr>
        </tbody>
      </table>
      <p className="fig-say hc-say" aria-live="polite">
        {same
          ? 'At a hazard ratio of 1 the risk factor makes no difference: the two hazards, and the two survival curves, are the same.'
          : `At ${years(t)} the risk factor multiplies the hazard by ${hrText}, as it does at every moment, and so the cumulative hazard too. The share who have died is multiplied by ${fixed(dead1 / dead0, 2)}: ${pct(dead1)} of patients with the risk factor, against ${pct(dead0)} of typical patients.`}
      </p>
    </div>
  );
}
