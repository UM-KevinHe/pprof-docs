'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { fixed } from '@/lib/figures';
import { decompose } from '@/lib/reliability';
import { MEASURE, SIZES, WITHIN } from '@/lib/reliability200';
import { useWidth } from '@/lib/useWidth';

/** The decomposition of all 200 providers: the curve every size's reliability is read from. */
const ALL = decompose(SIZES, WITHIN, MEASURE);
const reliability = (n: number) => ALL.s2b / (ALL.s2b + ALL.s2w / n);
const SMALLEST = Math.min(...SIZES), LARGEST = Math.max(...SIZES);
const CUT_MIN = 20, CUT_MAX = 55;
const N_MAX = 80, R_MIN = 0.4, R_MAX = 1;
const N_TICKS = [0, 20, 40, 60, 80], R_TICKS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
/** Each size's providers, for the stacked squares along the bottom. */
const COUNT = new Map<number, number>();
SIZES.forEach((s) => COUNT.set(s, (COUNT.get(s) ?? 0) + 1));
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The decomposition repeated on the providers of one side of the cut, as R pprof's iur_stratified() does. */
function side(keep: (size: number) => boolean) {
  const idx = SIZES.map((s, i) => (keep(s) ? i : -1)).filter((i) => i >= 0);
  const d = decompose(idx.map((i) => SIZES[i]), idx.map((i) => WITHIN[i]), idx.map((i) => MEASURE[i]));
  return { ...d, n: idx.length };
}

