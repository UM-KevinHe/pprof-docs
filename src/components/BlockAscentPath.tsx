'use client';
import { useState } from 'react';
import { fixed, grouped } from '@/lib/figures';
import { Seg } from './Seg';

const START: [number, number] = [-2.2, 2.4];
const S = 300, D = 3;
const P = (v: number) => ((v + D) / (2 * D)) * S;
const Q = (v: number) => S - ((v + D) / (2 * D)) * S;

/**
 * Block ascent against exact Newton on a two-parameter quadratic stand-in for the provider model:
 * one provider effect γ and one coefficient β, coupled at ρ by a covariate s standard deviations from zero.
 */
export function BlockAscentPath() {
  const [shift, setShift] = useState(2);
  const [centred, setCentred] = useState<'given' | 'centred'>('given');
  const rho = centred === 'centred' ? 0 : shift / Math.sqrt(shift * shift + 1);
  const sweeps = rho < 1e-12 ? 1 : Math.ceil(Math.log(1e-8) / Math.log(rho * rho));

  // q(γ, β) = γ² − 2ργβ + β²; block maximization sets γ = ρβ, then β = ργ.
  const q = (g: number, b: number) => g * g - 2 * rho * g * b + b * b;
  const path: [number, number][] = [START];
  let [g, b] = START;
  for (let k = 0; k < Math.min(sweeps, 200); k++) { g = rho * b; path.push([g, b]); b = rho * g; path.push([g, b]); }
  const r = Math.min(rho, 0.9999), q0 = q(...START);
  const ellipse = (c: number) => {
    const a = Math.sqrt(c / (1 - r)), w = Math.sqrt(c / (1 + r));
    return Array.from({ length: 121 }, (_, i) => {
      const t = (i / 120) * 2 * Math.PI, u = a * Math.cos(t), v = w * Math.sin(t);
      return `${i ? 'L' : 'M'}${P((u + v) / Math.SQRT2).toFixed(1)} ${Q((u - v) / Math.SQRT2).toFixed(1)}`;
    }).join('') + 'Z';
  };
  return (
    <div className="ban">
      <div className="toolbar">
        <Seg id="ban-centre" label="Covariates" value={centred} onChange={setCentred} options={[{ value: 'given', label: 'As given' }, { value: 'centred', label: 'Centred' }]} />
        <div className="slider" style={{ flex: 1, maxWidth: 380 }}>
          <label htmlFor="ban-shift">Shift</label>
          <input id="ban-shift" type="range" min="0" max="10" step="0.1" value={shift} onChange={(e) => setShift(+e.target.value)} disabled={centred === 'centred'} />
          <output>{fixed(shift, 1)} SD</output>
        </div>
      </div>
      <div className="ban-grid">
        <svg viewBox={`0 0 ${S} ${S}`} className="ban-plot" role="img" aria-label={`Paths to the optimum with coupling ${fixed(rho, 2)}`}>
          <defs><clipPath id="ban-clip"><rect x="0" y="0" width={S} height={S} /></clipPath><marker id="ban-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10Z" style={{ fill: 'var(--petrol)' }} /></marker></defs>
          <rect x="0" y="0" width={S} height={S} rx="4" className="ban-ground" />
          <g clipPath="url(#ban-clip)">
            {[1, 0.4, 0.12, 0.03].map((f) => <path key={f} d={ellipse(q0 * f)} className="ban-contour" />)}
            <path d={path.map(([x, y], i) => `${i ? 'L' : 'M'}${P(x).toFixed(1)} ${Q(y).toFixed(1)}`).join('')} className="ban-path" />
            <line x1={P(START[0])} y1={Q(START[1])} x2={P(0) - 6} y2={Q(0) + 6} className="ban-newton" markerEnd="url(#ban-arrow)" />
          </g>
          <circle cx={P(START[0])} cy={Q(START[1])} r={6} className="ban-start" />
          <circle cx={P(0)} cy={Q(0)} r={4} className="ban-opt" />
          <text x={8} y={S / 2 - 6} className="ban-axis">&beta;</text>
          <text x={S / 2 + 6} y={S - 8} className="ban-axis">&gamma;</text>
        </svg>
        <div className="ban-panel">
          <div className="readout"><span className="v">{fixed(rho, 3)}</span><span className="k">Coupling between the blocks</span></div>
          <div className="readout"><span className="v">{grouped(sweeps)}</span><span className="k">Block ascent sweeps to 10&#8315;&#8312;</span></div>
          <div className="readout"><span className="v">1</span><span className="k">Exact Newton step, as SerBIN takes</span></div>
          <p className="legend-line"><span className="sw ban" /> Block ascent: one block, then the other</p>
          <p className="legend-line"><span className="sw newton" /> Exact Newton: both at once</p>
        </div>
      </div>
      <p className="fig-say ban-say" aria-live="polite">
        {centred === 'centred'
          ? 'Centred, the covariate no longer shares the provider effect\u2019s role as an intercept, the blocks decouple, and one sweep reaches the optimum of this quadratic.'
          : `A covariate ${fixed(shift, 1)} standard deviations from zero couples the blocks at ${fixed(rho, 3)}: each sweep shrinks the error only by a factor of ${fixed(rho * rho, 3)}, so block ascent needs about ${grouped(sweeps)} sweeps where one exact Newton step suffices.`}
      </p>
    </div>
  );
}
