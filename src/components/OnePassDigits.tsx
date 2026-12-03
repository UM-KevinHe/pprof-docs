'use client';
import { useMemo, useState } from 'react';
import { gauss, rng } from '@/lib/draw';
import { fixed, path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';

const N = 100, K_MAX = 9;
// The draws are rounded to six decimals and the shifts to eight digits: Math.log, Math.cos and Math.pow may differ in
// their last bit between JavaScript engines, and these sums magnify any difference, so the page's render and the
// browser's would disagree. From here on only additions and multiplications are used, which every engine rounds alike.
const Z = (() => { const r = rng(1975); return Array.from({ length: N }, () => Math.round(gauss(r) * 1e6) / 1e6); })();
const shiftAt = (k: number) => Number((10 ** k).toPrecision(8));

/** Neumaier's compensated sum: the reference, accurate to about one rounding of the result. */
function neumaier(xs: number[]): number {
  let sum = 0, c = 0;
  for (const x of xs) { const t = sum + x; c += Math.abs(sum) >= Math.abs(x) ? (sum - t) + x : (x - t) + sum; sum = t; }
  return sum + c;
}
/** One provider's within sum of squares for values shift + z, three ways, in this browser's IEEE doubles. */
function sums(shift: number) {
  const x = Z.map((z) => shift + z);
  let s = 0, s2 = 0;
  for (const v of x) { s += v; s2 += v * v; }
  const mean = s / N;
  const onePass = s2 - N * (mean * mean);
  let twoPass = 0;
  for (const v of x) twoPass += (v - mean) * (v - mean);
  const refMean = neumaier(x) / N;
  const reference = neumaier(x.map((v) => (v - refMean) * (v - refMean)));
  return { onePass, twoPass, reference };
}
const digits = (v: number, ref: number) => (v === ref ? 16 : Math.max(0, Math.min(16, -Math.log10(Math.abs(v - ref) / ref))));
const power = (k: number) => {
  const e = Math.floor(k + 1e-9), m = 10 ** (k - e);
  const sup = String(e).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('');
  return e === 0 ? fixed(m, 1) : `${fixed(m, 1)} × 10${sup}`;
};

/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** How many digits of a within sum of squares survive the one-pass formula as the values move away from zero. */
export function OnePassDigits() {
  const [k, setK] = useState(4);
  const [box, W] = useWidth<HTMLDivElement>();
  const curve = useMemo(() => Array.from({ length: 181 }, (_, i) => {
    const kk = (K_MAX * i) / 180, r = sums(shiftAt(kk));
    return { k: kk, one: digits(r.onePass, r.reference), two: digits(r.twoPass, r.reference) };
  }), []);
  const now = sums(shiftAt(k)), dOne = digits(now.onePass, now.reference), dTwo = digits(now.twoPass, now.reference);
  const H = W < 520 ? 230 : 250, M = { l: 30, r: 14, t: 14, b: 40 };
  const X = (v: number) => r2(M.l + (v / K_MAX) * (W - M.l - M.r));
  const Y = (d: number) => r2(M.t + ((16 - d) / 16) * (H - M.t - M.b));
  const show = (v: number) => (v === 0 ? '0' : v.toPrecision(12).replace('-', '−'));

  return (
    <div className="op">
      <div className="op-controls">
        <div className="slider"><label htmlFor="op-k">Values near</label><input id="op-k" type="range" min="0" max={K_MAX} step="0.05" value={k} onChange={(ev) => setK(+ev.target.value)} /><output htmlFor="op-k">{power(k)}</output></div>
      </div>
      <div className="op-legend"><span><i className="sw one" />One pass: Σx² − n x̄²</span><span><i className="sw two" />Two passes: Σ(x − x̄)²</span></div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`Values near ${power(k)}: the one-pass formula keeps ${fixed(dOne, 0)} digits, the two-pass formula ${fixed(dTwo, 0)}`}>
          {[0, 4, 8, 12, 16].map((d) => <line key={d} x1={M.l} x2={W - M.r} y1={Y(d)} y2={Y(d)} className="grid" />)}
          {[0, 4, 8, 12, 16].map((d) => <text key={d} x={M.l - 7} y={Y(d) + 4} textAnchor="end">{d}</text>)}
          {Array.from({ length: K_MAX + 1 }, (_, e) => e).filter((e) => W >= 520 || e % 3 === 0).map((e) => <text key={e} x={X(e)} y={H - M.b + 18} textAnchor="middle">{e === 0 ? '1' : `10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[e]}`}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Where the values sit, with a spread of 1 (log scale)</text>
          <path d={path(curve.map((c) => [X(c.k), Y(c.two)] as [number, number]))} className="op-two" />
          <path d={path(curve.map((c) => [X(c.k), Y(c.one)] as [number, number]))} className="op-one" />
          <line x1={X(k)} x2={X(k)} y1={M.t} y2={H - M.b} className="op-cursor" />
          <circle cx={X(k)} cy={Y(dOne)} r={4.5} className="op-dot" />
        </svg>
      </div>
      <div className="op-readouts">
        <div className="readout"><span className="v">{fixed(dOne, 0)}</span><span className="k">Digits, one pass</span></div>
        <div className="readout"><span className="v">{fixed(dTwo, 0)}</span><span className="k">Digits, two passes</span></div>
      </div>
      <p className="fig-say op-say" aria-live="polite">
        For 100 values near {power(k)} with a spread of 1, the within sum of squares is {show(now.reference)}. Two passes give {show(now.twoPass)};
        one pass gives {show(now.onePass)}{k >= 1
          ? `, subtracting two numbers near ${power(2 * k + 2)} that agree in their first ${Math.round(2 * k)} digits.`
          : '; with values this close to zero nothing cancels.'}
      </p>
    </div>
  );
}
