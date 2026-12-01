// @ts-nocheck
'use client';
// One facility's patients: expected probabilities, observed outcomes, and their ratio. Ported from the documentation prototype with its drawing code intact; to be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { $, $$, S, T, bytes, clear, el, fmt, gauss, group, onResize, reducedMotion, rng, sci, segInit, segSet, sig, wid, widthOf } from '@/lib/island';

export function ObservedExpected() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
const SR = root; let drawSR = function () {};
(function () {
  var r = rng(17), N = 16, pts = [], g0 = -1.6, beta = 1.2;
  for (var i = 0; i < N; i++) pts.push({ x: -1.8 + 3.6 * r(), u: r() });
  pts.sort(function (a, b) { return a.x - b.x; });
  var mix = $('[data-sr-mix]', SR), eff = $('[data-sr-eff]', SR), svg = $('[data-sr-svg]', SR);
  drawSR = function () {
    if (!SR.offsetParent) return;
    var c = +mix.value, d = +eff.value, w = wid(svg), h = w < 520 ? 230 : 260, m = { l: 40, r: 8, t: 8, b: 30 };
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.style.height = h + 'px'; clear(svg);
    var top = m.t + 26, Y = function (p) { return top + (1 - p) * (h - m.b - top); }, cw = (w - m.l - m.r) / N;
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { el('line', { x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v), class: 'grid' }, svg); T(svg, m.l - 8, Y(v) + 4, String(v), { 'text-anchor': 'end' }); });
    var E = 0, O = 0, sq = Math.min(13, cw * 0.55);
    pts.forEach(function (p, j) {
      var x = p.x + c, pt = sig(g0 + beta * x), pf = sig(g0 + d + beta * x), y = p.u < pf ? 1 : 0, cx = m.l + j * cw + cw / 2;
      E += pt; O += y;
      el('rect', { x: cx - cw * 0.3, y: Y(pt), width: cw * 0.6, height: Y(0) - Y(pt), rx: 2, style: 'fill:var(--steel);opacity:.6' }, svg);
      el('rect', { x: cx - sq / 2, y: m.t + 4, width: sq, height: sq, rx: 2, style: y ? 'fill:var(--petrol)' : 'fill:none;stroke:var(--plate-line);stroke-width:1.5' }, svg);
    });
    T(svg, m.l, h - 8, 'Patients, ordered by risk score', { class: 'axis-title' });
    var R = O / E;
    $('[data-sr-readouts]', SR).innerHTML = '<div class="readout"><span class="v">' + O + '</span><span class="k">Observed</span></div><div class="readout"><span class="v">' + E.toFixed(1) + '</span><span class="k">Expected</span></div><div class="readout"><span class="v">' + R.toFixed(2) + '</span><span class="k">Ratio</span></div>';
    $('[data-sr-say]', SR).textContent = 'This facility had ' + O + ' readmissions where a typical facility would expect ' + E.toFixed(1) + ': a ratio of ' + R.toFixed(2) + '.';
    $('[data-sr-mixout]', SR).textContent = c < -0.25 ? 'healthier' : c > 0.25 ? 'sicker' : 'average';
    $('[data-sr-effout]', SR).textContent = '\u03b3 \u2212 \u03b3\u0303 = ' + fmt(d, 2);
  };
  mix.addEventListener('input', drawSR); eff.addEventListener('input', drawSR);
})();


    drawSR();
    return onResize(drawSR);
  }, []);
  return (
    <div ref={ref} data-sr>
      <div className="lab">
        <div><svg className="chart" data-sr-svg role="img" aria-label="One facility's patients: expected probabilities and observed outcomes" /></div>
        <div className="controls">
          <div className="slider"><label htmlFor="sr-mix">Case mix</label><input id="sr-mix" type="range" min="-1" max="1.5" step="0.01" defaultValue="0" data-sr-mix /><output data-sr-mixout>average</output></div>
          <div className="slider"><label htmlFor="sr-eff">Facility</label><input id="sr-eff" type="range" min="-1" max="1" step="0.01" defaultValue="0.35" data-sr-eff /><output data-sr-effout /></div>
          <div className="readouts" data-sr-readouts />
          <p className="small" data-sr-say style={{ margin: 0, color: 'var(--ink)', fontSize: 14.5, lineHeight: 1.5 }} />
        </div>
      </div>
    </div>
  );
}
