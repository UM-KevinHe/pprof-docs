'use client';
import { useEffect, useRef, useState } from 'react';
import { reducedMotion, rng } from '@/lib/draw';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

type Patient = { old: boolean; exit: number; died: boolean };
type Iterate = { k: number; beta: number; ll: number; halved: boolean };

/**
 * Sixteen simulated patients followed for up to three years: eight aged 75 or over, whose hazard is 2.5 times
 * that of the eight younger ones. Each dies at an exponential time unless they leave alive first or the
 * period ends. Times are in months.
 */
const PATIENTS: Patient[] = (() => {
  const r = rng(262);
  return Array.from({ length: 16 }, (_, j) => {
    const old = j < 8, t = -Math.log(1 - r()) / (0.25 * (old ? 2.5 : 1)), c = -Math.log(1 - r()) / 0.15;
    return { old, exit: 12 * Math.min(t, c, 3), died: t <= Math.min(c, 3) };
  });
})();
/** Each death, in time order, with everyone still followed at that moment: its risk set. */
const DEATHS = PATIENTS.filter((p) => p.died).sort((a, b) => a.exit - b.exit).map((d) => {
  const atRisk = PATIENTS.filter((p) => p.exit >= d.exit);
  return { d, old: atRisk.filter((p) => p.old).length, young: atRisk.filter((p) => !p.old).length };
});
/** The death's share of its risk set: its relative risk over the sum of everyone's at risk. */
const share = (e: (typeof DEATHS)[number], hr: number) => (e.d.old ? hr : 1) / (e.old * hr + e.young);
const loglik = (beta: number) => DEATHS.reduce((s, e) => s + Math.log(share(e, Math.exp(beta))), 0);
/** One Newton step on β = log HR from the score and information of the partial likelihood, halved while it lowers ℓ. */
function newtonStep(beta: number) {
  let u = 0, info = 0;
  for (const e of DEATHS) { const hr = Math.exp(beta), p = (e.old * hr) / (e.old * hr + e.young); u += (e.d.old ? 1 : 0) - p; info += p * (1 - p); }
  const step = u / info, l0 = loglik(beta);
  let t = 1;
  while (loglik(beta + t * step) < l0 - 1e-12 && t > 1e-3) t /= 2;
  return { beta: beta + t * step, size: Math.abs(t * step), halved: t < 1 };
}
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const B_MIN = Math.log(0.25), B_MAX = Math.log(8);
const toBeta = (v: number) => B_MIN + ((B_MAX - B_MIN) * v) / 1000;
const toSlider = (b: number) => Math.round((1000 * (b - B_MIN)) / (B_MAX - B_MIN));
const CURVE = Array.from({ length: 121 }, (_, k) => { const b = B_MIN + ((B_MAX - B_MIN) * k) / 120; return [b, loglik(b)] as [number, number]; });
const L_LO = Math.floor(Math.min(...CURVE.map((c) => c[1]))), L_HI = Math.ceil(Math.max(...CURVE.map((c) => c[1])) + 0.3);

