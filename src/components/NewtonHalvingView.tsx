'use client';
import { useMemo, useState } from 'react';
import { sci } from '@/lib/draw';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';
import { Seg } from './Seg';

export type CoxRow = { time: number; event: boolean; x: number };
type Evaluation = { l: number; U: number; I: number };
type Trial = { b: number; l: number };
type Iterate = { k: number; b: number; l: number; halvings: number; rejected: Trial[] };

/** Breslow's log partial likelihood, score and information for one covariate. */
function evaluate(rows: CoxRow[], b: number): Evaluation {
  let l = 0, U = 0, I = 0;
  for (const t of [...new Set(rows.map((r) => r.time))].sort((p, q) => p - q)) {
    const events = rows.filter((r) => r.time === t && r.event);
    if (!events.length) continue;
    let s0 = 0, s1 = 0, s2 = 0;
    for (const r of rows) if (r.time >= t) { const w = Math.exp(b * r.x); s0 += w; s1 += w * r.x; s2 += w * r.x * r.x; }
    const d = events.length;
    l += events.reduce((s, r) => s + b * r.x, 0) - d * Math.log(s0);
    U += events.reduce((s, r) => s + r.x, 0) - (d * s1) / s0;
    I += d * (s2 / s0 - (s1 / s0) ** 2);
  }
  return { l, U, I };
}
const relative = (next: number, current: number) => Math.abs(next - current) / (current === 0 ? 1 : Math.abs(current));

/** pprof_spark's rules: test convergence on the full step first; otherwise halve while ℓ falls or is not finite, at most 20 times. */
function fit(rows: CoxRow[], start: number, halving: boolean, eps = 1e-9, maxIterations = 20) {
  let b = start, cur = evaluate(rows, b);
  const iterates: Iterate[] = [{ k: 0, b, l: cur.l, halvings: 0, rejected: [] }];
  for (let k = 1; k <= maxIterations; k++) {
    let step = cur.U / cur.I, next = evaluate(rows, b + step), h = 0;
    const rejected: Trial[] = [];
    const finite = Number.isFinite(next.l);
    if (finite && relative(next.l, cur.l) < eps) {
      b += step; cur = next; iterates.push({ k, b, l: cur.l, halvings: 0, rejected });
      return { iterates, outcome: 'converged' as const };
    }
    while (halving && (!Number.isFinite(next.l) || next.l < cur.l) && h < 20) {
      rejected.push({ b: b + step, l: next.l });
      step /= 2; h++; next = evaluate(rows, b + step);
    }
    const converged = Number.isFinite(next.l) && relative(next.l, cur.l) < eps;
    b += step; cur = next; iterates.push({ k, b, l: cur.l, halvings: h, rejected });
    if (!Number.isFinite(cur.l)) return { iterates, outcome: 'failed' as const };
    if (converged) return { iterates, outcome: 'converged' as const };
  }
  return { iterates, outcome: 'capped' as const };
}

