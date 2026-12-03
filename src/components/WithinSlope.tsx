'use client';
import { useMemo, useState } from 'react';
import { Seg } from './Seg';
import { gauss, rng } from '@/lib/draw';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

type View = 'data' | 'deviations';
const PROVIDERS = 6, PER = 18, BETA = 0.5, X_MAX = 4.6, Y_MAX = 5.2;
const CENTRES = Array.from({ length: PROVIDERS }, (_, i) => i - (PROVIDERS - 1) / 2); // providers' mean z
const CENTRE_SD = Math.sqrt(CENTRES.reduce((s, c) => s + c * c, 0) / PROVIDERS);
const NOISE = (() => {
  const r = rng(4242);
  return {
    w: Array.from({ length: PROVIDERS }, () => gauss(r)),
    u: Array.from({ length: PROVIDERS * PER }, () => gauss(r)),
    e: Array.from({ length: PROVIDERS * PER }, () => gauss(r)),
  };
})();

/** Six simulated providers whose effects follow their patients' mean z with correlation rho; the true slope is 0.5. */
function simulate(rho: number) {
  const gamma = CENTRES.map((c, i) => 1.2 * (rho * (c / CENTRE_SD) + Math.sqrt(1 - rho * rho) * NOISE.w[i]));
  const pts = NOISE.u.map((u, k) => {
    const i = Math.floor(k / PER), z = CENTRES[i] + 0.7 * u;
    return { i, z, y: gamma[i] + BETA * z + 0.45 * NOISE.e[k] };
  });
  const zbar = CENTRES.map((_, i) => pts.filter((p) => p.i === i).reduce((s, p) => s + p.z, 0) / PER);
  const ybar = CENTRES.map((_, i) => pts.filter((p) => p.i === i).reduce((s, p) => s + p.y, 0) / PER);
  // the within slope: least squares on deviations from each provider's means
  let sxy = 0, sxx = 0;
  for (const p of pts) { const dz = p.z - zbar[p.i]; sxy += dz * (p.y - ybar[p.i]); sxx += dz * dz; }
  const within = sxy / sxx;
  // the pooled slope: one line through every point, providers ignored
  const mz = pts.reduce((s, p) => s + p.z, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  let pxy = 0, pxx = 0;
  for (const p of pts) { pxy += (p.z - mz) * (p.y - my); pxx += (p.z - mz) ** 2; }
  const pooled = pxy / pxx;
  return { pts, zbar, ybar, within, pooled, mz, my, gammaHat: ybar.map((y, i) => y - within * zbar[i]) };
}

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Pooled against within slopes for simulated providers, and the demeaning that isolates within-provider variation. */
export function WithinSlope() {
  const [rho, setRho] = useState(0.8);
  const [view, setView] = useState<View>('data');
  const [box, W] = useWidth<HTMLDivElement>();
  const s = useMemo(() => simulate(rho), [rho]);
  const H = W < 520 ? 290 : 330, M = { l: 30, r: 12, t: 14, b: 38 };
  const X = (v: number) => r2(M.l + ((v + X_MAX) / (2 * X_MAX)) * (W - M.l - M.r));
  const Y = (v: number) => r2(M.t + ((Y_MAX - v) / (2 * Y_MAX)) * (H - M.t - M.b));
  const dev = view === 'deviations';
  const line = (x0: number, x1: number, a: number, b: number) => ({ x1: X(x0), x2: X(x1), y1: Y(a + b * x0), y2: Y(a + b * x1) });

  const say = dev
    ? `Subtracting each provider's means moves every cloud to the origin. What is left is variation within providers alone, and one least-squares line through it gives the within slope, ${fixed(s.within, 2)}. Each provider's effect is then its mean outcome less ${fixed(s.within, 2)} times its mean z.`
    : `Ignoring providers, the slope is ${fixed(s.pooled, 2)}: it mixes the association within providers with the one between them, where providers whose patients have higher z ${rho > 0 ? 'also have higher effects' : rho < 0 ? 'have lower effects' : 'have effects unrelated to it'}. Within providers the slope is ${fixed(s.within, 2)}; the true value is 0.50.`;

  return (
    <div className="ws">
      <div className="ws-controls">
        <div className="slider"><label htmlFor="ws-rho">Effects follow case mix</label><input id="ws-rho" type="range" min="-0.9" max="0.9" step="0.1" value={rho} onChange={(ev) => setRho(+ev.target.value)} /><output htmlFor="ws-rho">{fixed(rho, 1)}</output></div>
        <div className="toolbar"><Seg id="ws-view" label="Show" value={view} onChange={setView} options={[{ value: 'data', label: 'Data' }, { value: 'deviations', label: 'Deviations' }]} /></div>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Pooled slope ${fixed(s.pooled, 2)}, within slope ${fixed(s.within, 2)}, true slope 0.5`}>
          <line x1={X(-X_MAX)} x2={X(X_MAX)} y1={Y(0)} y2={Y(0)} className="ws-axis" />
          <line x1={X(0)} x2={X(0)} y1={Y(Y_MAX)} y2={Y(-Y_MAX)} className="ws-axis" />
          {s.pts.map((p, k) => {
            const x = dev ? p.z - s.zbar[p.i] : p.z, y = dev ? p.y - s.ybar[p.i] : p.y;
            return <circle key={k} r={3} className={`ws-pt g${p.i % 3}`} style={{ transform: `translate(${X(x)}px, ${Y(y)}px)` }} />;
          })}
          {dev
            ? <line {...line(-X_MAX, X_MAX, 0, s.within)} className="ws-within" />
            : <>
                {s.gammaHat.map((g, i) => <line key={i} {...line(s.zbar[i] - 1.3, s.zbar[i] + 1.3, g, s.within)} className="ws-within" />)}
                <line {...line(-X_MAX, X_MAX, s.my - s.pooled * s.mz, s.pooled)} className="ws-pooled" />
              </>}
          {[-4, -2, 0, 2, 4].map((v) => <text key={v} x={X(v)} y={H - M.b + 18} textAnchor="middle">{fixed(v, 0)}</text>)}
          {[-4, -2, 2, 4].map((v) => <text key={v} x={M.l - 7} y={Y(v) + 4} textAnchor="end">{fixed(v, 0)}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">{dev ? 'z less the provider’s mean z' : 'Risk factor z'}</text>
        </svg>
      </div>
      <div className="ws-legend"><span><i className="sw pooled" />Pooled line</span><span><i className="sw within" />Within slope{dev ? '' : ', one line per provider'}</span></div>
      <div className="ws-readouts">
        <div className="readout"><span className="v">{fixed(s.pooled, 2)}</span><span className="k">Pooled slope</span></div>
        <div className="readout"><span className="v">{fixed(s.within, 2)}</span><span className="k">Within slope</span></div>
        <div className="readout"><span className="v">0.50</span><span className="k">True slope</span></div>
      </div>
      <p className="fig-say ws-say" aria-live="polite">{say}</p>
    </div>
  );
}
