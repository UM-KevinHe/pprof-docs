'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { flagRates, midpTest, poissonTails, type Flag } from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';
import { EXPECTED, OBSERVED } from '@/lib/survival200';

const N = OBSERVED.length, E_MIN = 3, E_MAX = 40, S_MIN = 0.1, S_MAX = 8;
/** Each facility's flag from the mid-p test, the packages' default; R pprof's test() gives the same flags. */
const FLAGS: Flag[] = OBSERVED.map((o, i) => midpTest(EXPECTED[i], o, poissonTails(EXPECTED[i], o)).flag);
const ABOVE = FLAGS.filter((f) => f > 0).length, BELOW = FLAGS.filter((f) => f < 0).length;
/** The band: halfway between the largest count flagged below and the next, and the smallest flagged above and the one before. */
const BAND = Array.from({ length: 301 }, (_, k) => {
  const e = E_MIN * Math.pow(E_MAX / E_MIN, k / 300), r = flagRates(e);
  return { e, lo: r.midpDown === null ? 0 : (r.midpDown + 0.5) / e, hi: ((r.midpUp ?? 0) - 0.5) / e };
});
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const tone = (f: Flag) => (f > 0 ? 'above' : f < 0 ? 'below' : 'none');

/** The standardized ratios of 200 simulated facilities against their expected deaths, inside or outside the mid-p test's band. */
export function SmrFunnel() {
  const [em, setEm] = useState(10);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const H = narrow ? 300 : 340, M = { l: 40, r: 14, t: 30, b: 44 };
  const X = (e: number) => r2(M.l + (Math.log(e / E_MIN) / Math.log(E_MAX / E_MIN)) * (W - M.l - M.r));
  const Y = (s: number) => r2(M.t + (Math.log(S_MAX / Math.max(S_MIN, Math.min(S_MAX, s))) / Math.log(S_MAX / S_MIN)) * (H - M.t - M.b));
  const band = path([
    ...BAND.map((b) => [X(b.e), Y(b.hi)] as [number, number]),
    ...BAND.map((b) => [X(b.e), Y(b.lo > 0 ? b.lo : S_MIN)] as [number, number]).reverse(),
  ]) + 'Z';
  const at = flagRates(em);
  const eFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return E_MIN * Math.pow(E_MAX / E_MIN, (x - M.l) / (W - M.l - M.r));
  };
  const setE = (e: number) => setEm(Math.max(E_MIN, Math.min(E_MAX - 0.5, Math.round(e * 10) / 10)));
  const onKey = (ev: KeyboardEvent<SVGCircleElement>) => {
    const k = ev.shiftKey ? 2 : 0.5;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') { ev.preventDefault(); setE(em + k); }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') { ev.preventDefault(); setE(em - k); }
  };
  const up = at.midpUp ?? 0, down = at.midpDown;

  return (
    <div className="sf">
      <div className="sf-legend" aria-hidden="true">
        <span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span><span><i className="none" />Not different</span><span><i className="sw-band" />Not flagged at that size</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Standardized ratios of 200 simulated facilities against expected deaths; ${ABOVE} flagged above and ${BELOW} below`}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setE(eFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setE(eFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }}>
          <path d={band} className="sf-band" />
          {[0.2, 0.5, 1, 2, 5].map((s) => <g key={s}><line x1={M.l} x2={W - M.r} y1={Y(s)} y2={Y(s)} className={s === 1 ? 'ref' : 'grid'} /><text x={M.l - 6} y={Y(s) + 4} textAnchor="end">{s}</text></g>)}
          {OBSERVED.map((o, i) => <circle key={i} cx={X(EXPECTED[i])} cy={Y(o / EXPECTED[i])} r={narrow ? 3 : 3.5} className={`sf-pt ${tone(FLAGS[i])}`} />)}
          {[3, 5, 10, 20, 30].map((e) => <text key={e} x={X(e)} y={H - M.b + 18} textAnchor="middle">{e}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Expected deaths, log scale</text>
          <text x={M.l} y={M.t - 14} className="sf-axis">O/E, log scale</text>
          <line x1={X(em)} x2={X(em)} y1={M.t - 6} y2={H - M.b} className="sf-cursor" />
          <circle cx={X(em)} cy={M.t - 10} r={8} className="sf-handle" tabIndex={0} role="slider" aria-label="Expected deaths"
            aria-valuemin={E_MIN} aria-valuemax={E_MAX} aria-valuenow={em} aria-valuetext={`${fixed(em, 1)} expected deaths`} onKeyDown={onKey} />
        </svg>
      </div>
      <div className="sf-readouts">
        <div className="readout"><span className="v">{N}</span><span className="k">Facilities</span></div>
        <div className="readout above"><span className="v">{ABOVE}</span><span className="k">Flagged above</span></div>
        <div className="readout below"><span className="v">{BELOW}</span><span className="k">Flagged below</span></div>
      </div>
      <p className="fig-say sf-say" aria-live="polite">
        At {fixed(em, 1)} expected deaths, the mid-p test flags a facility with {up} or more deaths, a ratio of {fixed(up / em, 2)} or more,
        {down === null ? ' and cannot flag one below the reference at all.' : ` or with ${down} or fewer, a ratio of ${fixed(down / em, 2)} or less.`}
      </p>
    </div>
  );
}
