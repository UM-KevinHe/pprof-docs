// @ts-nocheck
'use client';
// A typical facility's chance spread at any size, and where that size sits on the funnel. Ported from the documentation prototype with its drawing code intact; to be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { $, $$, S, T, bytes, clear, el, fmt, gauss, group, onResize, reducedMotion, rng, sci, segInit, segSet, sig, wid, widthOf } from '@/lib/island';

export function SizeSpread() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
const SW = root; let drawSW = function () {};
(function () {
  var slider = $('[data-swing-n]', SW), hist = $('[data-swing-hist]', SW), fun = $('[data-swing-funnel]', SW), p = 0.2;
  var toN = function (v) { return Math.round(5 * Math.pow(80, v / 1000)); };
  function sim(n) {
    var r = rng(99 + n), E = p * n, out = [];
    for (var k = 0; k < 600; k++) {
      var o = 0;
      if (n <= 120) { for (var j = 0; j < n; j++) if (r() < p) o++; }
      else o = Math.max(0, Math.round(E + Math.sqrt(n * p * (1 - p)) * gauss(r)));
      out.push(o / E);
    }
    return out.sort(function (a, b) { return a - b; });
  }
  function q(a, f) { var i = (a.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); }
  drawSW = function () {
    if (!SW.offsetParent) return;
    var n = toN(+slider.value), E = p * n, rs = sim(n), lo = q(rs, 0.025), hi = q(rs, 0.975);
    $('[data-swing-nout]', SW).textContent = n;
    slider.setAttribute('aria-valuetext', n + ' patients');
    $('[data-swing-readouts]', SW).innerHTML = '<div class="readout"><span class="v">' + (E < 10 ? E.toFixed(1) : Math.round(E)) + '</span><span class="k">Expected events</span></div><div class="readout"><span class="v">' + lo.toFixed(2) + ' to ' + hi.toFixed(2) + '</span><span class="k">Middle 95% of ratios</span></div>';
    var w = wid(hist), h = 230, m = { l: 14, r: 10, t: 10, b: 38 };
    hist.setAttribute('viewBox', '0 0 ' + w + ' ' + h); hist.style.height = h + 'px'; clear(hist);
    var X = function (v) { return m.l + v / 3 * (w - m.l - m.r); }, bins = 30, cnt = [];
    for (var b = 0; b < bins; b++) cnt.push(0);
    rs.forEach(function (v) { cnt[Math.min(bins - 1, Math.floor(v / 3 * bins))]++; });
    var mx = Math.max.apply(null, cnt), Y = function (c) { return h - m.b - c / mx * (h - m.t - m.b); };
    el('rect', { x: X(lo), y: m.t, width: Math.max(1, X(hi) - X(lo)), height: h - m.t - m.b, class: 'corridor' }, hist);
    cnt.forEach(function (c, k) { if (!c) return; var x0 = X(k * 3 / bins) + 1, x1 = X((k + 1) * 3 / bins) - 1; el('rect', { x: x0, y: Y(c), width: Math.max(1, x1 - x0), height: h - m.b - Y(c), rx: 1.5, style: 'fill:var(--steel)' }, hist); });
    el('line', { x1: X(1), x2: X(1), y1: m.t, y2: h - m.b, class: 'ref' }, hist);
    [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach(function (v) { T(hist, X(v), h - m.b + 18, String(v), { 'text-anchor': 'middle' }); });
    T(hist, m.l + (w - m.l - m.r) / 2, h - 3, 'Observed \u00f7 expected, 600 typical facilities', { 'text-anchor': 'middle', class: 'axis-title' });
    var w2 = wid(fun), h2 = 230, m2 = { l: 30, r: 12, t: 10, b: 38 };
    fun.setAttribute('viewBox', '0 0 ' + w2 + ' ' + h2); fun.style.height = h2 + 'px'; clear(fun);
    var X2 = function (e) { return m2.l + Math.log(e) / Math.log(80) * (w2 - m2.l - m2.r); }, Y2 = function (v) { return m2.t + (1 - Math.min(Math.max(v, 0), 3) / 3) * (h2 - m2.t - m2.b); };
    [0, 1, 2, 3].forEach(function (v) { el('line', { x1: m2.l, x2: w2 - m2.r, y1: Y2(v), y2: Y2(v), class: 'grid' }, fun); T(fun, m2.l - 8, Y2(v) + 4, String(v), { 'text-anchor': 'end' }); });
    var U = [], D = [];
    for (var e = 1; e <= 80.01; e *= 1.05) { var s = 1.96 * Math.sqrt((1 - p) / e); U.push([X2(e), Y2(1 + s)]); D.push([X2(e), Y2(1 - s)]); }
    var path = function (a) { return a.map(function (q2, i) { return (i ? 'L' : 'M') + q2[0].toFixed(1) + ' ' + q2[1].toFixed(1); }).join(''); };
    el('path', { d: path(U) + D.slice().reverse().map(function (q2) { return 'L' + q2[0].toFixed(1) + ' ' + q2[1].toFixed(1); }).join('') + 'Z', class: 'corridor' }, fun);
    el('path', { d: path(U), class: 'limit' }, fun); el('path', { d: path(D), class: 'limit' }, fun);
    el('line', { x1: m2.l, x2: w2 - m2.r, y1: Y2(1), y2: Y2(1), class: 'ref' }, fun);
    [1, 2, 5, 10, 20, 50, 80].forEach(function (v) { T(fun, X2(v), h2 - m2.b + 18, String(v), { 'text-anchor': 'middle' }); });
    T(fun, m2.l + (w2 - m2.l - m2.r) / 2, h2 - 3, 'Expected events', { 'text-anchor': 'middle', class: 'axis-title' });
    var xe = X2(Math.max(1, E));
    el('line', { x1: xe, x2: xe, y1: m2.t, y2: h2 - m2.b }, fun).setAttribute('style', 'stroke:var(--hl);stroke-width:3');
    el('line', { x1: xe, x2: xe, y1: Y2(hi), y2: Y2(lo) }, fun).setAttribute('style', 'stroke:var(--ink);stroke-width:2');
    [hi, lo].forEach(function (v) { el('line', { x1: xe - 6, x2: xe + 6, y1: Y2(v), y2: Y2(v) }, fun).setAttribute('style', 'stroke:var(--ink);stroke-width:2'); });
  };
  slider.addEventListener('input', drawSW);
})();


    drawSW();
    return onResize(drawSW);
  }, []);
  return (
    <div ref={ref} data-swing>
      <div className="toolbar">
        <div className="slider" style={{ flex: 1, maxWidth: 460 }}><label htmlFor="swing-n">Patients</label><input id="swing-n" type="range" min="0" max="1000" step="1" defaultValue="525" data-swing-n /><output data-swing-nout /></div>
        <span className="spacer" />
        <div className="readouts" data-swing-readouts />
      </div>
      <div className="swing-grid">
        <svg className="chart" data-swing-hist role="img" aria-label="Distribution of the ratio for a typical facility of the chosen size" />
        <svg className="chart" data-swing-funnel role="img" aria-label="Where this size sits on the funnel" />
      </div>
    </div>
  );
}
