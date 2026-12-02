'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { gauss, rng } from '@/lib/draw';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

type Fac = 'A' | 'B' | 'C';
type Patient = { id: string; fac: Fac; rr: number; entry: number; exit: number; died: boolean };
const FACS: Fac[] = ['A', 'B', 'C'];
const END = 24;

/**
 * Eighteen simulated patients at three facilities over a two-year period, in months. Each patient's relative risk
 * e^{Zβ} comes from their risk factors. Facility C's care multiplies every hazard by 1.8 and facility A's by 0.55;
 * the national baseline knows nothing of that, which is the point of measuring against it.
 */
const PATIENTS: Patient[] = (() => {
  const r = rng(469), care: Record<Fac, number> = { A: 0.55, B: 1, C: 1.8 }, out: Patient[] = [];
  for (const fac of FACS) for (let j = 0; j < 6; j++) {
    const eta = 0.55 * gauss(r), entry = r() < 0.7 ? 0 : 16 * r();
    const t = entry - Math.log(1 - r()) / (0.032 * care[fac] * Math.exp(eta)), c = entry - Math.log(1 - r()) / 0.02;
    out.push({ id: `${fac}${j + 1}`, fac, rr: Math.exp(eta), entry, exit: Math.min(t, c, END), died: t <= Math.min(c, END) });
  }
  return out;
})();
const atRisk = (p: Patient, t: number) => p.entry < t && t <= p.exit;
/** Breslow's national baseline: at each death, one death over the total relative risk of everyone at risk. */
const DEATHS = PATIENTS.filter((p) => p.died).sort((a, b) => a.exit - b.exit).map((d) => {
  const rs = PATIENTS.filter((p) => atRisk(p, d.exit));
  return { d, n: rs.length, sum: rs.reduce((s, p) => s + p.rr, 0) };
});
const JUMPS = DEATHS.map((e) => 1 / e.sum);
const CUM = JUMPS.map((_, k) => JUMPS.slice(0, k + 1).reduce((s, v) => s + v, 0));
const baselineAt = (t: number) => { let c = 0; DEATHS.forEach((e, k) => { if (e.d.exit <= t) c = CUM[k]; }); return c; };
/** A patient's expected deaths up to time t: their relative risk times the baseline's rise while they were at risk. */
const expectedBy = (p: Patient, t: number) => (t <= p.entry ? 0 : p.rr * (baselineAt(Math.min(t, p.exit)) - baselineAt(p.entry)));
const LAMBDA_END = CUM[CUM.length - 1];
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const month = (t: number) => `Month ${Math.round(t)}`;

