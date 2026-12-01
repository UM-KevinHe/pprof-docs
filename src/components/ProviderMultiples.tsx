// @ts-nocheck
'use client';
// Four facilities sharing one slope, with their own intercepts. Ported from the documentation prototype with its drawing code intact; to be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { $, $$, S, T, bytes, clear, el, fmt, gauss, group, onResize, reducedMotion, rng, sci, segInit, segSet, sig, wid, widthOf } from '@/lib/island';

export function ProviderMultiples() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
const MUL = root;
function drawMultiples() {
  if (!MUL || !MUL.offsetParent) return;
  MUL.innerHTML = '';
  var gam = [-0.9, -0.35, 0.25, 0.85], med = -0.05, beta = 1.3, r = rng(31);
  gam.forEach(function (g, i) {
    var fig = document.createElement('figure');
    var s = el('svg', { viewBox: '0 0 160 110', role: 'img', 'aria-label': 'Facility ' + (i + 1) + ' curve' }, fig);
    var X = function (x) { return 8 + (x + 3) / 6 * 144; }, Y = function (p) { return 8 + (1 - p) * 88; };
    S('line', { x1: 8, x2: 152, y1: 96.5, y2: 96.5 }, 'stroke:var(--plate-line)', s);
    for (var k = 0; k < 12; k++) { var x = -2.6 + 5.2 * r(), p = 1 / (1 + Math.exp(-(g + beta * x))); var y = r() < p ? 1 : 0; S('circle', { cx: X(x).toFixed(1), cy: y ? 10 : 94, r: 2.8 }, 'fill:var(--ink);opacity:.45', s); }
    var dm = '', dg = '';
    for (var q = 0; q <= 60; q++) { var xx = -3 + q / 10; dm += (q ? 'L' : 'M') + X(xx).toFixed(1) + ' ' + Y(1 / (1 + Math.exp(-(med + beta * xx)))).toFixed(1); dg += (q ? 'L' : 'M') + X(xx).toFixed(1) + ' ' + Y(1 / (1 + Math.exp(-(g + beta * xx)))).toFixed(1); }
    S('path', { d: dm, fill: 'none' }, 'stroke:var(--steel);stroke-width:1.6;stroke-dasharray:4 3', s);
    S('path', { d: dg, fill: 'none' }, 'stroke:var(--petrol);stroke-width:2.6', s);
    var cap = document.createElement('figcaption');
    cap.innerHTML = 'Facility ' + (i + 1) + ', \u03b3<sub>' + (i + 1) + '</sub> = ' + fmt(g, 2);
    fig.appendChild(cap); MUL.appendChild(fig);
  });
}


    drawMultiples();
    return onResize(drawMultiples);
  }, []);
  return <div className="multiples" ref={ref} data-multiples />;
}
