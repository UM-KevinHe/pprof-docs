'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { exactP, midpTails, midpTest, poissonPmf, poissonTails } from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';

const T_MIN = 0.1, T_MAX = 10, LEVEL_TAIL = 0.025;
/** Each test's two-sided p-value for the hypothesis that the facility's deaths are Poisson with mean θE. */
const pExact = (mu: number, o: number) => exactP(mu, o, poissonTails(mu, o));
const pMidp = (mu: number, o: number) => midpTest(mu, o).p;
/** The mean at which a tail that rises with the mean (up) or falls with it reaches 2.5%, by bisection on its log. */
function root(f: (mu: number) => number, rising: boolean) {
  let lo = Math.log(1e-8), hi = Math.log(1e4);
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2, v = f(Math.exp(mid));
    if ((v < LEVEL_TAIL) === rising) lo = mid; else hi = mid;
  }
  return Math.exp((lo + hi) / 2);
}
/** 95% limits for the ratio: the multipliers at which the count's tail is just 2.5%, so they exclude 1 exactly when the test flags. */
function limits(e: number, o: number) {
  const exactLo = o === 0 ? 0 : root((mu) => { const t = poissonTails(mu, o); return t.above + t.mass; }, true) / e;
  const exactHi = root((mu) => { const t = poissonTails(mu, o); return t.below + t.mass; }, false) / e;
  const midLo = o === 0 ? 0 : root((mu) => midpTails(poissonTails(mu, o)).upper, true) / e;
  const midHi = root((mu) => midpTails(poissonTails(mu, o)).lower, false) / e;
  return { exactLo, exactHi, midLo, midHi };
}
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const pText = (p: number) => (p >= 0.999 ? '0.999' : p < 0.001 ? '< 0.001' : fixed(p, 3));

