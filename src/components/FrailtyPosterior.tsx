'use client';
import { useMemo, useState } from 'react';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
/** log Γ(x) for x > 0 (Lanczos, g = 7). */
function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  const z = x - 1;
  let a = LANCZOS[0];
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}
/** The log density of a gamma distribution with the given shape and rate. */
const logGamma = (z: number, shape: number, rate: number) => shape * Math.log(rate) - lgamma(shape) + (shape - 1) * Math.log(z) - rate * z;

/** One provider's frailty: the gamma prior, the likelihood of its events and the gamma posterior that EM's E-step uses. */
export function FrailtyPosterior() {
  const [expected, setExpected] = useState(10);
  const [events, setEvents] = useState(16);
  const [theta, setTheta] = useState(0.3);
  const [box, W] = useWidth<HTMLDivElement>();
  const a = 1 / theta, ratio = events / expected;
  const mean = (a + events) / (a + expected), weight = expected / (expected + a);
  const zMax = Math.max(3, 1.6 * Math.max(ratio, mean) + 0.6);
  const H = W < 520 ? 250 : 280, M = { l: 14, r: 14, t: 16, b: 40 };
  const X = (z: number) => M.l + (z / zMax) * (W - M.l - M.r);
  const Y = (v: number) => M.t + (1 - v / 1.08) * (H - M.t - M.b);
  const curves = useMemo(() => {
    const grid = Array.from({ length: 401 }, (_, i) => (zMax * (i + 0.5)) / 401);
    const scaled = (f: (z: number) => number) => { const v = grid.map(f), top = Math.max(...v); return grid.map((z, i) => [z, Math.exp(v[i] - top)] as [number, number]); };
    return {
      prior: scaled((z) => logGamma(z, a, a)),
      likelihood: scaled((z) => events * Math.log(z) - expected * z),
      posterior: scaled((z) => logGamma(z, a + events, a + expected)),
    };
  }, [a, events, expected, zMax]);
  const draw = (pts: [number, number][]) => path(pts.map(([z, v]) => [X(z), Y(v)] as [number, number]));
  const side = mean > 1 ? 'above' : mean < 1 ? 'below' : '';
  const ticks = Array.from({ length: Math.floor(zMax / 0.5) + 1 }, (_, i) => i * 0.5).filter((z) => z <= zMax && (W >= 520 || z % 1 === 0));

  return (
    <div className="fr2">
      <div className="fr2-controls">
        <div className="slider"><label htmlFor="fr2-e">Expected</label><input id="fr2-e" type="range" min="0.5" max="60" step="0.5" value={expected} onChange={(ev) => setExpected(+ev.target.value)} /><output htmlFor="fr2-e">{fixed(expected, 1)}</output></div>
        <div className="slider"><label htmlFor="fr2-d">Observed</label><input id="fr2-d" type="range" min="0" max="80" step="1" value={events} onChange={(ev) => setEvents(+ev.target.value)} /><output htmlFor="fr2-d">{events}</output></div>
        <div className="slider"><label htmlFor="fr2-t">θ</label><input id="fr2-t" type="range" min="0.05" max="1" step="0.05" value={theta} onChange={(ev) => setTheta(+ev.target.value)} /><output htmlFor="fr2-t">{fixed(theta, 2)}</output></div>
      </div>
      <div className="fr2-legend"><span><i className="sw post" />Posterior</span><span><i className="sw lik" />Likelihood of the events</span><span><i className="sw prior" />Prior, mean 1, variance θ</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${events} events against ${fixed(expected, 1)} expected with theta ${fixed(theta, 2)}: posterior mean frailty ${fixed(mean, 2)}`}>
          <line x1={M.l} x2={W - M.r} y1={Y(0)} y2={Y(0)} className="fr2-axis" />
          <line x1={X(1)} x2={X(1)} y1={M.t} y2={Y(0)} className="fr2-one" />
          <path d={draw(curves.prior)} className="fr2-prior" />
          {events > 0 && <path d={draw(curves.likelihood)} className="fr2-lik" />}
          <path d={draw(curves.posterior)} className="fr2-post" />
          <line x1={X(mean)} x2={X(mean)} y1={M.t + 4} y2={Y(0)} className={`fr2-mean ${side}`} />
          <circle cx={X(mean)} cy={Y(0)} r={5} className={`fr2-dot ${side}`} />
          {ticks.map((z) => <text key={z} x={X(z)} y={H - M.b + 18} textAnchor="middle">{fixed(z, z % 1 ? 1 : 0)}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Frailty w, each curve scaled to a peak of 1</text>
        </svg>
      </div>
      <div className="fr2-readouts">
        <div className="readout"><span className="v">{fixed(ratio, 2)}</span><span className="k">Observed / expected</span></div>
        <div className={`readout ${side}`}><span className="v">{fixed(mean, 2)}</span><span className="k">Posterior mean frailty</span></div>
        <div className="readout"><span className="v">{fixed(weight, 2)}</span><span className="k">Weight on O/E</span></div>
      </div>
      <p className="fig-say fr2-say" aria-live="polite">
        With {events} events against {fixed(expected, 1)} expected, the ratio is {fixed(ratio, 2)}. The posterior mean,
        (1/θ + D)/(1/θ + Λ) = {fixed(mean, 2)}, puts weight Λ/(Λ + 1/θ) = {fixed(weight, 2)} on that ratio and the rest on 1,
        the frailties&rsquo; mean{events === 0 ? '; with no events at all it still stays above 0.' : '.'}
      </p>
    </div>
  );
}
