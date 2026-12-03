'use client';
import { useEffect, useMemo, useState } from 'react';
import { sci } from '@/lib/draw';

type Row = { id: string; a: number; b: number; ev: boolean; x: number };
const BETA = 0.444;
const ROWS: Row[] = [
  { id: 'P1', a: 0, b: 9, ev: true, x: 1.6 }, { id: 'P2', a: 0, b: 14, ev: true, x: 1.2 }, { id: 'P3', a: 0, b: 23, ev: true, x: 0.8 },
  { id: 'P4', a: 0, b: 27, ev: false, x: -0.8 }, { id: 'P5', a: 0, b: 33, ev: true, x: -0.2 }, { id: 'P6', a: 6, b: 38, ev: true, x: 0.0 },
  { id: 'P7', a: 0, b: 41, ev: true, x: 0.3 }, { id: 'P8', a: 30, b: 47, ev: false, x: 0.5 }, { id: 'P9', a: 0, b: 52, ev: false, x: -1.1 },
  { id: 'P10', a: 18, b: 57, ev: true, x: 0.9 },
];
const r = (row: Row) => Math.exp(BETA * row.x);
/** Distinct exit times, latest first: the order of the sweep. */
const TIMES = [...new Set(ROWS.map((d) => d.b))].sort((p, q) => q - p);

function stateAt(k: number) {
  // After k steps the sweep has processed TIMES[0..k-1]; t is the last processed time.
  const t = k > 0 ? TIMES[k - 1] : Infinity;
  const inRisk = ROWS.filter((d) => d.b >= t && d.a < t);
  const s0 = inRisk.reduce((s, d) => s + r(d), 0);
  let ll = 0, sweepOps = 0, directOps = 0;
  for (let i = 0; i < k; i++) {
    const ti = TIMES[i];
    const risk = ROWS.filter((d) => d.b >= ti && d.a < ti);
    const s = risk.reduce((acc, d) => acc + r(d), 0);
    ROWS.forEach((d) => { if (d.b === ti) sweepOps += 1; if (d.a >= ti && d.a < (i > 0 ? TIMES[i - 1] : Infinity)) sweepOps += 1; });
    ROWS.filter((d) => d.b === ti && d.ev).forEach((d) => { ll += BETA * d.x - Math.log(s); directOps += risk.length; });
  }
  const events = ROWS.filter((d) => d.b === t && d.ev);
  return { t, inRisk, s0, ll, sweepOps, directOps, events };
}

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The sweep over one stratum, latest time first, with the running risk-set sum and the work it saves. */
export function RiskSetSweep() {
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [n, setN] = useState(4);
  useEffect(() => {
    if (!playing) return;
    if (k >= TIMES.length) { setPlaying(false); return; }
    const id = setTimeout(() => setK(k + 1), 900);
    return () => clearTimeout(id);
  }, [playing, k]);
  const st = useMemo(() => stateAt(k), [k]);
  const N = Math.round(Math.pow(10, n));
  const direct = 0.3 * N * N / 2, sweep = 2 * N;

  const W = 640, L = 46, R = 112, top = 26, rh = 24, H = top + ROWS.length * rh + 40;
  const X = (time: number) => r2(L + (time / 60) * (W - L - R));
  const order = [...ROWS].sort((p, q) => q.b - p.b);
  return (
    <div className="sweep">
      <div className="sweep-grid">
        <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={k === 0 ? 'Ten patients before the sweep starts' : `The sweep at month ${st.t}: ${st.inRisk.length} patients at risk`}>
          {[0, 10, 20, 30, 40, 50, 60].map((m) => (
            <g key={m}><line x1={X(m)} x2={X(m)} y1={top - 6} y2={H - 34} className="grid" /><text x={X(m)} y={H - 18} textAnchor="middle">{m}</text></g>
          ))}
          <text x={L + (W - L - R) / 2} y={H - 2} textAnchor="middle" className="axis-title">Months</text>
          {order.map((d, i) => {
            const y = top + i * rh + rh / 2;
            const joined = d.b >= st.t, left = d.a >= st.t && k > 0;
            const cls = !joined ? 'waiting' : left ? 'left' : 'atrisk';
            return (
              <g key={d.id} className={`srow ${cls}`}>
                <text x={L - 8} y={y + 4} textAnchor="end" className="pid">{d.id}</text>
                <line x1={X(d.a)} x2={X(d.b)} y1={y} y2={y} className="life" />
                {d.a > 0 && <line x1={X(d.a)} x2={X(d.a)} y1={y - 5} y2={y + 5} className="entry" />}
                {d.ev ? <circle cx={X(d.b)} cy={y} r={5} className={`ev${st.events.includes(d) ? ' now' : ''}`} /> : <line x1={X(d.b)} x2={X(d.b)} y1={y - 6} y2={y + 6} className="cens" />}
                <rect x={W - R + 12} y={y - 5} width={r2(Math.max(3, (R - 40) * r(d) / 2.1))} height={10} rx={2} className="rbar" />
              </g>
            );
          })}
          <text x={W - R + 12} y={top - 10} className="pid">Risk score</text>
          {k > 0 && <line x1={X(st.t)} x2={X(st.t)} y1={top - 10} y2={H - 34} className="sweepline" />}
        </svg>
        <div className="sweep-panel">
          <div className="readout"><span className="v">{k === 0 ? '—' : st.t}</span><span className="k">Sweep at month</span></div>
          <div className="readout"><span className="v">{st.s0.toFixed(2)}</span><span className="k">S₀, the risk-set sum, over {st.inRisk.length} at risk</span></div>
          <div className="readout"><span className="v">{k === 0 ? '0' : st.ll.toFixed(3)}</span><span className="k">Log partial likelihood so far</span></div>
          <div className="readout"><span className="v">{st.sweepOps} <span className="vs">against</span> {st.directOps}</span><span className="k">Additions so far: sweep against re-summing each risk set</span></div>
          <div className="sweep-nav">
            <button className="btn secondary" type="button" onClick={() => { setPlaying(false); setK(Math.max(0, k - 1)); }} disabled={k === 0}>Back</button>
            <button className="btn primary" type="button" onClick={() => { if (k >= TIMES.length) setK(0); setPlaying(!playing); }}>{playing ? 'Pause' : k >= TIMES.length ? 'Replay' : 'Play'}</button>
            <button className="btn secondary" type="button" onClick={() => { setPlaying(false); setK(Math.min(TIMES.length, k + 1)); }} disabled={k >= TIMES.length}>Step</button>
          </div>
        </div>
      </div>
      <p className="fig-say sweep-say" aria-live="polite">
        {k === 0 ? 'The sweep starts at the latest exit time and moves to the earliest. Press Step or Play.'
          : st.events.length ? `At month ${st.t}, ${st.events.map((d) => d.id).join(' and ')} had the event: its share of the risk set is ${r(st.events[0]).toFixed(2)} ÷ ${st.s0.toFixed(2)}, read from the running sum without revisiting anyone.`
          : `At month ${st.t} nobody had the event; the rows leaving here simply join the running sum.`}
      </p>
      <div className="sweep-scale">
        <div className="slider"><label htmlFor="sw-n">Rows in a stratum</label><input id="sw-n" type="range" min="2" max="6" step="0.1" value={n} onChange={(e) => setN(+e.target.value)} /><output>{N.toLocaleString('en-US')}</output></div>
        <p>With 30% of rows having the event, re-summing every risk set takes about <b>{sci(direct)}</b> additions per pass; the sweep takes about <b>{sci(sweep)}</b>, {sci(direct / sweep)} times fewer.</p>
      </div>
    </div>
  );
}
