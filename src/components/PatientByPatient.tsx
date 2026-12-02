'use client';
import { useMemo, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Seg } from './Seg';
import { useWidth } from '@/lib/useWidth';

type Preset = 'equal' | 'mixed' | 'sick' | 'custom';
/** Three facilities of eight patients, each expecting 1.6 readmissions at a typical facility. */
const PRESETS: Record<Exclude<Preset, 'custom'>, number[]> = {
  equal: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2],
  mixed: [0.05, 0.08, 0.1, 0.12, 0.18, 0.25, 0.32, 0.5],
  sick: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.9],
};
const MAX_PATIENTS = 12, RISK_MIN = 0.01, RISK_MAX = 0.95, AT_LEAST = 4;
const pct = (v: number) => `${Math.round(100 * v)}%`;
const pct1 = (v: number) => (v >= 0.0995 ? `${Math.round(100 * v)}%` : `${(100 * v).toFixed(1)}%`);

/** The distribution of the count after each patient: dist[j][k] = P(k readmissions among the first j patients). */
function distributions(risks: number[]): number[][] {
  const out: number[][] = [[1]];
  risks.forEach((p, j) => {
    const prev = out[j], next = new Array<number>(j + 2).fill(0);
    for (let k = 0; k <= j; k++) { next[k] += prev[k] * (1 - p); next[k + 1] += prev[k] * p; }
    out.push(next);
  });
  return out;
}

