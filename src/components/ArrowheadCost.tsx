'use client';
import { useState } from 'react';
import { sci } from '@/lib/draw';
import { bytes, grouped } from '@/lib/figures';

const P = 8, BASE = 200000;
const toM = (v: number) => Math.round(5 * Math.pow(BASE, v / 1000));
const fromM = (m: number) => Math.round((1000 * Math.log(m / 5)) / Math.log(BASE));
const bar = (b: number) => `${Math.max(2, Math.min(100, ((Math.log10(b) - 2) / 11) * 100))}%`;

/** The information matrix of the provider model, and what SerBIN keeps instead, as the number of providers grows. */
export function ArrowheadCost({ m: initial = 7000, id = 'm' }: { m?: number; id?: string }) {
  const [v, setV] = useState(fromM(initial));
  const [moved, setMoved] = useState(false);
  const m = moved ? toM(v) : initial, n = 150 * m;
  const dense = (m + P) * (m + P) * 8, kept = (m * (1 + P) + P * P) * 8;
  const form = n * (P + 1) * (P + 1), denseWork = form + Math.pow(m + P, 3) / 3, serbinWork = form + (P * P * P) / 3 + m * P;
  const ratio = denseWork / serbinWork;

  const pad = 10, A = 280, bw = Math.max(18, (A * P) / (m + P)), inner = A - bw, gap = 2;
  const cell = inner / m, tight = cell > 6 ? 1 : 0;
  return (
    <div className="arrowhead">
      <svg className="matrix" viewBox="0 0 300 300" role="img" aria-label="Structure of the information matrix">
        <rect x={pad} y={pad} width={A} height={A} rx={4} style={{ fill: 'var(--paper)', stroke: 'var(--plate-line)' }} />
        {m <= 48
          ? Array.from({ length: m }, (_, i) => (
            <rect key={i} x={pad + i * cell + tight} y={pad + i * cell + tight} width={Math.max(1.2, cell - 2 * tight)} height={Math.max(1.2, cell - 2 * tight)} rx={cell > 8 ? 1.5 : 0} className="H" />
          ))
          : <line x1={pad + 1.5} y1={pad + 1.5} x2={pad + inner - 1.5} y2={pad + inner - 1.5} style={{ stroke: 'var(--petrol)', strokeWidth: m < 400 ? 4 : 3, strokeLinecap: 'round' }} />}
        <rect x={pad + inner + gap} y={pad} width={bw - gap} height={inner - gap} rx={2} className="B" />
        <rect x={pad} y={pad + inner + gap} width={inner - gap} height={bw - gap} rx={2} className="B" />
        <rect x={pad + inner + gap} y={pad + inner + gap} width={bw - gap} height={bw - gap} rx={2} className="C" />
        <text x={pad + inner * 0.62} y={pad + inner * 0.42} textAnchor="middle">H</text>
        <text x={pad + inner * 0.8} y={pad + inner * 0.2} textAnchor="middle" style={{ fill: 'var(--steel)', fontStyle: 'normal' }}>0</text>
        <text x={pad + inner * 0.2} y={pad + inner * 0.8} textAnchor="middle" style={{ fill: 'var(--steel)', fontStyle: 'normal' }}>0</text>
        <text x={pad + inner + bw / 2 + 1} y={pad + inner / 2 + 5} textAnchor="middle" className="lbl-on-dark">B</text>
        <text x={pad + inner / 2} y={pad + inner + bw / 2 + 6} textAnchor="middle" className="lbl-on-dark">B&#x1D40;</text>
        <text x={pad + inner + bw / 2 + 1} y={pad + inner + bw / 2 + 6} textAnchor="middle" className="lbl-on-dark">C</text>
      </svg>
      <div className="cost">
        <div className="slider">
          <label htmlFor={id}><i>m</i></label>
          <input id={id} type="range" min="0" max="1000" step="1" value={v} aria-valuetext={`${grouped(m)} providers`} onChange={(e) => { setMoved(true); setV(+e.target.value); }} />
          <output>{grouped(m)}</output>
        </div>
        <p className="small" style={{ margin: '-6px 0 0' }}>Providers, with <i>p</i> = 8 risk factors and 150 records per provider.</p>
        <div className="cost-row"><span className="k">Dense information matrix</span><span className="v">{bytes(dense)}</span><span className="bar"><i style={{ width: bar(dense) }} /></span></div>
        <div className="cost-row serbin"><span className="k">What SerBIN keeps</span><span className="v">{bytes(kept)}</span><span className="bar"><i style={{ width: bar(kept) }} /></span></div>
        <p className="fig-say cost-ratio">
          {ratio < 1.5
            ? 'With so few providers the two cost about the same. Drag m to the right: the dense cost grows with the cube of m, SerBIN\u2019s only linearly.'
            : `One dense Newton step needs about ${sci(denseWork)} multiplications; SerBIN needs ${sci(serbinWork)}, ${ratio > 1e5 ? sci(ratio) : grouped(ratio)} times fewer, for the same exact step.`}
        </p>
      </div>
    </div>
  );
}