/** The reliability of a provider of each size, from one decomposition of 200 providers, and the decomposition repeated on either side of a cut. */
export function ReliabilityBySize() {
  const [cut, setCut] = useState(30);
  const [box, W] = useWidth<HTMLDivElement>();
  const dragging = useRef(false);
  const narrow = W < 560;

  const lo = side((s) => s <= cut), hi = side((s) => s > cut);
  const M = { l: 40, r: 14, t: 26, b: 46 }, H = narrow ? 330 : 360, right = W - M.r, base = H - M.b;
  const X = (n: number) => M.l + (n / N_MAX) * (right - M.l);
  const Y = (r: number) => base - ((r - R_MIN) / (R_MAX - R_MIN)) * (base - M.t);
  const per = (right - M.l) / N_MAX, sq = Math.max(2, Math.min(6, per - 1.2)), step = sq + 1;
  const start = (R_MIN * ALL.s2w) / (ALL.s2b * (1 - R_MIN));   // where the curve enters the plot
  const curve = (a: number, b: number) => {
    const pts: string[] = [];
    for (let k = 0; k <= 60; k++) { const n = a + ((b - a) * k) / 60; pts.push(`${r2(X(n))},${r2(Y(reliability(n)))}`); }
    return pts.join(' ');
  };
  const cutFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return Math.max(CUT_MIN, Math.min(CUT_MAX, Math.round(((x - M.l) / (right - M.l)) * N_MAX)));
  };
  const two = (v: number) => fixed(v, 2);
  const say = `A provider of ${cut} patients has a reliability of ${two(reliability(cut))}: of the spread among providers of that size, ${Math.round(100 * reliability(cut))}% is signal. `
    + `The decomposition repeated on the ${lo.n} providers of ${cut} patients or fewer gives ${two(lo.iur)}, at their effective size of ${fixed(lo.nPrime, 1)} patients, where the curve gives ${two(reliability(lo.nPrime))}; `
    + `on the ${hi.n} larger ones, ${two(hi.iur)} at ${fixed(hi.nPrime, 1)}, where the curve gives ${two(reliability(hi.nPrime))}.`;
  const label = (x: number, y: number, text: string, cls: string, below = false) => (
    <text x={r2(x)} y={r2(below ? y + 17 : y - 10)} textAnchor="middle" className={`iu-label ${cls}`}>{text}</text>
  );

  return (
    <div className="iu">
      <div className="iu-controls">
        <div className="slider"><label htmlFor="iu-cut">Cut at</label>
          <input id="iu-cut" type="range" min={CUT_MIN} max={CUT_MAX} step={1} value={cut}
            aria-valuetext={`${cut} patients: ${lo.n} providers at or below, ${hi.n} above`}
            onChange={(ev) => setCut(+ev.target.value)} />
          <output htmlFor="iu-cut">{cut} patients</output></div>
      </div>
      <div className="iu-legend">
        <span><i className="curve" />Reliability at each size</span>
        <span><i className="all" />All 200: the IUR, at n′</span>
        <span><i className="lo" />{narrow ? 'At or below the cut' : `${cut} patients or fewer`}</span>
        <span><i className="hi" />{narrow ? 'Above the cut' : `More than ${cut}`}</span>
        <span><i className="ring" />Each side’s own decomposition, at its n′</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Reliability ${two(reliability(cut))} at ${cut} patients; ${lo.n} providers at or below the cut, IUR ${two(lo.iur)}; ${hi.n} above, IUR ${two(hi.iur)}; all 200, ${two(ALL.iur)}`}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setCut(cutFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setCut(cutFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
          <text x={M.l} y={M.t - 12} className="iu-panel">{narrow ? 'Reliability' : 'Reliability of a provider’s measure, by its size'}</text>
          {R_TICKS.map((r) => <g key={r}>
            <line x1={M.l} x2={right} y1={r2(Y(r))} y2={r2(Y(r))} className="grid" />
            <text x={M.l - 6} y={r2(Y(r) + 4)} textAnchor="end">{fixed(r, 1)}</text>
          </g>)}
          {[...COUNT.entries()].flatMap(([s, c]) => Array.from({ length: c }, (_, j) => (
            <rect key={`${s}-${j}`} x={r2(X(s) - sq / 2)} y={r2(base - (j + 1) * step)} width={r2(sq)} height={r2(sq)} rx={0.8}
              className={`iu-unit ${s <= cut ? 'lo' : 'hi'}`} />
          )))}
          <polyline points={curve(start, SMALLEST)} className="iu-curve out" />
          <polyline points={curve(LARGEST, N_MAX)} className="iu-curve out" />
          <polyline points={curve(SMALLEST, LARGEST)} className="iu-curve" />
          <line x1={r2(X(cut))} x2={r2(X(cut))} y1={M.t} y2={base} className="iu-handle" />
          <circle cx={r2(X(lo.nPrime))} cy={r2(Y(lo.iur))} r={5} className="iu-ring lo" />
          <circle cx={r2(X(hi.nPrime))} cy={r2(Y(hi.iur))} r={5} className="iu-ring hi" />
          <circle cx={r2(X(ALL.nPrime))} cy={r2(Y(ALL.iur))} r={4.5} className="iu-all" />
          {label(X(lo.nPrime), Y(lo.iur), two(lo.iur), 'lo')}
          {label(X(hi.nPrime), Y(hi.iur), two(hi.iur), 'hi')}
          {label(X(ALL.nPrime), Y(ALL.iur), two(ALL.iur), 'all', true)}
          <circle cx={r2(X(cut))} cy={r2(Y(reliability(cut)))} r={6} className="iu-knob" />
          <line x1={M.l} x2={right} y1={base} y2={base} className="iu-axis" />
          {N_TICKS.map((n) => <text key={n} x={r2(X(n))} y={base + 18} textAnchor="middle">{n}</text>)}
          <text x={r2(M.l + (right - M.l) / 2)} y={H - 8} textAnchor="middle" className="axis-title">
            {narrow ? 'Provider size, patients' : 'Provider size, patients; dashed beyond the providers’ sizes'}
          </text>
        </svg>
      </div>
      <div className="iu-readouts">
        <div className="readout"><span className="v">{two(reliability(cut))}</span><span className="k">Reliability at {cut} patients</span></div>
        <div className="readout"><span className="v">{two(lo.iur)}</span><span className="k">IUR, {lo.n} at or below</span></div>
        <div className="readout"><span className="v">{two(hi.iur)}</span><span className="k">IUR, {hi.n} above</span></div>
        <div className="readout"><span className="v">{two(ALL.iur)}</span><span className="k">IUR, all 200</span></div>
      </div>
      <p className="fig-say iu-say" aria-live="polite">{say}</p>
    </div>
  );
}
