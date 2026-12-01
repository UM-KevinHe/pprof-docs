'use client';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion, rng } from '@/lib/draw';
import { fixed, sigmoid } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';
import { Seg } from './Seg';

type Scale = 'p' | 'logit';
type Iterate = { k: number; b0: number; b1: number; ll: number; halved: boolean };

/** Forty simulated patients: a risk score and whether they were readmitted. */
const DATA = (() => {
  const r = rng(7);
  return Array.from({ length: 40 }, (_, i) => {
    const x = -2.7 + 5.4 * r(), p = sigmoid(-0.4 + 1.35 * x);
    return { x, y: r() < p ? 1 : 0, jitter: (i % 3) * 0.018 };
  });
})();
function loglik(b0: number, b1: number) {
  let s = 0;
  for (const d of DATA) { const p = Math.min(1 - 1e-12, Math.max(1e-12, sigmoid(b0 + b1 * d.x))); s += d.y ? Math.log(p) : Math.log(1 - p); }
  return s;
}
/** One Newton step for (β₀, β₁), halving it while it would lower the log-likelihood. */
function newtonStep(b0: number, b1: number) {
  let g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
  for (const d of DATA) { const p = sigmoid(b0 + b1 * d.x), w = p * (1 - p); g0 += d.y - p; g1 += (d.y - p) * d.x; h00 += w; h01 += w * d.x; h11 += w * d.x * d.x; }
  const det = h00 * h11 - h01 * h01, d0 = (h11 * g0 - h01 * g1) / det, d1 = (-h01 * g0 + h00 * g1) / det, l0 = loglik(b0, b1);
  let t = 1;
  while (loglik(b0 + t * d0, b1 + t * d1) < l0 - 1e-12 && t > 1e-3) t /= 2;
  return { b0: b0 + t * d0, b1: b1 + t * d1, size: Math.abs(t * d0) + Math.abs(t * d1), halved: t < 1 };
}
const equation = (b0: string, b1: string) => `<math display="block"><mi>p</mi><mo>=</mo><mfrac><mn>1</mn><mrow><mn>1</mn><mo>+</mo><msup><mi>e</mi><mrow><mo>\u2212</mo><mo>(</mo><mn class="live-term">${b0}</mn><mo>+</mo><mn class="live-term">${b1}</mn><mi>x</mi><mo>)</mo></mrow></msup></mrow></mfrac></math>`;