/** Newton's method on a real fixture's partial likelihood, from any start, with or without step halving. */
export function NewtonHalvingView({ rows, fixture }: { rows: CoxRow[]; fixture: string }) {
  const [start, setStart] = useState(4);
  const [halving, setHalving] = useState<'on' | 'off'>('on');
  const run = useMemo(() => fit(rows, start, halving === 'on'), [rows, start, halving]);
  const [box, W] = useWidth<HTMLDivElement>(640);

  const lo = -6, hi = 6, H = W < 520 ? 260 : 300, M = { l: 52, r: 16, t: 16, b: 40 };
  const grid = Array.from({ length: 241 }, (_, i) => lo + (i * (hi - lo)) / 240);
  const values = grid.map((b) => evaluate(rows, b).l);
  const yMax = Math.max(...values), yMin = Math.min(...values);
  const X = (b: number) => M.l + ((b - lo) / (hi - lo)) * (W - M.l - M.r);
  const Y = (l: number) => M.t + ((yMax + 1 - l) / (yMax + 1 - yMin)) * (H - M.t - M.b);
  const inView = (b: number, l: number) => b >= lo && b <= hi && Number.isFinite(l) && l >= yMin;
  const curve = grid.map((b, i) => `${i ? 'L' : 'M'}${X(b).toFixed(1)} ${Y(values[i]).toFixed(1)}`).join('');
  const shown = run.iterates.filter((it) => inView(it.b, it.l));
  const last = run.iterates[run.iterates.length - 1];
  const totalHalvings = run.iterates.reduce((s, it) => s + it.halvings, 0);
  const yTicks = Array.from({ length: 5 }, (_, i) => yMax + 1 - ((yMax + 1 - yMin) * i) / 4);

  return (
    <div className="newton">
      <div className="toolbar">
        <Seg id="nh-halving" label="Step halving" value={halving} onChange={setHalving} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
        <div className="slider" style={{ flex: 1, maxWidth: 380 }}>
          <label htmlFor="nh-start">Start &beta;&#8320;</label>
          <input id="nh-start" type="range" min="-6" max="6" step="0.25" value={start} onChange={(e) => setStart(+e.target.value)} />
          <output>{fixed(start, 2)}</output>
        </div>
      </div>
      <div className="newton-grid">
        <div ref={box}>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label={`Log partial likelihood of fixture ${fixture} and Newton iterates from ${start}`}>
            {yTicks.map((v) => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="grid" /><text x={M.l - 8} y={Y(v) + 4} textAnchor="end">{fixed(v, 0)}</text></g>)}
            {[-6, -4, -2, 0, 2, 4, 6].map((b) => <text key={b} x={X(b)} y={H - M.b + 18} textAnchor="middle">{fixed(b, 0)}</text>)}
            <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">&beta;</text>
            <text className="axis-title" textAnchor="middle" dy="0.3em" transform={`translate(12 ${M.t + (H - M.t - M.b) / 2}) rotate(-90)`}>Log partial likelihood</text>
            <path d={curve} className="nh-curve" />
            {run.iterates.flatMap((it) => it.rejected).filter((t) => inView(t.b, t.l)).map((t, i) => (
              <circle key={`r${i}`} cx={X(t.b)} cy={Y(t.l)} r={5} className="nh-rejected" />
            ))}
            {shown.slice(1).map((it, i) => {
              const prev = shown[i];
              return <line key={`s${it.k}`} x1={X(prev.b)} y1={Y(prev.l)} x2={X(it.b)} y2={Y(it.l)} className="nh-step" />;
            })}
            {shown.map((it) => (
              <g key={it.k}>
                <circle cx={X(it.b)} cy={Y(it.l)} r={it.k === 0 ? 7 : 5} className={it.k === 0 ? 'nh-start' : 'nh-iterate'} />
                {it.k <= 3 && <text x={X(it.b) + 8} y={Y(it.l) - 8} className="nh-label">{it.k}</text>}
              </g>
            ))}
          </svg>
        </div>
        <div className="newton-panel">
          <div className="readout"><span className="v">{run.outcome === 'converged' ? fixed(last.b, 6) : run.outcome === 'failed' ? 'diverged' : 'not converged'}</span><span className="k">{run.outcome === 'converged' ? `β̂ after ${last.k} iterations` : run.outcome === 'failed' ? `at iteration ${last.k}, β = ${sci(Math.abs(last.b))}${last.b < 0 ? ' (negative)' : ''}` : `after ${last.k} iterations`}</span></div>
          <div className="readout"><span className="v">{totalHalvings}</span><span className="k">Halvings</span></div>
          <table className="iterlog" aria-label="Newton iterations">
            <thead><tr><th scope="col">Step</th><th scope="col">&beta;</th><th scope="col">&#8467;</th><th scope="col">Halved</th></tr></thead>
            <tbody>
              {run.iterates.slice(0, 8).map((it) => (
                <tr key={it.k}>
                  <td>{it.k}</td>
                  <td>{Math.abs(it.b) < 1e3 ? fixed(it.b, 4) : sci(Math.abs(it.b))}</td>
                  <td>{Number.isFinite(it.l) ? fixed(it.l, 4) : 'not finite'}</td>
                  <td>{it.k ? it.halvings : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="fig-say newton-say" aria-live="polite">
        {run.outcome === 'converged'
          ? `From ${fixed(start, 2)}, Newton's method reaches β̂ = ${fixed(last.b, 10)} in ${last.k} iterations${totalHalvings ? `, after halving ${totalHalvings} time${totalHalvings > 1 ? 's' : ''} where a full step would have gone downhill` : ' without halving a step'}.`
          : run.outcome === 'failed'
            ? `Without halving, the first steps overshoot further each time until e^η overflows and the likelihood is no longer finite: the fit fails.`
            : `The iteration limit ended the fit; it is reported as not converged.`}
      </p>
    </div>
  );
}
