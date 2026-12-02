'use client';
import { useMemo, useState } from 'react';
import { gauss, rng } from '@/lib/draw';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const RISK = 0.2, PROVIDERS = 1000, CRITICAL = 1.959964;

/** A gamma variate by Marsaglia and Tsang's method, boosted for shapes below 1. */
function gammaDraw(r: () => number, shape: number): number {
  if (shape < 1) return gammaDraw(r, shape + 1) * Math.pow(r(), 1 / shape);
  const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do { x = gauss(r); v = 1 + c * x; } while (v <= 0);
    v = v * v * v;
    const u = r();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
/**
 * Providers with no true difference: each patient has their own risk, drawn so that records average 20% and two
 * records of one patient correlate at rho; every record's outcome then follows the patient's risk.
 */
function simulate(recordsPerPatient: number, rho: number, patients: number) {
  const r = rng(2026), naive: number[] = [], robust: number[] = [];
  const total = rho > 0 ? 1 / rho - 1 : 0;
  for (let i = 0; i < PROVIDERS; i++) {
    let sum = 0, meat = 0;
    for (let k = 0; k < patients; k++) {
      let p = RISK;
      if (rho > 0) { const a = gammaDraw(r, RISK * total), b = gammaDraw(r, (1 - RISK) * total); p = a / (a + b); }
      let events = 0;
      for (let j = 0; j < recordsPerPatient; j++) if (r() < p) events++;
      const residual = events - RISK * recordsPerPatient;
      sum += residual; meat += residual * residual;
    }
    naive.push(sum / Math.sqrt(patients * recordsPerPatient * RISK * (1 - RISK)));
    robust.push(meat > 0 ? sum / Math.sqrt(meat) : 0);
  }
  const rate = (z: number[]) => z.filter((v) => Math.abs(v) > CRITICAL).length / z.length;
  return { naive, robust, naiveRate: rate(naive), robustRate: rate(robust) };
}

function Histogram({ z, rate, title }: { z: number[]; rate: number; title: string }) {
  const [box, w] = useWidth<HTMLDivElement>(400);
  const h = 210, m = { l: 12, r: 12, t: 10, b: 34 }, lo = -6, hi = 6, bins = 48;
  const X = (v: number) => m.l + ((v - lo) / (hi - lo)) * (w - m.l - m.r);
  const counts = new Array<number>(bins).fill(0);
  z.forEach((v) => { const k = Math.floor(((Math.max(lo, Math.min(hi - 1e-9, v)) - lo) / (hi - lo)) * bins); counts[k]++; });
  const width = (hi - lo) / bins, density = (v: number) => Math.exp(-0.5 * v * v) / Math.sqrt(2 * Math.PI);
  const top = Math.max(...counts, density(0) * z.length * width) * 1.08;
  const Y = (c: number) => h - m.b - (c / top) * (h - m.t - m.b);
  const curve = Array.from({ length: 121 }, (_, i) => { const v = lo + (i * (hi - lo)) / 120; return `${i ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(density(v) * z.length * width).toFixed(1)}`; }).join('');
  return (
    <div ref={box}>
      <p className="cf-head"><b>{title}</b> flags <span className={rate > 0.075 ? 'cf-bad' : 'cf-ok'}>{(100 * rate).toFixed(1)}%</span></p>
      <svg className="chart" viewBox={`0 0 ${w} ${h}`} style={{ height: h }} role="img" aria-label={`${title}: ${(100 * rate).toFixed(1)}% of providers flagged`}>
        <rect x={m.l} y={m.t} width={X(-CRITICAL) - m.l} height={h - m.t - m.b} className="cf-tail" />
        <rect x={X(CRITICAL)} y={m.t} width={w - m.r - X(CRITICAL)} height={h - m.t - m.b} className="cf-tail" />
        {counts.map((c, k) => c > 0 && <rect key={k} x={X(lo + k * width) + 0.5} y={Y(c)} width={Math.max(1, X(lo + (k + 1) * width) - X(lo + k * width) - 1)} height={h - m.b - Y(c)} className="cf-bar" />)}
        <path d={curve} className="cf-normal" />
        {[-4, -2, 0, 2, 4].map((v) => <text key={v} x={X(v)} y={h - m.b + 16} textAnchor="middle">{fixed(v, 0)}</text>)}
        <text x={m.l + (w - m.l - m.r) / 2} y={h - 3} textAnchor="middle" className="axis-title">z, for 1,000 providers with no true difference</text>
      </svg>
    </div>
  );
}

/** How often the naive and the patient-clustered score tests flag providers that are no different from the reference. */
export function ClusteredFlagRates() {
  const [records, setRecords] = useState(4);
  const [rho, setRho] = useState(0.3);
  const [patients, setPatients] = useState(40);
  const sim = useMemo(() => simulate(records, rho, patients), [records, rho, patients]);
  const effect = 1 + (records - 1) * rho;
  return (
    <div className="cf">
      <div className="cf-controls">
        <div className="slider"><label htmlFor="cf-r">Records per patient</label><input id="cf-r" type="range" min="1" max="8" step="1" value={records} onChange={(e) => setRecords(+e.target.value)} /><output>{records}</output></div>
        <div className="slider"><label htmlFor="cf-rho">Correlation</label><input id="cf-rho" type="range" min="0" max="0.6" step="0.05" value={rho} onChange={(e) => setRho(+e.target.value)} /><output>{fixed(rho, 2)}</output></div>
        <div className="slider"><label htmlFor="cf-p">Patients per provider</label><input id="cf-p" type="range" min="5" max="100" step="1" value={patients} onChange={(e) => setPatients(+e.target.value)} /><output>{patients}</output></div>
      </div>
      <div className="cf-grid">
        <Histogram z={sim.naive} rate={sim.naiveRate} title="Naive score test" />
        <Histogram z={sim.robust} rate={sim.robustRate} title="Patient-clustered score test" />
      </div>
      <p className="fig-say cf-say" aria-live="polite">
        Every provider here is no different from the reference, so a test at the 95% level should flag 5% of them.
        {effect > 1.0001
          ? ` The naive variance is too small by the design effect 1 + (${records} \u2212 1) \u00d7 ${fixed(rho, 2)} = ${fixed(effect, 2)}, and the naive test flags ${(100 * sim.naiveRate).toFixed(1)}%. Summing each patient's records first brings it to ${(100 * sim.robustRate).toFixed(1)}%${patients < 15 ? ', though with this few patients the sandwich itself is noisy' : ''}.`
          : ` With ${records === 1 ? 'one record per patient' : 'no correlation within patients'} the records are independent, and both tests are close to 5%${patients < 15 ? ', though with this few patients the clustered test is noisier' : ''}.`}
      </p>
    </div>
  );
}