/** Each death shared out among everyone at risk, building every patient's expected deaths and the national baseline. */
export function SharedDeaths() {
  const [t, setTime] = useState(DEATHS[0].d.exit);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>(900);
  const narrow = W < 560;
  const k = DEATHS.findIndex((e) => Math.abs(e.d.exit - t) < 1e-9);
  const death = k >= 0 ? DEATHS[k] : null;

  // layout: labels, the time axis, then relative risk and expected deaths so far
  const L = narrow ? 30 : 44, R = narrow ? 92 : 200, top = 34, rh = narrow ? 18 : 19, headH = 22;
  const rowY: Record<string, number> = {};
  let y = top;
  const heads: { fac: Fac; y: number }[] = [];
  FACS.forEach((fac) => {
    heads.push({ fac, y: y + 15 }); y += headH;
    PATIENTS.filter((p) => p.fac === fac).forEach((p) => { rowY[p.id] = y + rh / 2; y += rh; });
  });
  const lifeBottom = y + 4, bTop = lifeBottom + 30, bH = 96, bBase = bTop + bH, H = bBase + 44;
  const X = (time: number) => r2(L + (time / END) * (W - L - R - 12));
  const eX = W - (narrow ? 86 : 106), eW = narrow ? 40 : 56, eMax = 1.4;
  const rX = W - R + 8;
  const BY = (c: number) => r2(bBase - (c / (LAMBDA_END * 1.08)) * bH);

  const setT = (v: number, snap: boolean) => {
    let x = Math.max(0, Math.min(END, v));
    if (snap) DEATHS.forEach((e) => { if (Math.abs(e.d.exit - x) < 0.8) x = e.d.exit; });
    setTime(x);
  };
  const tFrom = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return ((((e.clientX - b.left) * W) / b.width - L) / (W - L - R - 12)) * END;
  };
  const step = (dir: 1 | -1) => {
    const next = dir > 0 ? DEATHS.find((e) => e.d.exit > t + 1e-9) : [...DEATHS].reverse().find((e) => e.d.exit < t - 1e-9);
    if (next) setT(next.d.exit, false);
    else if (dir > 0) setT(END, false);
  };
  const onKey = (e: KeyboardEvent<SVGCircleElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
    if (e.key === 'Home') { e.preventDefault(); setT(0, false); }
    if (e.key === 'End') { e.preventDefault(); setT(END, false); }
  };

  const facRows = FACS.map((fac) => {
    const ps = PATIENTS.filter((p) => p.fac === fac);
    const o = ps.filter((p) => p.died && p.exit <= t).length, e = ps.reduce((s, p) => s + expectedBy(p, t), 0);
    return { fac, o, e };
  });
  const allO = facRows.reduce((s, f) => s + f.o, 0), allE = facRows.reduce((s, f) => s + f.e, 0);
  const atEnd = t >= END - 1e-9;

  let say: string;
  if (death) {
    const jump = 1 / death.sum;
    say = `${month(t)}: patient ${death.d.id} dies. ${death.n} patients are at risk across the three facilities, their relative risks adding up to ${fixed(death.sum, 2)}. `
      + `The national baseline rises by 1 ÷ ${fixed(death.sum, 2)} = ${fixed(jump, 3)}, and each patient at risk is expected to have died their relative risk times that: `
      + `${death.d.id} itself ${fixed(death.d.rr, 2)} × ${fixed(jump, 3)} = ${fixed(death.d.rr * jump, 3)} of a death. The shares add up to the one death.`;
  } else {
    const n = PATIENTS.filter((p) => atRisk(p, Math.max(t, 1e-9))).length;
    say = atEnd
      ? `The end of the period: ${allO} deaths, and ${fixed(allE, 2)} expected, at every facility together. Facility A had ${facRows[0].o} deaths against ${fixed(facRows[0].e, 2)} expected, B ${facRows[1].o} against ${fixed(facRows[1].e, 2)}, and C ${facRows[2].o} against ${fixed(facRows[2].e, 2)}.`
      : `${month(t)}: ${n} patients at risk. Move to a death to see it shared out.`;
  }

  return (
    <div className="sd">
      <div className="sd-nav">
        <button className="btn secondary" type="button" onClick={() => step(-1)} disabled={t <= DEATHS[0].d.exit + 1e-9}>Previous death</button>
        <button className="btn secondary" type="button" onClick={() => step(1)} disabled={atEnd}>{k === DEATHS.length - 1 ? 'To the end' : 'Next death'}</button>
        <button className="btn secondary" type="button" onClick={() => setT(END, false)} disabled={atEnd}>Skip to the end</button>
      </div>
      <div ref={box}>
        <svg className="chart sd-chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Eighteen patients at three facilities; at ${month(t)} the national baseline is ${fixed(baselineAt(t), 3)}`}
          onPointerDown={(e) => { const v = tFrom(e); if (v < -1 || v > END + 1) return; dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); setT(v, true); }}
          onPointerMove={(e) => { if (dragging.current) setT(tFrom(e), true); }}
          onPointerUp={() => { dragging.current = false; }}>
          {[0, 6, 12, 18, 24].map((m) => <line key={m} x1={X(m)} x2={X(m)} y1={top - 4} y2={bBase} className="grid" />)}
          {!narrow && <text x={rX} y={top - 12} className="sd-head">Relative risk</text>}
          <text x={eX} y={top - 12} className="sd-head">{narrow ? 'Expected' : 'Expected so far'}</text>
          {heads.map((h) => <text key={h.fac} x={0} y={h.y} className="sd-fac">Facility {h.fac}</text>)}
          {PATIENTS.map((p) => {
            const yy = rowY[p.id], on = atRisk(p, t) || (death !== null && death.d === p), sofar = expectedBy(p, t);
            const inc = death && atRisk(p, t) ? p.rr / death.sum : 0;
            return (
              <g key={p.id}>
                <text x={narrow ? 0 : 12} y={yy + 4} className="sd-id">{p.id}</text>
                <line x1={X(p.entry)} x2={X(p.exit)} y1={yy} y2={yy} className={`sd-life${on ? ' on' : ''}`} />
                {p.died ? <circle cx={X(p.exit)} cy={yy} r={4.5} className={`sd-ev${death && death.d === p ? ' now' : ''}`} />
                  : p.exit < END - 1e-9 && <line x1={X(p.exit)} x2={X(p.exit)} y1={yy - 5} y2={yy + 5} className="sd-cens" />}
                {!narrow && <text x={rX} y={yy + 4} className="sd-num">{fixed(p.rr, 2)}</text>}
                <rect x={eX} y={yy - 5} width={r2((Math.min(sofar - inc, eMax) / eMax) * eW)} height={10} className="sd-ebar" />
                {inc > 0 && <rect x={r2(eX + (Math.min(sofar - inc, eMax) / eMax) * eW)} y={yy - 5} width={r2((Math.min(inc, eMax) / eMax) * eW)} height={10} className="sd-inc" />}
                <text x={W} y={yy + 4} textAnchor="end" className="sd-num">{fixed(sofar, 2)}</text>
              </g>
            );
          })}
          <text x={L} y={bTop - 10} className="sd-panel">{narrow ? 'National baseline' : 'National baseline, cumulative hazard at a relative risk of 1'}</text>
          <line x1={L} x2={X(END)} y1={bBase} y2={bBase} className="sd-axis" />
          {[0.25, 0.5, 0.75].filter((c) => c < LAMBDA_END * 1.08).map((c) => <g key={c}><line x1={L} x2={X(END)} y1={BY(c)} y2={BY(c)} className="grid" /><text x={L - 5} y={BY(c) + 4} textAnchor="end">{c}</text></g>)}
          <path className="sd-step ghost" d={`M${X(0)} ${BY(0)}` + DEATHS.map((e, i) => `H${X(e.d.exit)}V${BY(CUM[i])}`).join('') + `H${X(END)}`} />
          <path className="sd-step" d={`M${X(0)} ${BY(0)}` + DEATHS.map((e, i) => (e.d.exit <= t + 1e-9 ? `H${X(e.d.exit)}V${BY(CUM[i])}` : '')).join('') + `H${X(t)}`} />
          {DEATHS.map((e, i) => e.d.exit <= t + 1e-9 && <circle key={i} cx={X(e.d.exit)} cy={BY(CUM[i])} r={k === i ? 4 : 2.5} className={`sd-jump${k === i ? ' now' : ''}`} />)}
          {[0, 6, 12, 18, 24].map((m) => <text key={m} x={X(m)} y={bBase + 20} textAnchor="middle">{m}</text>)}
          <text x={L + (W - L - R - 12) / 2} y={H - 4} textAnchor="middle" className="axis-title">Months since the start of the period</text>
          <line x1={X(t)} x2={X(t)} y1={top - 6} y2={bBase} className="sd-cursor" />
          <circle cx={X(t)} cy={top - 14} r={9} className="sd-handle" tabIndex={0} role="slider" aria-label="Time in months"
            aria-valuemin={0} aria-valuemax={END} aria-valuenow={Math.round(t)} aria-valuetext={month(t)} onKeyDown={onKey} />
        </svg>
      </div>
      <table className="sd-table">
        <thead><tr><th scope="col">{atEnd ? 'Whole period' : `By ${month(t).toLowerCase()}`}</th><th scope="col">Deaths</th><th scope="col">Expected</th><th scope="col">Ratio</th></tr></thead>
        <tbody>
          {facRows.map((f) => <tr key={f.fac}><th scope="row">Facility {f.fac}</th><td>{f.o}</td><td>{fixed(f.e, 2)}</td><td>{f.e > 0 ? fixed(f.o / f.e, 2) : '–'}</td></tr>)}
          <tr className="all"><th scope="row">All three</th><td>{allO}</td><td>{fixed(allE, 2)}</td><td>{allE > 0 ? fixed(allO / allE, 2) : '–'}</td></tr>
        </tbody>
      </table>
      <p className="fig-say sd-say" aria-live="polite">{say}</p>
    </div>
  );
}
