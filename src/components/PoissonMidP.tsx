'use client';
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Seg } from './Seg';
import { sci } from '@/lib/draw';
import { fixed } from '@/lib/figures';
import {
  EXACT_LOWEST, MIDP_LOWEST, exactTest, midpTest, poissonPmf, poissonTails, type Flag, type Method, type PoissonTest,
} from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';

const O_MAX = 50;
const fmtP = (p: number) => (p >= 0.001 ? p.toPrecision(3) : sci(p));
const tone = (f: Flag) => (f > 0 ? 'above' : f < 0 ? 'below' : '');
const verdict = (r: PoissonTest) =>
  r.flag > 0 ? 'flags it above the reference' : r.flag < 0 ? 'flags it below the reference' : 'does not flag it';

/** One provider's count against its expected mean: the Poisson distribution, the observed count and each test's tail. */
export function PoissonMidP() {
  const [e, setE] = useState(3);
  const [obs, setObs] = useState(7);
  const [method, setMethod] = useState<Method>('midp');
  const [box, W] = useWidth<HTMLDivElement>();

  const t = useMemo(() => poissonTails(e, obs), [e, obs]);
  const ex = exactTest(e, obs, t), mid = midpTest(e, obs, t);
  const shown = method === 'midp' ? mid : ex;
  const dir = shown.up ? 'up' : 'down';

  const sd = Math.sqrt(e);
  const lo = Math.max(0, Math.min(obs - 2, Math.floor(e - 4.5 * sd) - 1));
  const hi = Math.max(obs + 2, Math.ceil(e + 4.5 * sd) + 2);
  const f = useMemo(() => poissonPmf(e, hi), [e, hi]);
  const H = W < 520 ? 270 : 310, M = { l: 12, r: 12, t: 30, b: 52 };
  const span = hi - lo + 1, bw = (W - M.l - M.r) / span, base = H - M.b;
  const top = Math.max(...f.slice(lo, hi + 1)) * 1.08;
  const X = (k: number) => M.l + (k - lo + 0.5) * bw;
  const Y = (v: number) => M.t + (1 - v / top) * (base - M.t);
  const every = Math.max(1, Math.ceil(span / Math.max(4, Math.floor((W - M.l - M.r) / 32))));
  const ticks = Array.from({ length: span }, (_, i) => lo + i).filter((k) => k % every === 0 && Math.abs(X(k) - X(obs)) >= 26);
  const xe = X(e), eRight = xe > W - 120;
  // The shaded tail's probability, labelled over the observed bar: doubled, it is the p-value.
  const tail = (shown.up ? t.above : t.below) + (method === 'midp' ? t.mass / 2 : t.mass);
  const noteX = Math.max(M.l + 64, Math.min(W - M.r - 64, X(obs)));
  const noteY = Math.max(M.t + 14, Y(f[obs]) - 10);

  const pick = (ev: ReactPointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - r.left) * W) / r.width;
    setObs(Math.max(0, Math.min(O_MAX, Math.round(lo + (x - M.l) / bw - 0.5))));
  };

  let say = ex.flag === mid.flag
    ? `${ex.flag === 0 ? 'Neither test flags this provider' : `Both tests flag this provider ${ex.flag > 0 ? 'above' : 'below'} the reference`} at the 95% level (exact p = ${fmtP(ex.p)}, mid-p ${fmtP(mid.p)}).`
    : `At the 95% level the exact test ${verdict(ex)} (p = ${fmtP(ex.p)}), and the mid-p test ${verdict(mid)} (p = ${fmtP(mid.p)}).`;
  say += ` The exact test counts the observed count's own probability, P(X = ${obs}) = ${fmtP(t.mass)}, in full in its tail; the mid-p test counts half of it in each tail.`;
  if (obs === 0 && ex.flag === 0) {
    say += e <= MIDP_LOWEST
      ? ` With this few expected events not even zero is unusual enough: neither test can flag anyone below the reference until E exceeds ${fixed(MIDP_LOWEST, 1)} for the mid-p test, or ${fixed(EXACT_LOWEST, 1)} for the exact test.`
      : ` The exact test cannot flag anyone below the reference until E exceeds ${fixed(EXACT_LOWEST, 1)}.`;
  }

  return (
    <div className="pm">
      <div className="pm-controls">
        <div className="slider"><label htmlFor="pm-e">Expected</label><input id="pm-e" type="range" min="0.5" max="25" step="0.1" value={e} onChange={(ev) => setE(+ev.target.value)} /><output htmlFor="pm-e">{fixed(e, 1)}</output></div>
        <div className="slider"><label htmlFor="pm-o">Observed</label><input id="pm-o" type="range" min="0" max={O_MAX} step="1" value={obs} onChange={(ev) => setObs(+ev.target.value)} /><output htmlFor="pm-o">{obs}</output></div>
        <div className="toolbar"><Seg id="pm-test" label="Tail" value={method} onChange={setMethod} options={[{ value: 'midp', label: 'Mid-p' }, { value: 'exact', label: 'Exact' }]} /></div>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Poisson distribution with mean ${fixed(e, 1)}; observed ${obs}; exact p ${fmtP(ex.p)}, mid-p ${fmtP(mid.p)}`}
          onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); pick(ev); }}
          onPointerMove={(ev) => { if (ev.currentTarget.hasPointerCapture(ev.pointerId)) pick(ev); }}>
          {[0.5, 1].map((s) => <line key={s} x1={M.l} x2={W - M.r} y1={Y((s * top) / 1.08)} y2={Y((s * top) / 1.08)} className="grid" />)}
          {f.slice(lo, hi + 1).map((v, i) => {
            const k = lo + i, x = X(k) - bw * 0.36, w = Math.max(1, bw * 0.72), y = Y(v), h = Math.max(0, base - y);
            if (k !== obs) {
              const inTail = shown.up ? k > obs : k < obs;
              return <rect key={k} x={x} y={y} width={w} height={h} rx={1.5} className={`pm-bar ${inTail ? dir : 'body'}`} />;
            }
            const share = method === 'midp' ? 0.5 : 1;
            return (
              <g key={k}>
                <rect x={x} y={base - h * share} width={w} height={h * share} className={`pm-bar ${dir}`} />
                {share < 1 && <rect x={x} y={y} width={w} height={h * (1 - share)} className="pm-half" />}
                <rect x={x} y={y} width={w} height={h} className="pm-obs" />
              </g>
            );
          })}
          <line x1={xe} x2={xe} y1={M.t - 12} y2={base} className="pm-expected" />
          <text x={eRight ? xe - 6 : xe + 6} y={M.t - 14} textAnchor={eRight ? 'end' : 'start'} className="pm-note">Expected {fixed(e, 1)}</text>
          <line x1={M.l} x2={W - M.r} y1={base} y2={base} className="pm-axis" />
          <text x={noteX} y={noteY} textAnchor="middle" className={`pm-tailnote ${dir}`}>{shown.up ? 'Upper' : 'Lower'} tail {fmtP(tail)}</text>
          <path d={`M${X(obs)} ${base + 4}l7 11h-14z`} className="pm-handle" />
          {ticks.map((k) => <text key={k} x={X(k)} y={base + 32} textAnchor="middle">{k}</text>)}
          <text x={X(obs)} y={base + 32} textAnchor="middle" className="pm-label">{obs}</text>
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Events, if the provider is at the national rate</text>
        </svg>
      </div>
      <div className="pm-readouts">
        <div className="readout"><span className="v">{fixed(obs / e, 2)}</span><span className="k">Ratio O/E</span></div>
        <div className={`readout ${tone(ex.flag)}`}><span className="v">{fmtP(ex.p)}</span><span className="k">Exact p</span></div>
        <div className={`readout ${tone(mid.flag)}`}><span className="v">{fmtP(mid.p)}</span><span className="k">Mid-p p</span></div>
        <div className={`readout ${tone(mid.flag)}`}><span className="v">{mid.z > 0 ? '+' : ''}{fixed(mid.z, 2)}</span><span className="k">Mid-p z</span></div>
      </div>
      <p className="fig-say pm-say" aria-live="polite">{say}</p>
    </div>
  );
}
