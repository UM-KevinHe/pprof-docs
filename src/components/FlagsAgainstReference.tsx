'use client';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Seg } from './Seg';
import { fixed } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';
import { ESTIMATE, LIMITS, ROWS } from '@/lib/tests200';

type Test = keyof typeof LIMITS;
const TESTS: { value: Test; label: string }[] = [
  { value: 'exact', label: 'Exact' }, { value: 'score', label: 'Score' },
  { value: 'wald', label: 'Wald' }, { value: 'clustered', label: 'Clustered score' },
];
/** Each test's name in a sentence. */
const NAME: Record<Test, string> = { exact: 'exact', score: 'score', wald: 'Wald', clustered: 'clustered score' };
const N = ESTIMATE.length;
/** Providers from the lowest effect to the highest. */
const ORDER = ESTIMATE.map((_, i) => i).sort((a, b) => ESTIMATE[a] - ESTIMATE[b]);
/** The references of the packages' tests: the median effect, and the effects' mean weighted by records. */
const MEDIAN = (ESTIMATE[ORDER[N / 2 - 1]] + ESTIMATE[ORDER[N / 2]]) / 2;
const MEAN = ESTIMATE.reduce((s, g, i) => s + ROWS[i] * g, 0) / ROWS.reduce((s, r) => s + r, 0);
/** The slider moves the reference in steps of 0.01 from the median, up to 1 either way. */
const STEP = 0.01, REACH = 100;
const Y_LO = -3.5, Y_HI = 1;
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Two hundred providers' limits for their effects, and the flags each test gives against a movable reference. */
export function FlagsAgainstReference() {
  const [test, setTest] = useState<Test>('exact');
  const [k, setK] = useState(0);
  const [atMean, setAtMean] = useState(false);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const g0 = atMean ? MEAN : MEDIAN + k * STEP;
  const L = LIMITS[test];
  const flag = useMemo(() => ESTIMATE.map((_, i) => (g0 < L.lower[i] ? 1 : g0 > L.upper[i] ? -1 : 0)), [g0, L]);
  const above = flag.filter((f) => f === 1).length, below = flag.filter((f) => f === -1).length;
  const off = useMemo(() => L.lower.filter((v) => v < Y_LO).length, [L]);
  const endless = useMemo(() => L.lower.filter((v) => v === -Infinity).length, [L]);
  const which = atMean ? 'the mean' : k === 0 ? 'the median' : '';

  const narrow = W < 560, H = narrow ? 280 : 320, M = { l: 36, r: 12, t: 12, b: 30 };
  const pitch = (W - M.l - M.r) / N;
  const X = (rank: number) => r2(M.l + (rank + 0.5) * pitch);
  const Y = (v: number) => r2(M.t + (1 - (Math.min(Y_HI, Math.max(Y_LO, v)) - Y_LO) / (Y_HI - Y_LO)) * (H - M.t - M.b));
  const kFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), y = ((ev.clientY - b.top) * H) / b.height;
    const v = Y_LO + (1 - (y - M.t) / (H - M.t - M.b)) * (Y_HI - Y_LO);
    return Math.max(-REACH, Math.min(REACH, Math.round((v - MEDIAN) / STEP)));
  };
  const move = (next: number) => { setAtMean(false); setK(next); };
  const stroke = Math.max(1, Math.min(2, pitch * 0.55)), dot = narrow ? 1.5 : 1.9;
  const say = {
    exact: 'Exact limits are the effects at which neither mid-p tail of the provider’s count of readmissions falls below 2.5%.',
    score: 'Score limits are the effects at which (O − E)/√V, computed at that effect, lies within ±1.96.',
    wald: 'Wald limits are the estimate ± 1.96 standard errors, symmetric about it.',
    clustered: `Clustered limits sum each patient’s residuals first, and are wider for most providers. They put ${off} lower limits below the chart. The ${endless} with no end belong to providers whose readmissions come from four patients each: too few for the statistic to reach 1.96 at any lower effect.`,
  }[test];

  return (
    <div className="fa">
      <div className="fa-controls">
        <div className="toolbar"><Seg id="fa-test" label="Test" value={test} onChange={setTest} options={TESTS} /></div>
        <div className="fa-ref">
          <div className="slider"><label htmlFor="fa-g0">Reference effect, γ<sub>0</sub></label>
            <input id="fa-g0" type="range" min={-REACH} max={REACH} step={1} value={atMean ? Math.round((MEAN - MEDIAN) / STEP) : k}
              aria-valuetext={`reference effect ${fixed(g0, 3)}${which ? `, ${which}` : ''}`} onChange={(ev) => move(+ev.target.value)} />
            <output htmlFor="fa-g0">{fixed(g0, 3)}</output></div>
          <button type="button" className="btn secondary fa-btn" onClick={() => move(0)} disabled={!atMean && k === 0}>Median</button>
          <button type="button" className="btn secondary fa-btn" onClick={() => setAtMean(true)} disabled={atMean}>Mean</button>
        </div>
      </div>
      <div className="fa-legend">
        <span><i className="sw above" />Flagged above</span>
        <span><i className="sw below" />Flagged below</span>
        <span><i className="sw none" />Not different</span>
        <span><i className="sw ref" />Reference</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${N} providers' 95% limits from the ${NAME[test]} test, against a reference effect of ${fixed(g0, 3)}: ${above} flagged above, ${below} below, ${N - above - below} not different`}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); move(kFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) move(kFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
          {[-3, -2, -1, 0, 1].map((v) => <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="grid" />
            <text x={M.l - 6} y={Y(v) + 4} textAnchor="end">{v < 0 ? `−${-v}` : v}</text>
          </g>)}
          {ORDER.map((i, rank) => {
            const cls = flag[i] === 1 ? 'above' : flag[i] === -1 ? 'below' : 'none';
            const x = X(rank), lo = L.lower[i];
            return <g key={i} className={`fa-p ${cls}`}>
              <line x1={x} x2={x} y1={Y(lo)} y2={Y(L.upper[i])} strokeWidth={stroke} />
              {lo < Y_LO && <path d={`M${x} ${r2(Y(Y_LO) + 5)}l-3 -6h6z`} className="fa-off" />}
              <circle cx={x} cy={Y(ESTIMATE[i])} r={dot} />
            </g>;
          })}
          <line x1={M.l} x2={W - M.r} y1={Y(g0)} y2={Y(g0)} className="fa-ref-line" />
          <text x={W - M.r - 4} y={Y(g0) - 6} textAnchor="end" className="fa-note">γ₀ {fixed(g0, 3)}</text>
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 8} textAnchor="middle" className="axis-title">{narrow ? 'Providers, by their effect' : 'Providers, ordered by their effect; the vertical axis is the effect, on the log-odds scale'}</text>
        </svg>
      </div>
      <div className="fa-readouts">
        <div className="readout above"><span className="v">{above}</span><span className="k">Flagged above</span></div>
        <div className="readout below"><span className="v">{below}</span><span className="k">Flagged below</span></div>
        <div className="readout"><span className="v">{N - above - below}</span><span className="k">Not different</span></div>
      </div>
      <p className="fig-say fa-say" aria-live="polite">
        Against a reference effect of {fixed(g0, 3)}{which ? `, ${which} of the providers’ effects${atMean ? ' weighted by records' : ''}` : ''}, the {NAME[test]} test flags {above} providers above it and {below} below: those whose 95% limits lie wholly above or below the line.
        The other {N - above - below} have the reference inside their limits. {say}
      </p>
    </div>
  );
}
