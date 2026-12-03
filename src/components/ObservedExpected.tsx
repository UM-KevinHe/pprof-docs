'use client';
import { useState } from 'react';
import { rng } from '@/lib/draw';
import { fixed, sigmoid } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const TYPICAL = -1.6, BETA = 1.2;
/** Sixteen patients of one facility, ordered by risk score, each with a fixed uniform draw for its outcome. */
const PATIENTS = (() => {
  const r = rng(17);
  return Array.from({ length: 16 }, () => ({ x: -1.8 + 3.6 * r(), u: r() })).sort((a, b) => a.x - b.x);
})();

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** One facility's patients: expected probabilities at a typical facility, observed outcomes, and their ratio. */
export function ObservedExpected() {
  const [mix, setMix] = useState(0);
  const [effect, setEffect] = useState(0.35);
  const [box, w] = useWidth<HTMLDivElement>(640);
  const h = w < 520 ? 230 : 260, m = { l: 40, r: 8, t: 8, b: 30 }, top = m.t + 26;
  const Y = (p: number) => r2(top + (1 - p) * (h - m.b - top));
  const cw = (w - m.l - m.r) / PATIENTS.length, sq = Math.min(13, cw * 0.55);
  const rows = PATIENTS.map((p, j) => {
    const x = p.x + mix, expected = sigmoid(TYPICAL + BETA * x), own = sigmoid(TYPICAL + effect + BETA * x);
    return { expected, event: p.u < own, cx: m.l + j * cw + cw / 2 };
  });
  const E = rows.reduce((s, r) => s + r.expected, 0), O = rows.filter((r) => r.event).length, ratio = O / E;
  return (
    <div className="lab">
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${w} ${h}`} style={{ height: h }} role="img" aria-label="One facility's patients: expected probabilities and observed outcomes">
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}><line x1={m.l} x2={w - m.r} y1={Y(v)} y2={Y(v)} className="grid" /><text x={m.l - 8} y={Y(v) + 4} textAnchor="end">{String(v)}</text></g>
          ))}
          {rows.map((r, j) => (
            <g key={j}>
              <rect x={r.cx - cw * 0.3} y={Y(r.expected)} width={cw * 0.6} height={Y(0) - Y(r.expected)} rx={2} style={{ fill: 'var(--steel)', opacity: 0.6 }} />
              <rect x={r.cx - sq / 2} y={m.t + 4} width={sq} height={sq} rx={2} style={r.event ? { fill: 'var(--petrol)' } : { fill: 'none', stroke: 'var(--plate-line)', strokeWidth: 1.5 }} />
            </g>
          ))}
          <text x={m.l} y={h - 8} className="axis-title">Patients, ordered by risk score</text>
        </svg>
      </div>
      <div className="controls">
        <div className="slider"><label htmlFor="sr-mix">Case mix</label><input id="sr-mix" type="range" min="-1" max="1.5" step="0.01" value={mix} onChange={(e) => setMix(+e.target.value)} /><output>{mix < -0.25 ? 'healthier' : mix > 0.25 ? 'sicker' : 'average'}</output></div>
        <div className="slider"><label htmlFor="sr-eff">Facility</label><input id="sr-eff" type="range" min="-1" max="1" step="0.01" value={effect} onChange={(e) => setEffect(+e.target.value)} /><output>&gamma; &minus; &gamma;&#771; = {fixed(effect, 2)}</output></div>
        <div className="readouts">
          <div className="readout"><span className="v">{O}</span><span className="k">Observed</span></div>
          <div className="readout"><span className="v">{E.toFixed(1)}</span><span className="k">Expected</span></div>
          <div className="readout"><span className="v">{ratio.toFixed(2)}</span><span className="k">Ratio</span></div>
        </div>
        <p className="small" style={{ margin: 0, color: 'var(--ink)', fontSize: 14.5, lineHeight: 1.5 }}>This facility had {O} readmissions where a typical facility would expect {E.toFixed(1)}: a ratio of {ratio.toFixed(2)}.</p>
      </div>
    </div>
  );
}
