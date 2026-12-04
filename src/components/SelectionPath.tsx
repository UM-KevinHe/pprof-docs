'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { BETA, CV, LAMBDA, NAMES, TRUTH } from '@/lib/penalized200';
import { Seg } from './Seg';
import { useWidth } from '@/lib/useWidth';

type Design = keyof typeof CV;
const LAST = LAMBDA.length - 1;
const LOG_HI = Math.log(LAMBDA[0]), LOG_LO = Math.log(LAMBDA[LAST]);
const B_LO = -0.5, B_HI = 0.6;
/** The deviance axis is shared by both designs, so that switching shows how much higher and wider the other is. */
const D_LO = Math.min(...(Object.keys(CV) as Design[]).flatMap((d) => CV[d].mean.map((m, i) => m - CV[d].se[i]))) - 0.004;
const D_HI = Math.max(...(Object.keys(CV) as Design[]).flatMap((d) => CV[d].mean.map((m, i) => m + CV[d].se[i]))) + 0.004;
const D_TICKS = Array.from({ length: 12 }, (_, i) => Math.round((Math.ceil(D_LO * 50) / 50 + i * 0.02) * 100) / 100).filter((v) => v <= D_HI);
const L_TICKS: [number, string][] = [[0.05, '0.05'], [0.01, '0.01'], [0.001, '0.001'], [1e-4, '10⁻⁴'], [1e-5, '10⁻⁵']];
const DESIGN: Record<Design, { label: string; short: string; say: string }> = {
  within: { label: 'Folds within providers (R)', short: 'Within providers (R)', say: 'folds that split every provider’s patients, as R pprof forms them' },
  whole: { label: 'Whole providers held out (Python)', short: 'Whole providers (Python)', say: 'folds of whole providers, as pprof_py forms them' },
};
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
/** A penalty for reading: three significant digits, in powers of ten below 0.001. */
const lam = (v: number) => {
  if (v >= 0.001) return v.toPrecision(3);
  const e = Math.floor(Math.log10(v));
  return `${(v / 10 ** e).toFixed(2)} × 10${String(e).split('').map((c) => SUP[c]).join('')}`;
};
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** A lasso path and its cross-validation: which risk factors each penalty keeps, and which penalty each design picks. */
export function SelectionPath() {
  const [design, setDesign] = useState<Design>('within');
  const [k, setK] = useState(CV.within.se1);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const cv = CV[design], other = CV[design === 'within' ? 'whole' : 'within'];
  const selected = NAMES.filter((_, j) => BETA[j][k] !== 0);

  const narrow = W < 560;
  const M = { l: 44, r: narrow ? 46 : 58, t: 30 };
  const H1 = narrow ? 170 : 200, base1 = M.t + H1, top2 = base1 + 44, H2 = narrow ? 130 : 150, base2 = top2 + H2, H = base2 + 44;
  const right = W - M.r;
  const X = (i: number) => r2(M.l + ((LOG_HI - Math.log(LAMBDA[i])) / (LOG_HI - LOG_LO)) * (right - M.l));
  const XL = (v: number) => r2(M.l + ((LOG_HI - Math.log(v)) / (LOG_HI - LOG_LO)) * (right - M.l));
  const CY = (v: number) => r2(M.t + ((B_HI - v) / (B_HI - B_LO)) * H1);
  const DY = (v: number) => r2(top2 + ((D_HI - v) / (D_HI - D_LO)) * H2);

  // Each path in runs of one sign: copper above zero, petrol below, steel while the risk factor is out.
  const runs = BETA.flatMap((b) => {
    const cls = (i: number) => (b[i] > 0 || (b[i] === 0 && b[i + 1] > 0) ? 'pos' : b[i] < 0 || (b[i] === 0 && b[i + 1] < 0) ? 'neg' : 'zero');
    const out: { cls: string; pts: [number, number][] }[] = [];
    for (let i = 0; i < LAST; i++) {
      const c = cls(i), seg: [number, number][] = [[X(i), CY(b[i])], [X(i + 1), CY(b[i + 1])]];
      const last = out[out.length - 1];
      if (last && last.cls === c) last.pts.push(seg[1]); else out.push({ cls: c, pts: seg });
    }
    return out;
  });
  // Labels at the right end, spread so that the paths that end near zero do not overprint.
  const ends = NAMES.map((name, j) => ({ name, y: CY(BETA[j][LAST]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 11);
  const band = `${path(cv.mean.map((m, i) => [X(i), DY(m + cv.se[i])] as [number, number]))}L${cv.mean.map((m, i) => `${X(LAST - i)} ${DY(cv.mean[LAST - i] - cv.se[LAST - i])}`).join('L')}Z`;

  const kFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return Math.max(0, Math.min(LAST, Math.round(((x - M.l) / (right - M.l)) * LAST)));
  };
  const ticks = narrow ? L_TICKS.slice(1) : L_TICKS;
  const z = (cv.mean[k] - cv.mean[cv.min]) / cv.se[cv.min];
  const real = selected.filter((n) => TRUTH[NAMES.indexOf(n)] !== 0), spurious = selected.filter((n) => TRUTH[NAMES.indexOf(n)] === 0);
  const missed = NAMES.filter((n, j) => TRUTH[j] !== 0 && !selected.includes(n));
  const choice = k === cv.min ? ', where the cross-validated deviance is lowest' : k === cv.se1 ? ', the largest penalty within one standard error of the lowest cross-validated deviance' : '';
  const keeps = selected.length === 0
    ? 'the penalty keeps every risk factor out, and only the providers’ effects are fitted'
    : `the model keeps ${list(selected)}` + (spurious.length === 0 && missed.length === 0
      ? `: exactly the ${WORD[real.length]} with real effects`
      : (spurious.length ? `, though ${list(spurious)} ${spurious.length > 1 ? 'have' : 'has'} no real effect` : '')
        + (missed.length ? `, and leaves out ${list(missed)}, which ${spurious.length ? (missed.length > 1 ? 'do' : 'does')
          : missed.length > 1 ? 'have real effects' : 'has a real effect'}` : ''));

  return (
    <div className="sx">
      <div className="sx-controls">
        <Seg id="sx-design" label="Cross-validation" value={design} onChange={(d: Design) => { setDesign(d); setK(CV[d].se1); }}
          options={(Object.keys(DESIGN) as Design[]).map((d) => ({ value: d, label: narrow ? DESIGN[d].short : DESIGN[d].label }))} />
        <div className="slider"><label htmlFor="sx-k">Penalty λ</label>
          <input id="sx-k" type="range" min={0} max={LAST} step={1} value={k} aria-valuetext={`lambda ${lam(LAMBDA[k])}, ${selected.length} risk factors`}
            onChange={(ev) => setK(+ev.target.value)} />
          <output htmlFor="sx-k">{lam(LAMBDA[k])}</output></div>
        <div className="sx-jump">
          <button type="button" className="btn secondary" onClick={() => setK(cv.min)} aria-pressed={k === cv.min}>Minimum</button>
          <button type="button" className="btn secondary" onClick={() => setK(cv.se1)} aria-pressed={k === cv.se1}>One standard error</button>
        </div>
      </div>
      <div className="sx-legend">
        <span><i className="sw pos" />Positive coefficient</span><span><i className="sw neg" />Negative</span><span><i className="sw zero" />Left out</span>
        <span><i className="ring" />True value</span><span><i className="sw dev" />Deviance ± 1 standard error</span><span><i className="sw other" />The other design</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`At lambda ${lam(LAMBDA[k])} the model keeps ${selected.length ? selected.join(', ') : 'no risk factor'}; cross-validated deviance ${fixed(cv.mean[k], 4)} per record`}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setK(kFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setK(kFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
          <text x={M.l} y={M.t - 14} className="sx-panel">{narrow ? 'Coefficients along the path' : 'Each risk factor’s coefficient along the path'}</text>
          {(narrow ? [-0.4, 0, 0.4] : [-0.4, -0.2, 0, 0.2, 0.4]).map((v) => <g key={v}>
            <line x1={M.l} x2={right} y1={CY(v)} y2={CY(v)} className={v === 0 ? 'sx-zero' : 'grid'} />
            <text x={M.l - 6} y={CY(v) + 4} textAnchor="end">{v === 0 ? '0' : fixed(v, 1)}</text>
          </g>)}
          {[cv.min, cv.se1].flatMap((i) => [[M.t, base1], [top2, base2]].map(([a, b]) => <line key={`${i}-${a}`} x1={X(i)} x2={X(i)} y1={a} y2={b} className="sx-mark" />))}
          {runs.filter((r) => r.cls === 'zero').map((r, i) => <path key={`z${i}`} d={path(r.pts)} className="sx-path zero" />)}
          {runs.filter((r) => r.cls !== 'zero').map((r, i) => <path key={`c${i}`} d={path(r.pts)} className={`sx-path ${r.cls}`} />)}
          {TRUTH.map((t, j) => <circle key={j} cx={right} cy={CY(t)} r={4.5} className="sx-truth" />)}
          {ends.map((e) => <text key={e.name} x={right + 9} y={e.y + 4} className="sx-name">{e.name}</text>)}

          <text x={M.l} y={top2 - 14} className="sx-panel">{narrow ? 'Cross-validated deviance per record' : 'Cross-validated deviance per record, ± 1 standard error'}</text>
          {D_TICKS.map((v) => <g key={v}>
            <line x1={M.l} x2={right} y1={DY(v)} y2={DY(v)} className="grid" />
            <text x={M.l - 6} y={DY(v) + 4} textAnchor="end">{fixed(v, 2)}</text>
          </g>)}
          <path d={path(other.mean.map((m, i) => [X(i), DY(m)] as [number, number]))} className="sx-other" />
          <path d={band} className="sx-band" />
          <path d={path(cv.mean.map((m, i) => [X(i), DY(m)] as [number, number]))} className="sx-cv" />
          {[[M.t, base1], [top2, base2]].map(([a, b]) => <line key={a} x1={X(k)} x2={X(k)} y1={a} y2={b} className="sx-handle" />)}
          <text x={X(cv.min) + 5} y={top2 + 12} className="sx-note">{narrow ? 'min' : 'Minimum'}</text>
          <text x={X(cv.se1) - 5} y={top2 + 12} textAnchor="end" className="sx-note">{narrow ? '1 SE' : 'One SE'}</text>
          <circle cx={X(k)} cy={DY(cv.mean[k])} r={6} className="sx-knob" />
          {ticks.map(([v, label]) => <text key={label} x={XL(v)} y={base2 + 18} textAnchor="middle">{label}</text>)}
          <text x={M.l + (right - M.l) / 2} y={base2 + 37} textAnchor="middle" className="axis-title">{narrow ? 'Penalty λ, falling to the right' : 'Penalty λ, on a log scale, falling to the right'}</text>
        </svg>
      </div>
      <div className="sx-readouts">
        <div className="readout"><span className="v">{lam(LAMBDA[k])}</span><span className="k">Penalty λ</span></div>
        <div className="readout"><span className="v">{selected.length ? selected.join(', ') : 'none'}</span><span className="k">Risk factors kept</span></div>
        <div className="readout"><span className="v">{fixed(cv.mean[k], 4)} ± {fixed(cv.se[k], 4)}</span><span className="k">Cross-validated deviance per record</span></div>
      </div>
      <p className="fig-say sx-say" aria-live="polite">
        At λ = {lam(LAMBDA[k])}{choice}, {keeps}. With {DESIGN[design].say}, its cross-validated deviance is {fixed(cv.mean[k], 4)} per record{k === cv.min ? '' : <>, {z <= 1 ? 'within one standard error of' : `${fixed(z, 1)} standard errors above`} the lowest, at λ = {lam(LAMBDA[cv.min])}</>}.
      </p>
    </div>
  );
}