/** A small facility's readmission count, built one patient at a time from each patient's own risk. */
export function PatientByPatient() {
  const [risks, setRisks] = useState<number[]>(PRESETS.mixed);
  const [preset, setPreset] = useState<Preset>('mixed');
  const [included, setIncluded] = useState(PRESETS.mixed.length);
  const [drag, setDrag] = useState<number | null>(null);
  const [box, W] = useWidth<HTMLDivElement>();
  const n = risks.length, j = Math.min(included, n);
  const dists = useMemo(() => distributions(risks), [risks]);
  const cur = dists[j], prev = j > 0 ? dists[j - 1] : null;
  const expected = risks.slice(0, j).reduce((s, v) => s + v, 0);
  const tail = cur.slice(AT_LEAST).reduce((s, v) => s + v, 0);

  const choosePreset = (p: Preset) => { if (p === 'custom') return; setPreset(p); setRisks(PRESETS[p]); setIncluded(PRESETS[p].length); };
  const resize = (by: number) => {
    const m = Math.max(1, Math.min(MAX_PATIENTS, n + by));
    if (m === n) return;
    setPreset('custom');
    setRisks(by > 0 ? [...risks, 0.2] : risks.slice(0, m));
    setIncluded(m);
  };
  const setRisk = (i: number, r: number) => {
    setPreset('custom');
    setRisks(risks.map((v, k) => (k === i ? Math.max(RISK_MIN, Math.min(RISK_MAX, Math.round(100 * r) / 100)) : v)));
  };

  // the patients
  const wide = W >= 640, gap = wide ? 24 : 0;
  const WP = wide ? Math.round((W - gap) * 0.46) : W, WD = wide ? W - gap - WP : W;
  const HP = 210, MP = { l: 40, r: 8, t: 22, b: 34 };
  const slot = (WP - MP.l - MP.r) / n, barW = Math.min(26, slot * 0.62);
  const XP = (i: number) => MP.l + (i + 0.5) * slot;
  const YP = (r: number) => MP.t + (1 - r) * (HP - MP.t - MP.b);
  const fromPointer = (ev: ReactPointerEvent<SVGSVGElement>) => {
    const box2 = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - box2.left) * WP) / box2.width, y = ((ev.clientY - box2.top) * HP) / box2.height;
    return { i: Math.max(0, Math.min(n - 1, Math.floor((x - MP.l) / slot))), r: 1 - (y - MP.t) / (HP - MP.t - MP.b) };
  };
  const onKey = (i: number) => (ev: KeyboardEvent<SVGCircleElement>) => {
    const step = ev.key === 'ArrowUp' || ev.key === 'ArrowRight' ? 0.01 : ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' ? -0.01 : 0;
    if (step) { ev.preventDefault(); setRisk(i, risks[i] + step); }
  };

  // the distribution
  const HD = 210, MD = { l: 36, r: 8, t: 22, b: 34 };
  const bins = n + 1, slotD = (WD - MD.l - MD.r) / bins, bw = Math.min(30, slotD * 0.7);
  const XD = (k: number) => MD.l + (k + 0.5) * slotD;
  const top = Math.max(0.05, ...cur, ...(prev ?? [])) * 1.12;
  const YD = (v: number) => MD.t + (1 - v / top) * (HD - MD.t - MD.b);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].filter((t) => t <= top);

  const r = j > 0 ? risks[j - 1] : 0;
  let say = j === 0
    ? 'With no patients counted yet, zero readmissions is certain. Move the slider to add patients one at a time.'
    : `Patient ${j} has a ${pct(r)} risk. Each count keeps ${pct(1 - r)} of its old probability, for patient ${j} not readmitted, and gains ${pct(r)} of the probability of one fewer, for patient ${j} readmitted.`;
  if (j === n && n > 0) say += ` With all ${n} patients in, this is the exact distribution of the facility's readmissions when it is typical: ${expected.toFixed(2)} expected, and a ${pct1(tail)} chance of ${AT_LEAST} or more.`;

  return (
    <div className="pbp">
      <div className="pbp-controls">
        <div className="toolbar"><Seg id="pbp-preset" label="Patients" value={preset} onChange={choosePreset} options={[{ value: 'equal', label: 'All at 20%' }, { value: 'mixed', label: 'Mixed' }, { value: 'sick', label: 'One very sick' }]} /></div>
        <div className="pbp-size">
          <button type="button" className="btn secondary" onClick={() => resize(-1)} disabled={n <= 1} aria-label="Remove a patient">−</button>
          <span>{n} patients</span>
          <button type="button" className="btn secondary" onClick={() => resize(1)} disabled={n >= MAX_PATIENTS} aria-label="Add a patient">+</button>
        </div>
        <div className="slider"><label htmlFor="pbp-j">Patients counted</label><input id="pbp-j" type="range" min="0" max={n} step="1" value={j} aria-valuetext={`${j} of ${n} patients`} onChange={(ev) => setIncluded(+ev.target.value)} /><output>{j} of {n}</output></div>
      </div>
      <div ref={box} className={`pbp-panels${wide ? ' wide' : ''}`}>
        <svg className="chart" viewBox={`0 0 ${WP} ${HP}`} style={{ height: HP }} role="group" aria-label="Each patient's risk of readmission at a typical facility; drag a handle to change it"
          onPointerDown={(ev) => { const { i, r: rr } = fromPointer(ev); ev.currentTarget.setPointerCapture(ev.pointerId); setDrag(i); setRisk(i, rr); }}
          onPointerMove={(ev) => { if (drag !== null && ev.currentTarget.hasPointerCapture(ev.pointerId)) setRisk(drag, fromPointer(ev).r); }}
          onPointerUp={() => setDrag(null)}>
          <text x={MP.l} y={12} className="pbp-title">Each patient&rsquo;s risk</text>
          {[0, 0.5, 1].map((t) => <g key={t}><line x1={MP.l} x2={WP - MP.r} y1={YP(t)} y2={YP(t)} className="grid" /><text x={MP.l - 6} y={YP(t) + 4} textAnchor="end">{pct(t)}</text></g>)}
          {risks.map((p, i) => {
            const state = i < j - 1 ? 'in' : i === j - 1 ? 'now' : 'out';
            return (
              <g key={i} className={`pbp-patient ${state}`}>
                <rect x={XP(i) - barW / 2} y={YP(p)} width={barW} height={Math.max(0, YP(0) - YP(p))} rx={2} />
                {slot >= 22 && <text x={XP(i)} y={YP(p) - 10} textAnchor="middle" className="pbp-risk">{pct(p)}</text>}
                <circle cx={XP(i)} cy={YP(p)} r={6} className="pbp-handle" tabIndex={0} role="slider" aria-label={`Patient ${i + 1}'s risk`}
                  aria-valuemin={1} aria-valuemax={95} aria-valuenow={Math.round(100 * p)} aria-valuetext={pct(p)} onKeyDown={onKey(i)} />
                <text x={XP(i)} y={HP - MP.b + 16} textAnchor="middle">{i + 1}</text>
              </g>
            );
          })}
          <text x={MP.l + (WP - MP.l - MP.r) / 2} y={HP - 3} textAnchor="middle" className="axis-title">Patient</text>
        </svg>
        <svg className="chart" viewBox={`0 0 ${WD} ${HD}`} style={{ height: HD }} role="img"
          aria-label={`The distribution of readmissions among the first ${j} patients; chance of none ${pct1(cur[0])}`}>
          <text x={MD.l} y={12} className="pbp-title">Chance of each count, first {j} {j === 1 ? 'patient' : 'patients'}</text>
          {yTicks.map((t) => <g key={t}><line x1={MD.l} x2={WD - MD.r} y1={YD(t)} y2={YD(t)} className="grid" /><text x={MD.l - 6} y={YD(t) + 4} textAnchor="end">{pct(t)}</text></g>)}
          {cur.map((v, k) => <rect key={`c${k}`} x={XD(k) - bw / 2} y={YD(v)} width={bw} height={Math.max(0, YD(0) - YD(v))} rx={2} className={`pbp-bar${k >= AT_LEAST ? ' tail' : ''}`} />)}
          {prev && prev.map((v, k) => <rect key={`p${k}`} x={XD(k) - bw / 2} y={YD(v)} width={bw} height={Math.max(0, YD(0) - YD(v))} className="pbp-prev" />)}
          {cur.map((v, k) => v >= 0.01 && slotD >= 22 && <text key={`t${k}`} x={XD(k)} y={YD(v) - 5} textAnchor="middle" className="pbp-val">{pct(v)}</text>)}
          {cur.map((_, k) => <text key={`x${k}`} x={XD(k)} y={HD - MD.b + 16} textAnchor="middle">{k}</text>)}
          <text x={MD.l + (WD - MD.l - MD.r) / 2} y={HD - 3} textAnchor="middle" className="axis-title">Readmissions</text>
        </svg>
      </div>
      <div className="pbp-legend"><span><i className="sw now" />Distribution so far</span>{prev && <span><i className="sw prev" />Before patient {j}</span>}<span><i className="sw tail" />{AT_LEAST} or more</span></div>
      <div className="pbp-readouts">
        <div className="readout"><span className="v">{expected.toFixed(2)}</span><span className="k">Expected readmissions</span></div>
        <div className="readout"><span className="v">{pct1(cur[0])}</span><span className="k">Chance of none</span></div>
        <div className="readout"><span className="v">{pct1(tail)}</span><span className="k">Chance of {AT_LEAST} or more</span></div>
      </div>
      <p className="fig-say pbp-say" aria-live="polite">{say}</p>
    </div>
  );
}
