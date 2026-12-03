'use client';
import { useMemo, useState } from 'react';
import { gauss, rng } from '@/lib/draw';
import { fixed, sigmoid } from '@/lib/figures';
import { upperQuantile } from '@/lib/normal';
import { useWidth } from '@/lib/useWidth';
import { Seg } from './Seg';

type View = 'score' | 'wald' | 'lr';
const MEAN_RISK = 0.2, CRITICAL = 1.959964;
const NORMALS = (() => { const r = rng(4242); return Array.from({ length: 60 }, () => gauss(r)); })();
const softplus = (x: number) => (x > 30 ? x : Math.log1p(Math.exp(x)));

/** Linear predictors of n patients at the reference, spread on the log-odds scale, averaging a 20% risk. */
function predictors(n: number): number[] {
  const z = NORMALS.slice(0, n).map((v) => 0.9 * v);
  let lo = -10, hi = 10;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (z.reduce((s, v) => s + sigmoid(mid + v), 0) / n < MEAN_RISK) lo = mid; else hi = mid;
  }
  return z.map((v) => (lo + hi) / 2 + v);
}
/** The provider's log-likelihood in its effect g, relative to the reference g = 0, with β held fixed. */
const relative = (eta: number[], o: number, g: number) => eta.reduce((s, e) => s - (softplus(g + e) - softplus(e)), o * g);
function moments(eta: number[], g: number) {
  let E = 0, V = 0;
  for (const e of eta) { const p = sigmoid(g + e); E += p; V += p * (1 - p); }
  return { E, V };
}
/** The maximum-likelihood effect, which exists only when the provider has some events and some non-events. */
function estimate(eta: number[], o: number): number | null {
  if (o <= 0 || o >= eta.length) return null;
  let lo = -40, hi = 40;
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (moments(eta, mid).E < o) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** The exact test's z, from the two-sided mid-p tails of the Poisson-binomial count. */
function exactZ(eta: number[], o: number) {
  const f = new Array<number>(eta.length + 1).fill(0); f[0] = 1;
  eta.forEach((e, j) => { const q = sigmoid(e); for (let k = j + 1; k >= 1; k--) f[k] = f[k] * (1 - q) + f[k - 1] * q; f[0] *= 1 - q; });
  const above = f.slice(o + 1).reduce((s, v) => s + v, 0), below = f.slice(0, o).reduce((s, v) => s + v, 0);
  const upper = above + 0.5 * f[o], lower = below + 0.5 * f[o];
  return upper <= lower ? upperQuantile(Math.max(upper, 1e-300)) : -upperQuantile(Math.max(lower, 1e-300));
}
const verdict = (z: number | null) => (z === null ? 'undefined' : z > CRITICAL ? 'above' : z < -CRITICAL ? 'below' : 'not different');

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** One provider tested three ways at the 95% level: from the slope at the reference, from the estimate, and from the drop between them. */
export function ProviderTestTrinity() {
  const [n, setN] = useState(10);
  const [obs, setObs] = useState(5);
  const [view, setView] = useState<View>('score');
  const [box, W] = useWidth<HTMLDivElement>(640);
  const o = Math.min(obs, n);
  const eta = useMemo(() => predictors(n), [n]);
  const { E, V } = moments(eta, 0);
  const U = o - E, zScore = U / Math.sqrt(V);
  const gHat = estimate(eta, o);
  const Ihat = gHat === null ? 0 : moments(eta, gHat).V;
  const zWald = gHat === null ? null : gHat * Math.sqrt(Ihat);
  const top = gHat !== null ? relative(eta, o, gHat) : o === 0 ? eta.reduce((s, e) => s + softplus(e), 0) : eta.reduce((s, e) => s + softplus(-e), 0);
  const zLR = Math.sign(o - E) * Math.sqrt(2 * Math.max(0, top));
  const zExact = useMemo(() => exactZ(eta, o), [eta, o]);

  const lo = -4, hi = 4, H = W < 520 ? 250 : 290, M = { l: 46, r: 14, t: 18, b: 40 };
  const grid = Array.from({ length: 161 }, (_, i) => lo + (i * (hi - lo)) / 160);
  const curveValues = grid.map((g) => relative(eta, o, g));
  const yTop = Math.max(top, 0.6) * 1.25 + 0.3, yBottom = Math.min(-0.6, Math.max(Math.min(...curveValues), -3 * yTop));
  const X = (g: number) => r2(M.l + ((g - lo) / (hi - lo)) * (W - M.l - M.r));
  const Y = (v: number) => r2(M.t + ((yTop - v) / (yTop - yBottom)) * (H - M.t - M.b));
  const line = (f: (g: number) => number) => grid.map((g, i) => `${i ? 'L' : 'M'}${X(g).toFixed(1)} ${Y(f(g)).toFixed(1)}`).join('');
  const peakAt = gHat === null ? (o === 0 ? lo : hi) : Math.max(lo, Math.min(hi, gHat));

  const scorePeak = U / V;
  return (
    <div className="trinity">
      <div className="toolbar">
        <Seg id="tr-view" label="Show" value={view} onChange={setView} options={[{ value: 'score', label: 'Score' }, { value: 'wald', label: 'Wald' }, { value: 'lr', label: 'Likelihood ratio' }]} />
        <div className="slider" style={{ flex: 1, minWidth: 180, maxWidth: 260 }}><label htmlFor="tr-n">Patients</label><input id="tr-n" type="range" min="3" max="60" step="1" value={n} onChange={(e) => { const v = +e.target.value; setN(v); setObs(Math.min(o, v)); }} /><output>{n}</output></div>
        <div className="slider" style={{ flex: 1, minWidth: 180, maxWidth: 260 }}><label htmlFor="tr-o">Events</label><input id="tr-o" type="range" min="0" max={n} step="1" value={o} onChange={(e) => setObs(+e.target.value)} /><output>{o}</output></div>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label={`Relative log-likelihood of the provider's effect, with the ${view} test drawn`}>
          <defs><clipPath id="tr-clip"><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath></defs>
          {[-4, -2, 0, 2, 4].map((g) => <text key={g} x={X(g)} y={H - M.b + 18} textAnchor="middle">{fixed(g, 0)}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Provider effect, relative to the reference</text>
          <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="grid" />
          <line x1={X(0)} x2={X(0)} y1={M.t} y2={H - M.b} className="ref" />
          <text x={X(0) + 6} y={M.t + 12} className="tr-note">Reference</text>
          <g clipPath="url(#tr-clip)">
            <path d={line((g) => relative(eta, o, g))} className="tr-curve" />
            {view === 'score' && <>
              <path d={line((g) => U * g - 0.5 * V * g * g)} className="tr-approx" />
              <line x1={X(-0.9)} y1={Y(-0.9 * U)} x2={X(0.9)} y2={Y(0.9 * U)} className="tr-tangent" />
              {Math.abs(scorePeak) <= 4 && <line x1={X(scorePeak)} x2={X(scorePeak)} y1={Y(0)} y2={Y((U * U) / (2 * V))} className="tr-measure" />}
            </>}
            {view === 'wald' && gHat !== null && <>
              <path d={line((g) => top - 0.5 * Ihat * (g - gHat) ** 2)} className="tr-approx" />
              <line x1={X(0)} x2={X(0)} y1={Y(top)} y2={Y(top - 0.5 * Ihat * gHat * gHat)} className="tr-measure" />
              <line x1={X(0)} x2={X(gHat)} y1={Y(top)} y2={Y(top)} className="tr-guide" />
            </>}
            {view === 'lr' && <line x1={X(peakAt)} x2={X(peakAt)} y1={Y(0)} y2={Y(top)} className="tr-measure" />}
          </g>
          <circle cx={X(0)} cy={Y(0)} r={5} className="tr-ref" />
          {gHat !== null && Math.abs(gHat) <= 4 && <circle cx={X(gHat)} cy={Y(top)} r={5} className="tr-hat" />}
          {gHat === null && <text x={o === 0 ? M.l + 6 : W - M.r - 6} y={M.t + 28} textAnchor={o === 0 ? 'start' : 'end'} className="tr-note">{o === 0 ? '\u2190 still rising: no finite estimate' : 'still rising: no finite estimate \u2192'}</text>}
        </svg>
      </div>
      <div className="tr-readouts">
        {([['Score', zScore], ['Wald', zWald], ['Likelihood ratio', zLR], ['Exact', zExact]] as const).map(([k, z]) => (
          <div key={k} className={`readout ${verdict(z) === 'above' ? 'above' : verdict(z) === 'below' ? 'below' : ''}`}>
            <span className="v">{z === null ? '\u2014' : `${z > 0 ? '+' : ''}${z.toFixed(2)}`}</span>
            <span className="k">{k}{z === null ? ', undefined' : ''}</span>
          </div>
        ))}
      </div>
      <p className="fig-say tr-say" aria-live="polite">
        {view === 'score' && `The score test asks how steeply the likelihood climbs at the reference, ${fixed(U, 2)} events per unit of effect, measured against its curvature there: z = (${o} \u2212 ${E.toFixed(2)}) \u00f7 \u221a${V.toFixed(2)}. It needs no estimate at all.`}
        {view === 'wald' && (gHat === null
          ? `With ${o === 0 ? 'no events' : 'every patient having the event'}, the likelihood keeps rising and there is no estimate to stand on: the Wald test is undefined, and pprof's bound would only make one up.`
          : `The Wald test stands at the estimate, ${fixed(gHat, 2)}, and measures the distance back to the reference with the curvature there: the dashed parabola's drop at the reference is z\u00b2/2.`)}
        {view === 'lr' && `The likelihood-ratio test measures the full drop from the best fit${gHat === null ? ', approached at the edge,' : ''} back to the reference: ${fixed(top, 2)}, which is z\u00b2/2.`}
      </p>
    </div>
  );
}