/** The logistic curve lab: move the coefficients, read the log-likelihood, and watch Newton's method fit. */
export function LogisticLab() {
  const [b0, setB0] = useState(0);
  const [b1, setB1] = useState(1);
  const [scale, setScale] = useState<Scale>('p');
  const [iterates, setIterates] = useState<Iterate[]>([]);
  const [best, setBest] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [box, W] = useWidth<HTMLDivElement>(640);

  const fit = () => {
    if (busy) return;
    setBusy(true);
    let c0 = b0, c1 = b1, k = 0;
    const log: Iterate[] = [{ k: 0, b0: c0, b1: c1, ll: loglik(c0, c1), halved: false }];
    setIterates([...log]);
    const next = () => {
      const s = newtonStep(c0, c1);
      c0 = s.b0; c1 = s.b1; k++;
      log.push({ k, b0: c0, b1: c1, ll: loglik(c0, c1), halved: s.halved });
      setB0(c0); setB1(c1); setIterates([...log]);
      if (s.size > 1e-7 && k < 12) timer.current = setTimeout(next, reducedMotion() ? 0 : 520);
      else { setBest(loglik(c0, c1)); setBusy(false); }
    };
    next();
  };
  const reset = () => { if (busy) return; setIterates([]); setB0(0); setB1(1); };

  const H = W < 520 ? 290 : 340, M = { l: W < 520 ? 40 : 52, r: 12, t: 16, b: 40 };
  const lo = scale === 'p' ? -0.06 : -6, hi = scale === 'p' ? 1.06 : 6;
  const X = (x: number) => M.l + ((x + 3) / 6) * (W - M.l - M.r);
  const Y = (v: number) => M.t + ((hi - v) / (hi - lo)) * (H - M.t - M.b);
  let curve = '';
  for (let k = 0; k <= 120; k++) {
    const x = -3 + k / 20, z = b0 + b1 * x, v = scale === 'p' ? sigmoid(z) : Math.max(-6.4, Math.min(6.4, z));
    curve += `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(v).toFixed(1)}`;
  }
  const ll = loglik(b0, b1);
  const ticks = scale === 'p' ? [0, 0.25, 0.5, 0.75, 1] : [-6, -4, -2, 0, 2, 4, 6];

  return (
    <div className="lab">
      <div>
        <div className="toolbar">
          <Seg id="scale-label" label="Scale" value={scale} onChange={setScale} options={[{ value: 'p', label: 'Probability' }, { value: 'logit', label: 'Log-odds' }]} />
        </div>
        <div ref={box}>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label="Patients and a logistic curve">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="grid" />
                <text x={M.l - 8} y={Y(v) + 4} textAnchor="end">{scale === 'p' ? v.toFixed(2).replace(/0$/, '') : fixed(v, 0)}</text>
              </g>
            ))}
            {[-3, -2, -1, 0, 1, 2, 3].map((v) => <text key={v} x={X(v)} y={H - 20} textAnchor="middle">{fixed(v, 0)}</text>)}
            <text x={M.l + (W - M.l - M.r) / 2} y={H - 3} textAnchor="middle" className="axis-title">Risk score x</text>
            <text className="axis-title" textAnchor="middle" dy="0.3em" transform={`translate(11 ${M.t + (H - M.t - M.b) / 2}) rotate(-90)`}>{scale === 'p' ? 'Probability of readmission' : 'Log-odds of readmission'}</text>
            {scale === 'logit' && <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="ref" />}
            {DATA.map((d, i) => scale === 'p'
              ? <circle key={i} cx={X(d.x)} cy={Y(d.y ? 1 - d.jitter : d.jitter)} r={5} style={{ fill: 'var(--ink)', opacity: 0.55 }} />
              : <line key={i} x1={X(d.x)} x2={X(d.x)} y1={d.y ? M.t : H - M.b} y2={d.y ? M.t + 10 : H - M.b - 10} style={{ stroke: 'var(--ink)', strokeWidth: 2, opacity: 0.55 }} />)}
            {scale === 'logit' && <>
              <text x={W - M.r - 4} y={M.t + 22} textAnchor="end" style={{ fontSize: 11.5 }}>readmitted</text>
              <text x={W - M.r - 4} y={H - M.b - 14} textAnchor="end" style={{ fontSize: 11.5 }}>not readmitted</text>
            </>}
            <path d={curve} fill="none" style={{ stroke: 'var(--petrol)', strokeWidth: 3, strokeLinecap: 'round' }} />
          </svg>
        </div>
      </div>
      <div className="controls">
        <div className="eqlive" dangerouslySetInnerHTML={{ __html: equation(fixed(b0, 2), fixed(b1, 2)) }} />
        <div className="slider"><label htmlFor="b0">&beta;<sub>0</sub></label><input id="b0" type="range" min="-3" max="3" step="0.01" value={Math.max(-3, Math.min(3, b0))} onChange={(e) => setB0(+e.target.value)} /><output>{fixed(b0, 2)}</output></div>
        <div className="slider"><label htmlFor="b1">&beta;<sub>1</sub></label><input id="b1" type="range" min="-1" max="4" step="0.01" value={Math.max(-1, Math.min(4, b1))} onChange={(e) => setB1(+e.target.value)} /><output>{fixed(b1, 2)}</output></div>
        <div className="ll">Log-likelihood &#8467;<span className="v">{fixed(ll, 2)}</span>
          <span className="best">{best === null ? 'Larger is better. The best possible appears after you press Fit.' : `Maximum: ${fixed(best, 2)}${Math.abs(ll - best) < 0.005 ? ', and you are on it' : ''}`}</span>
        </div>
        <div className="row">
          <button className="btn primary" type="button" style={{ height: 36, fontSize: 14 }} onClick={fit} disabled={busy}>Fit with Newton&rsquo;s method</button>
          <button className="btn secondary" type="button" style={{ height: 36, fontSize: 14 }} onClick={reset}>Reset</button>
        </div>
        <table className="iterlog" aria-label="Newton iterations">
          <thead><tr><th scope="col">Step</th><th scope="col">&beta;&#8320;</th><th scope="col">&beta;&#8321;</th><th scope="col">&#8467;</th></tr></thead>
          <tbody>
            {iterates.map((it, i) => (
              <tr key={it.k} className={i === iterates.length - 1 && i > 0 ? 'new' : undefined}>
                <td>{it.k}</td><td>{fixed(it.b0, 3)}</td><td>{fixed(it.b1, 3)}</td>
                <td>{fixed(it.ll, 3)}{it.halved && <span className="visually-hidden"> step halved</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
