// @ts-nocheck
'use client';
// The information matrix and what SerBIN saves, as the number of providers grows. Ported from the documentation prototype with its drawing code intact; to be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { $, $$, S, T, bytes, clear, el, fmt, gauss, group, onResize, reducedMotion, rng, sci, segInit, segSet, sig, wid, widthOf } from '@/lib/island';

export function ArrowheadCost({ m = 7000, id = 'm' }: { m?: number; id?: string }) {
  const ref = useRef(null);
  useEffect(() => {
    const fig = ref.current; if (!fig) return;

  var svg = $('svg.matrix', fig), slider = $('[data-m-slider]', fig), p = 8;
  var base = 200000, toM = function (v) { return Math.round(5 * Math.pow(base, v / 1000)); };
  slider.value = Math.round(1000 * Math.log(+fig.dataset.m / 5) / Math.log(base));
  function bar(b) { return Math.max(2, Math.min(100, (Math.log10(b) - 2) / 11 * 100)) + '%'; }
  var moved = false;
  function draw() {
    var m = moved ? toM(+slider.value) : +fig.dataset.m, n = 150 * m;
    $('[data-m-out]', fig).textContent = group(m);
    slider.setAttribute('aria-valuetext', group(m) + ' providers');
    var dm = (m + p) * (m + p) * 8, sm = (m * (1 + p) + p * p) * 8;
    var form = n * (p + 1) * (p + 1), dw = form + Math.pow(m + p, 3) / 3, sw = form + p * p * p / 3 + m * p;
    $('[data-dense-mem]', fig).textContent = bytes(dm); $('[data-serbin-mem]', fig).textContent = bytes(sm);
    $('[data-dense-bar]', fig).style.width = bar(dm); $('[data-serbin-bar]', fig).style.width = bar(sm);
    var ratio = dw / sw;
    $('[data-cost-ratio]', fig).textContent = ratio < 1.5
      ? 'With so few providers the two cost about the same. Drag m to the right: the dense cost grows with the cube of m, SerBIN\u2019s only linearly.'
      : 'One dense Newton step needs about ' + sci(dw) + ' multiplications; SerBIN needs ' + sci(sw) + ', ' + (ratio > 1e5 ? sci(ratio) : group(ratio)) + ' times fewer, for the same exact step.';
    clear(svg);
    var pad = 10, A = 280, total = m + p, bw = Math.max(18, A * p / total), inner = A - bw, gap = 2;
    S('rect', { x: pad, y: pad, width: A, height: A, rx: 4 }, 'fill:var(--paper);stroke:var(--plate-line)', svg);
    if (m <= 48) {
      var c = inner / m;
      for (var i = 0; i < m; i++) S('rect', { x: pad + i * c + (c > 6 ? 1 : 0), y: pad + i * c + (c > 6 ? 1 : 0), width: Math.max(1.2, c - (c > 6 ? 2 : 0)), height: Math.max(1.2, c - (c > 6 ? 2 : 0)), rx: c > 8 ? 1.5 : 0, class: 'H' }, null, svg);
    } else {
      S('line', { x1: pad + 1.5, y1: pad + 1.5, x2: pad + inner - 1.5, y2: pad + inner - 1.5 }, 'stroke:var(--petrol);stroke-width:' + (m < 400 ? 4 : 3) + ';stroke-linecap:round', svg);
    }
    S('rect', { x: pad + inner + gap, y: pad, width: bw - gap, height: inner - gap, rx: 2, class: 'B' }, null, svg);
    S('rect', { x: pad, y: pad + inner + gap, width: inner - gap, height: bw - gap, rx: 2, class: 'B' }, null, svg);
    S('rect', { x: pad + inner + gap, y: pad + inner + gap, width: bw - gap, height: bw - gap, rx: 2, class: 'C' }, null, svg);
    var lab = function (x, y, t, cls) { var e = T(svg, x, y, t, { 'text-anchor': 'middle', class: cls || '' }); return e; };
    lab(pad + inner * .62, pad + inner * .42, 'H');
    lab(pad + inner * .8, pad + inner * .2, '0', '').setAttribute('style', 'fill:var(--steel);font-style:normal');
    lab(pad + inner * .2, pad + inner * .8, '0', '').setAttribute('style', 'fill:var(--steel);font-style:normal');
    if (bw >= 18) {
      lab(pad + inner + bw / 2 + 1, pad + inner / 2 + 5, 'B', 'lbl-on-dark');
      lab(pad + inner / 2, pad + inner + bw / 2 + 6, 'B\u1d40', 'lbl-on-dark');
      lab(pad + inner + bw / 2 + 1, pad + inner + bw / 2 + 6, 'C', 'lbl-on-dark');
    }
  }
  slider.addEventListener('input', function () { moved = true; draw(); });
  draw();

  }, []);
  return (
    <div ref={ref} data-arrowhead data-m={m}>
      <div className="arrowhead">
        <svg className="matrix" viewBox="0 0 300 300" role="img" aria-label="Structure of the information matrix" />
        <div className="cost">
          <div className="slider"><label htmlFor={id}><i>m</i></label><input id={id} type="range" min="0" max="1000" step="1" data-m-slider /><output data-m-out /></div>
          <p className="small" style={{ margin: '-6px 0 0' }}>Providers, with <i>p</i> = 8 risk factors and 150 records per provider.</p>
          <div className="cost-row"><span className="k">Dense information matrix</span><span className="v" data-dense-mem /><span className="bar"><i data-dense-bar /></span></div>
          <div className="cost-row serbin"><span className="k">What SerBIN keeps</span><span className="v" data-serbin-mem /><span className="bar"><i data-serbin-bar /></span></div>
          <p className="cost-ratio" data-cost-ratio />
        </div>
      </div>
    </div>
  );
}
