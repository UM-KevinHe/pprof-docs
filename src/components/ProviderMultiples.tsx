import { rng } from '@/lib/draw';
import { fixed, sigmoid } from '@/lib/figures';

const EFFECTS = [-0.9, -0.35, 0.25, 0.85];
const MEDIAN = -0.05, BETA = 1.3;
/** Twelve simulated patients per facility, drawn once. */
const PATIENTS = (() => {
  const r = rng(31);
  return EFFECTS.map((g) => Array.from({ length: 12 }, () => { const x = -2.6 + 5.2 * r(), p = sigmoid(g + BETA * x); return { x, y: r() < p ? 1 : 0 }; }));
})();
const X = (x: number) => 8 + ((x + 3) / 6) * 144;
const Y = (p: number) => 8 + (1 - p) * 88;
const curve = (g: number) => Array.from({ length: 61 }, (_, q) => { const x = -3 + q / 10; return `${q ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(sigmoid(g + BETA * x)).toFixed(1)}`; }).join('');

/** Four facilities that share one slope and differ only in their intercepts. */
export function ProviderMultiples() {
  return (
    <div className="multiples">
      {EFFECTS.map((g, i) => (
        <figure key={g}>
          <svg viewBox="0 0 160 110" role="img" aria-label={`Facility ${i + 1} curve`}>
            <line x1={8} x2={152} y1={96.5} y2={96.5} style={{ stroke: 'var(--plate-line)' }} />
            {PATIENTS[i].map((d, k) => <circle key={k} cx={X(d.x).toFixed(1)} cy={d.y ? 10 : 94} r={2.8} style={{ fill: 'var(--ink)', opacity: 0.45 }} />)}
            <path d={curve(MEDIAN)} fill="none" style={{ stroke: 'var(--steel)', strokeWidth: 1.6, strokeDasharray: '4 3' }} />
            <path d={curve(g)} fill="none" style={{ stroke: 'var(--petrol)', strokeWidth: 2.6 }} />
          </svg>
          <figcaption>Facility {i + 1}, &gamma;<sub>{i + 1}</sub> = {fixed(g, 2)}</figcaption>
        </figure>
      ))}
    </div>
  );
}
