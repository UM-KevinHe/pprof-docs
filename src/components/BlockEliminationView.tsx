'use client';
import { useState } from 'react';

export type ElimStep = { title: string; text: string; html: string; on: string[]; corner: string };

const TILES = [0, 1, 2, 3, 4, 5, 6];

/** A stepper over SerBIN's block elimination: which blocks each step uses, and its equation. */
export function BlockEliminationView({ steps }: { steps: ElimStep[] }) {
  const [k, setK] = useState(0);
  const s = steps[k];
  const on = (b: string) => (s.on.includes(b) ? 'is-on' : 'is-off');
  return (
    <div className="elim">
      <svg viewBox="0 0 260 260" role="img" aria-label={`Information matrix, step ${k + 1}: ${s.title}`}>
        <rect x="4" y="4" width="252" height="252" rx="4" className="ground" />
        {TILES.map((i) => <rect key={i} x={8 + i * 26} y={8 + i * 26} width="22" height="22" rx="2" className={`H ${on('H')}`} />)}
        <text x="140" y="70" className="zero">0</text>
        <text x="40" y="160" className="zero">0</text>
        <rect x="196" y="8" width="56" height="178" rx="3" className={`B ${on('B')}`} />
        <rect x="8" y="196" width="178" height="56" rx="3" className={`B ${on('B')}`} />
        <rect x="196" y="196" width="56" height="56" rx="3" className={`C ${on('C')}`} />
        <text x="224" y="102" className="lbl">B</text>
        <text x="97" y="230" className="lbl">B&#x1D40;</text>
        <text x="224" y="230" className="lbl">{s.corner}</text>
        <text x="104" y="96" className="hlbl">H</text>
      </svg>
      <div className="elim-text">
        <p className="elim-count">Step {k + 1} of {steps.length}</p>
        <h4>{s.title}</h4>
        <p>{s.text}</p>
        <div className="elim-eq" dangerouslySetInnerHTML={{ __html: s.html }} />
        <div className="elim-nav">
          <button className="btn secondary" type="button" onClick={() => setK(Math.max(0, k - 1))} disabled={k === 0}>Previous</button>
          <button className="btn primary" type="button" onClick={() => setK(Math.min(steps.length - 1, k + 1))} disabled={k === steps.length - 1}>Next step</button>
        </div>
      </div>
    </div>
  );
}