/** The p-value of every hypothetical multiplier θ: the limits are where it crosses 5%, and θ = 1 is the test. */
export function SmrLimits() {
  const [e, setE] = useState(10);
  const [o, setO] = useState(17);
  const [theta, setTheta] = useState(1);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const lim = limits(e, o);
  const flagMid = lim.midLo > 1 || lim.midHi < 1, flagEx = lim.exactLo > 1 || lim.exactHi < 1;

  const M = { l: 38, r: 12, t: 28 }, H1 = narrow ? 170 : 190, base1 = M.t + H1, gap = 78, top2 = base1 + gap, H2 = narrow ? 110 : 120, base2 = top2 + H2, H = base2 + 40;
  const X = (t: number) => r2(M.l + (Math.log(t / T_MIN) / Math.log(T_MAX / T_MIN)) * (W - M.l - M.r));
  const Y = (p: number) => r2(M.t + (1 - p) * H1);
  const grid = Array.from({ length: 241 }, (_, k) => T_MIN * Math.pow(T_MAX / T_MIN, k / 240));
  const curveEx = path(grid.map((t) => [X(t), Y(pExact(t * e, o))] as [number, number]));
  const curveMid = path(grid.map((t) => [X(t), Y(pMidp(t * e, o))] as [number, number]));
  const tFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return T_MIN * Math.pow(T_MAX / T_MIN, (x - M.l) / (W - M.l - M.r));
  };
  const setT = (t: number) => setTheta(Math.max(T_MIN, Math.min(T_MAX, Math.round(t * 100) / 100)));
  const onKey = (ev: KeyboardEvent<SVGCircleElement>) => {
    const f = ev.shiftKey ? 1.25 : 1.05;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') { ev.preventDefault(); setT(theta * f); }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') { ev.preventDefault(); setT(theta / f); }
    if (ev.key === 'Home') { ev.preventDefault(); setT(1); }
  };

  // the distribution of deaths at the multiplier θ, with the observed count and the tail beyond it
  const mu = theta * e, kMax = Math.max(o + 3, Math.ceil(mu + 4 * Math.sqrt(mu) + 3)), pmf = poissonPmf(mu, kMax);
  const pmfTop = Math.max(...pmf) * 1.12, up = o >= mu;
  const BX = (k: number) => r2(M.l + ((k + 0.5) / (kMax + 1)) * (W - M.l - M.r));
  const BY = (p: number) => r2(top2 + (1 - p / pmfTop) * H2);
  const bw = Math.max(1, (W - M.l - M.r) / (kMax + 1) - 1.2);
  const kTicks = Array.from({ length: kMax + 1 }, (_, k) => k).filter((k) => k % (kMax > 40 ? 10 : 5) === 0);
  const pe = pExact(mu, o), pm = pMidp(mu, o);
  const band = (lo: number, hi: number, y: number, cls: string, label: string) => (
    <g>
      <line x1={X(Math.max(T_MIN, lo))} x2={X(Math.min(T_MAX, hi))} y1={y} y2={y} className={cls} />
      {X(Math.min(T_MAX, hi)) + 50 < W && <text x={X(Math.min(T_MAX, hi)) + 8} y={y + 4} className="sl-note">{label}</text>}
    </g>
  );

  return (
    <div className="sl">
      <div className="sl-controls">
        <div className="slider"><label htmlFor="sl-e">Expected deaths</label>
          <input id="sl-e" type="range" min="2" max="40" step="0.5" value={e} onChange={(ev) => setE(+ev.target.value)} /><output htmlFor="sl-e">{fixed(e, 1)}</output></div>
        <div className="slider"><label htmlFor="sl-o">Deaths</label>
          <input id="sl-o" type="range" min="0" max="60" step="1" value={o} onChange={(ev) => setO(+ev.target.value)} /><output htmlFor="sl-o">{o}</output></div>
      </div>
      <div className="sl-legend" aria-hidden="true">
        <span><i className="mid" />Mid-p test</span><span><i className="ex" />Exact test</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`p-values against the multiplier for ${o} deaths where ${fixed(e, 1)} were expected; mid-p limits ${fixed(lim.midLo, 2)} to ${fixed(lim.midHi, 2)}, exact ${fixed(lim.exactLo, 2)} to ${fixed(lim.exactHi, 2)}`}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setT(tFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setT(tFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }}>
          {[0, 0.25, 0.5, 0.75, 1].map((p) => <g key={p}><line x1={M.l} x2={W - M.r} y1={Y(p)} y2={Y(p)} className="grid" /><text x={M.l - 6} y={Y(p) + 4} textAnchor="end">{p}</text></g>)}
          <line x1={M.l} x2={W - M.r} y1={Y(0.05)} y2={Y(0.05)} className="sl-five" />
          <text x={W - M.r} y={Y(0.05) - 5} textAnchor="end" className="sl-note">p = 0.05</text>
          <line x1={X(1)} x2={X(1)} y1={M.t} y2={base1} className="ref" />
          <path d={curveEx} className="sl-ex" />
          <path d={curveMid} className="sl-mid" />
          {band(lim.exactLo, lim.exactHi, base1 + 13, 'sl-band ex', 'exact')}
          {band(lim.midLo, lim.midHi, base1 + 25, 'sl-band mid', 'mid-p')}
          {[0.1, 0.2, 0.5, 1, 2, 5, 10].map((t) => <text key={t} x={X(t)} y={base1 + 46} textAnchor="middle">{t}</text>)}
          <text x={M.l} y={M.t - 12} className="sl-panel">p-value if the facility&rsquo;s multiplier were θ</text>
          <line x1={X(theta)} x2={X(theta)} y1={M.t - 2} y2={base1 + 30} className="sl-cursor" />
          <circle cx={X(theta)} cy={Y(pm)} r={4} className="sl-knob" />
          <circle cx={X(theta)} cy={M.t - 2} r={8} className="sl-handle" tabIndex={0} role="slider" aria-label="Hypothetical multiplier θ"
            aria-valuemin={T_MIN} aria-valuemax={T_MAX} aria-valuenow={theta} aria-valuetext={`θ ${fixed(theta, 2)}`} onKeyDown={onKey} />
          <text x={M.l} y={top2 - 12} className="sl-panel">{narrow ? `Deaths if θ were ${fixed(theta, 2)}: mean ${fixed(mu, 1)}` : `Deaths if the multiplier were ${fixed(theta, 2)}: Poisson with mean ${fixed(mu, 1)}`}</text>
          {pmf.map((p, k) => {
            const tail = up ? k >= o : k <= o;
            return <rect key={k} x={r2(BX(k) - bw / 2)} y={BY(p)} width={r2(bw)} height={r2(base2 - BY(p))} className={`sl-bar${tail ? ' tail' : ''}${k === o ? ' obs' : ''}`} />;
          })}
          <line x1={M.l} x2={W - M.r} y1={base2} y2={base2} className="sl-axis" />
          {kTicks.map((k) => <text key={k} x={BX(k)} y={base2 + 16} textAnchor="middle">{k}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Deaths</text>
        </svg>
      </div>
      <div className="sl-readouts">
        <div className="readout"><span className="v">{fixed(o / e, 2)}</span><span className="k">Ratio O/E</span></div>
        <div className={`readout${flagMid ? (o > e ? ' above' : ' below') : ''}`}><span className="v">{fixed(lim.midLo, 2)}–{fixed(lim.midHi, 2)}</span><span className="k">Mid-p limits</span></div>
        <div className={`readout${flagEx ? (o > e ? ' above' : ' below') : ''}`}><span className="v">{fixed(lim.exactLo, 2)}–{fixed(lim.exactHi, 2)}</span><span className="k">Exact limits</span></div>
      </div>
      <p className="fig-say sl-say" aria-live="polite">
        At θ = {fixed(theta, 2)}, the mid-p test gives p = {pText(pm)} and the exact test p = {pText(pe)}.{' '}
        {o} deaths where {fixed(e, 1)} were expected: the mid-p limits {flagMid ? 'exclude' : 'include'} 1, so the mid-p test {flagMid ? `flags the facility ${o > e ? 'above' : 'below'} the reference` : 'does not flag it'};
        the exact limits {flagEx ? 'exclude' : 'include'} 1, so the exact test {flagEx ? `flags it ${o > e ? 'above' : 'below'}` : 'does not'}.
      </p>
    </div>
  );
}
