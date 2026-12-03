'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useWidth } from '@/lib/useWidth';
import { Seg } from './Seg';

type Patient = { id: string; prov: 'A' | 'B'; a: number; b: number; ev: boolean; x: number; r: number };
type Mode = 'pooled' | 'strata';

const BETA = 0.444;
const PATIENTS: Patient[] = ([
  ['A1', 'A', 0, 14, 1, 1.2], ['A2', 'A', 0, 30, 0, -0.4], ['A3', 'A', 6, 41, 1, 0.3], ['A4', 'A', 0, 52, 0, -1.1], ['A5', 'A', 0, 23, 1, 0.8], ['A6', 'A', 12, 60, 0, 0.1],
  ['B1', 'B', 0, 9, 1, 1.6], ['B2', 'B', 0, 33, 1, -0.2], ['B3', 'B', 0, 47, 0, 0.5], ['B4', 'B', 18, 57, 1, 0.9], ['B5', 'B', 0, 27, 0, -0.8], ['B6', 'B', 0, 38, 1, 0.0],
] as const).map(([id, prov, a, b, ev, x]) => ({ id, prov, a, b, ev: ev === 1, x, r: Math.exp(BETA * x) }));
const EVENTS = PATIENTS.filter((p) => p.ev).sort((p, q) => p.b - q.b);
const atRisk = (p: Patient, t: number) => p.a < t && t <= p.b;

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Twelve patients at two providers, a movable time, and each event's factor in the partial likelihood. */
export function RiskSets() {
  const [t, setTime] = useState(23);
  const [mode, setMode] = useState<Mode>('strata');
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>(960);

  const riskSet = (e: Patient) => PATIENTS.filter((p) => atRisk(p, e.b) && (mode === 'pooled' || p.prov === e.prov));
  const factor = (e: Patient) => { const rs = riskSet(e), sum = rs.reduce((s, p) => s + p.r, 0); return { n: rs.length, sum, f: e.r / sum }; };
  const event = EVENTS.find((e) => Math.abs(e.b - t) < 1e-9) ?? null;
  const rs = event ? riskSet(event) : PATIENTS.filter((p) => atRisk(p, t));

  const narrow = W < 560, L = narrow ? 40 : 82, R = narrow ? 54 : 110, top = 46, rh = narrow ? 22 : 24;
  const rowY: Record<string, number> = {};
  let y = top;
  (['A', 'B'] as const).forEach((g, gi) => {
    rowY[`h${g}`] = y + 12; y += rh;
    PATIENTS.filter((p) => p.prov === g).forEach((p) => { rowY[p.id] = y + rh / 2; y += rh; });
    if (gi === 0) y += 8;
  });
  const H = y + 44;
  const X = (time: number) => r2(L + (time / 60) * (W - L - R - 14));

  const setT = (value: number, snap: boolean) => {
    let v = Math.max(0, Math.min(60, value));
    if (snap) EVENTS.forEach((e) => { if (Math.abs(e.b - v) < 1.6) v = e.b; });
    setTime(v);
  };
  const tFrom = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return ((((e.clientX - b.left) * W) / b.width - L) / (W - L - R - 14)) * 60;
  };
  const step = (dir: 1 | -1) => {
    const next = dir > 0 ? EVENTS.find((e) => e.b > t + 1e-9) ?? EVENTS[0] : [...EVENTS].reverse().find((e) => e.b < t - 1e-9) ?? EVENTS[EVENTS.length - 1];
    setT(next.b, false);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setT(Math.round(t) + 1, false); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setT(Math.round(t) - 1, false); }
  };

  let readout;
  if (event) {
    const f = factor(event);
    let prod = 1, k = 0;
    EVENTS.forEach((q) => { if (q.b <= t) { prod *= factor(q).f; k++; } });
    readout = (
      <>
        <span>Month {event.b}: patient <b>{event.id}</b> has the event. Its share of the risk set:</span>
        <span className="big">{event.r.toFixed(2)} &divide; {f.sum.toFixed(2)} = {f.f.toFixed(3)}</span>
        <span>{f.n} at risk{mode === 'strata' ? ` at provider ${event.prov}` : ' in the pooled risk set'}. Partial likelihood over the first {k} event{k > 1 ? 's' : ''}: {prod.toPrecision(3)}</span>
      </>
    );
  } else {
    const na = rs.filter((p) => p.prov === 'A').length;
    readout = <><span>Month {Math.round(t)}: {rs.length} patients at risk, {na} at provider A and {rs.length - na} at provider B.</span><span>Move the marker to an event to see its factor.</span></>;
  }

  return (
    <div>
      <div className="toolbar">
        <Seg id="rs-label" label="Risk sets" value={mode} onChange={setMode} options={[{ value: 'pooled', label: 'Pooled' }, { value: 'strata', label: 'Stratified by provider' }]} />
        <span className="spacer" />
        <div className="field">
          <button className="btn secondary" type="button" style={{ height: 32, padding: '0 12px', fontSize: 13.5 }} onClick={() => step(-1)}>Previous event</button>
          <button className="btn secondary" type="button" style={{ height: 32, padding: '0 12px', fontSize: 13.5 }} onClick={() => step(1)}>Next event</button>
        </div>
      </div>
      <div ref={box}>
        <svg className="chart lifelines" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label="Follow-up of twelve patients at two providers, with a movable time marker"
          onPointerDown={(e) => { const v = tFrom(e); if (v < -2 || v > 62) return; dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); setT(v, true); }}
          onPointerMove={(e) => { if (dragging.current) setT(tFrom(e), true); }}
          onPointerUp={() => { dragging.current = false; }} onKeyDown={onKey}>
          {[0, 10, 20, 30, 40, 50, 60].map((m) => (
            <g key={m}><line x1={X(m)} x2={X(m)} y1={top - 6} y2={H - 40} className="grid" /><text x={X(m)} y={H - 22} textAnchor="middle">{m}</text></g>
          ))}
          <text x={X(30)} y={H - 4} textAnchor="middle" className="axis-title">Months since the start of dialysis</text>
          {(['A', 'B'] as const).map((g) => <text key={g} x={0} y={rowY[`h${g}`]} className="prov">Provider {g}</text>)}
          <text x={W - R + 6} y={top - 12} className="prov">{narrow ? 'exp(x\u03b2)' : 'Relative risk'}</text>
          {PATIENTS.map((p) => {
            const yy = rowY[p.id], on = rs.includes(p);
            return (
              <g key={p.id}>
                <text x={narrow ? 0 : 14} y={yy + 4} className="pid">{p.id}</text>
                <line x1={X(p.a)} x2={X(p.b)} y1={yy} y2={yy} className={`life${on ? ' at-risk' : ''}${event === p ? ' is-event-row' : ''}`} />
                {p.a > 0 && <line x1={X(p.a)} x2={X(p.a)} y1={yy - 5} y2={yy + 5} style={{ stroke: 'var(--ink-3)', strokeWidth: 1.5 }} />}
                {p.ev ? <circle cx={X(p.b)} cy={yy} r={5.5} className={`ev${event === p ? ' is-now' : ''}`} />
                  : <line x1={X(p.b)} x2={X(p.b)} y1={yy - 6} y2={yy + 6} className="cens" />}
                <rect x={W - R + 6} y={yy - 5} width={r2(Math.max(3, ((R - 30) * p.r) / 2.1))} height={10} rx={2} className={`rbar${on ? ' at-risk' : ''}`} />
                {!narrow && <text x={W - 6} y={yy + 4} textAnchor="end" style={{ fontSize: 11 }}>{p.r.toFixed(2)}</text>}
              </g>
            );
          })}
          <line x1={X(t)} x2={X(t)} y1={top - 10} y2={H - 40} className="cursor" />
          <circle cx={X(t)} cy={top - 14} r={9} className="handle" tabIndex={0} role="slider" aria-label="Time in months"
            aria-valuemin={0} aria-valuemax={60} aria-valuenow={Math.round(t)} aria-valuetext={`Month ${Math.round(t)}`} />
          <text x={Math.min(W - 40, Math.max(30, X(t)))} y={top - 30} textAnchor="middle" style={{ fontWeight: 600, fill: 'var(--ink)' }}>Month {Math.round(t)}</text>
        </svg>
      </div>
      <div className="factor" aria-live="polite">{readout}</div>
    </div>
  );
}