/** The partial likelihood lab: move the hazard ratio, watch each death's share of its risk set, and let Newton's method fit. */
export function HazardRatioLab() {
  const [beta, setBeta] = useState(0);
  const [iterates, setIterates] = useState<Iterate[]>([]);
  const [best, setBest] = useState<{ beta: number; ll: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [box, W] = useWidth<HTMLDivElement>(620);
  const hr = Math.exp(beta), ll = loglik(beta);

  const fit = () => {
    if (busy) return;
    setBusy(true);
    let b = beta, k = 0;
    const log: Iterate[] = [{ k: 0, beta: b, ll: loglik(b), halved: false }];
    setIterates([...log]);
    const next = () => {
      const s = newtonStep(b);
      b = s.beta; k++;
      log.push({ k, beta: b, ll: loglik(b), halved: s.halved });
      setBeta(b); setIterates([...log]);
      if (s.size > 1e-6 && k < 12) timer.current = setTimeout(next, reducedMotion() ? 0 : 560);
      else { setBest({ beta: b, ll: loglik(b) }); setBusy(false); }
    };
    timer.current = setTimeout(next, reducedMotion() ? 0 : 280);
  };
  const reset = () => { if (busy) return; setIterates([]); setBeta(0); };

  // the ledger of deaths
  const narrow = W < 520, labW = narrow ? 70 : 92, valW = narrow ? 44 : 54, rowH = narrow ? 30 : 28, top = 22;
  const barX = labW, barW = W - labW - valW;
  const H = top + DEATHS.length * rowH + 6;
  // the curve
  const H2 = 132, N2 = { l: 34, r: 12, t: 12, b: 34 };
  const X2 = (b: number) => r2(N2.l + ((b - B_MIN) / (B_MAX - B_MIN)) * (W - N2.l - N2.r));
  const Y2 = (l: number) => r2(N2.t + ((L_HI - l) / (L_HI - L_LO)) * (H2 - N2.t - N2.b));
  const yTicks = Array.from({ length: L_HI - L_LO + 1 }, (_, k) => L_LO + k).filter((v) => v % 2 === 0);

  return (
    <div className="lab hrl">
      <div ref={box}>
        <div className="hrl-legend" aria-hidden="true">
          <span><i className="old" />Aged 75 or over</span><span><i className="young" />Younger</span><span><i className="died" />The patient who died</span>
        </div>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Each of ${DEATHS.length} deaths against its risk set at hazard ratio ${fixed(hr, 2)}; log partial likelihood ${fixed(ll, 2)}`}>
          {[0, 0.25, 0.5, 0.75, 1].map((s) => <g key={s}>
            <line x1={r2(barX + s * barW)} x2={r2(barX + s * barW)} y1={top - 4} y2={H - 4} className="grid" />
            <text x={r2(barX + s * barW)} y={top - 9} textAnchor="middle">{s === 0 ? '0' : fixed(s, 2).replace(/0$/, '')}</text>
          </g>)}
          <text x={W} y={top - 9} textAnchor="end" className="hrl-head">Share</text>
          {!narrow && <text x={labW - 10} y={top - 9} textAnchor="end" className="hrl-head">At risk</text>}
          {DEATHS.map((e, k) => {
            const y = top + k * rowH, h = rowH - 9, total = e.old * hr + e.young;
            const others: boolean[] = [...Array(e.old - (e.d.old ? 1 : 0)).fill(true), ...Array(e.young - (e.d.old ? 0 : 1)).fill(false)];
            let x = barX + ((e.d.old ? hr : 1) / total) * barW;
            return (
              <g key={k}>
                <text x={0} y={y + h / 2 + 4} className="hrl-month">Month {Math.round(e.d.exit)}</text>
                {!narrow && <text x={labW - 10} y={y + h / 2 + 4} textAnchor="end" className="hrl-n">{e.old + e.young}</text>}
                {others.map((o, i) => {
                  const w = ((o ? hr : 1) / total) * barW, seg = <rect key={i} x={r2(x)} y={y} width={r2(Math.max(0, w))} height={h} className={`hrl-seg ${o ? 'old' : 'young'}`} />;
                  x += w;
                  return seg;
                })}
                <rect x={barX} y={y} width={r2(share(e, hr) * barW)} height={h} className={`hrl-seg died ${e.d.old ? 'old' : 'young'}`} />
                <text x={W} y={y + h / 2 + 4} textAnchor="end" className="hrl-val">{fixed(share(e, hr), 3)}</text>
              </g>
            );
          })}
        </svg>
        <svg className="chart" viewBox={`0 0 ${W} ${H2}`} style={{ height: H2 }} role="img"
          aria-label={`Log partial likelihood against the hazard ratio; ${fixed(ll, 2)} at ${fixed(hr, 2)}`}>
          {yTicks.map((v) => <g key={v}><line x1={N2.l} x2={W - N2.r} y1={Y2(v)} y2={Y2(v)} className="grid" /><text x={N2.l - 6} y={Y2(v) + 4} textAnchor="end">{fixed(v, 0)}</text></g>)}
          <line x1={X2(0)} x2={X2(0)} y1={N2.t} y2={H2 - N2.b} className="ref" />
          <path d={path(CURVE.map(([b, l]) => [X2(b), Y2(l)] as [number, number]))} className="hrl-curve" />
          {best && <line x1={X2(best.beta)} x2={X2(best.beta)} y1={H2 - N2.b} y2={H2 - N2.b + 6} className="hrl-best" />}
          <line x1={X2(beta)} x2={X2(beta)} y1={N2.t} y2={H2 - N2.b} className="hrl-cursor" />
          <circle cx={X2(beta)} cy={Y2(ll)} r={4.5} className="hrl-knob" />
          {[0.25, 0.5, 1, 2, 4, 8].map((t) => <text key={t} x={X2(Math.log(t))} y={H2 - N2.b + 18} textAnchor="middle">{t}</text>)}
          <text x={N2.l + (W - N2.l - N2.r) / 2} y={H2 - 3} textAnchor="middle" className="axis-title">{narrow ? 'Hazard ratio, log scale' : 'Hazard ratio, log scale; the curve is the log partial likelihood'}</text>
        </svg>
      </div>
      <div className="controls">
        <div className="slider"><label htmlFor="hrl-hr">Hazard ratio</label>
          <input id="hrl-hr" type="range" min="0" max="1000" step="1" value={toSlider(beta)} disabled={busy} aria-valuetext={`hazard ratio ${fixed(hr, 2)}`}
            onChange={(e) => setBeta(toBeta(+e.target.value))} /><output htmlFor="hrl-hr">{fixed(hr, 2)}</output></div>
        <div className="ll">Log partial likelihood &#8467;<span className="v">{fixed(ll, 2)}</span>
          <span className="best">{best === null ? 'Larger is better. The best possible appears after you press Fit.' : `Maximum: ${fixed(best.ll, 2)} at a hazard ratio of ${fixed(Math.exp(best.beta), 2)}${Math.abs(ll - best.ll) < 0.005 ? ', and you are on it' : ''}`}</span>
        </div>
        <div className="row">
          <button className="btn primary" type="button" style={{ height: 36, fontSize: 14 }} onClick={fit} disabled={busy}>Fit with Newton&rsquo;s method</button>
          <button className="btn secondary" type="button" style={{ height: 36, fontSize: 14 }} onClick={reset}>Reset</button>
        </div>
        <table className="iterlog" aria-label="Newton iterations">
          <thead><tr><th scope="col">Step</th><th scope="col">Hazard ratio</th><th scope="col">&#8467;</th></tr></thead>
          <tbody>
            {iterates.map((it, i) => (
              <tr key={it.k} className={i === iterates.length - 1 && i > 0 ? 'new' : undefined}>
                <td>{it.k}</td><td>{fixed(Math.exp(it.beta), 3)}</td>
                <td>{fixed(it.ll, 3)}{it.halved && <span className="visually-hidden"> step halved</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
