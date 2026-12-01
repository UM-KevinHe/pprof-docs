// @ts-nocheck
'use client';
// The logistic curve lab: sliders, the log-likelihood and an animated Newton fit. Ported from the documentation prototype with its drawing code intact; to be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { $, $$, S, T, bytes, clear, el, fmt, gauss, group, onResize, reducedMotion, rng, sci, segInit, segSet, sig, wid, widthOf } from '@/lib/island';

const EQ = '<math display="block"><mi>p</mi><mo>=</mo><mfrac><mn>1</mn><mrow><mn>1</mn><mo>+</mo><msup><mi>e</mi><mrow><mo>−</mo><mo>(</mo><mn class="live-term" data-lab-b0txt>0.00</mn><mo>+</mo><mn class="live-term" data-lab-b1txt>1.00</mn><mi>x</mi><mo>)</mo></mrow></msup></mrow></mfrac></math>';

export function LogisticLab() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
    const cleanup = [];
const LAB = root;
(function () {
  var r = rng(7), data = [];
  for (var i = 0; i < 40; i++) { var x = -2.7 + 5.4 * r(), p = 1 / (1 + Math.exp(-(-0.4 + 1.35 * x))); data.push({ x: x, y: r() < p ? 1 : 0, j: (i % 3) * 0.018 }); }
  var s0 = $('[data-lab-b0]', LAB), s1 = $('[data-lab-b1]', LAB), svg = $('[data-lab-svg]', LAB), st = { b0: 0, b1: 1, scale: 'p', busy: false, best: null };
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function ll(b0, b1) { var s = 0; data.forEach(function (d) { var p = sig(b0 + b1 * d.x); p = Math.min(1 - 1e-12, Math.max(1e-12, p)); s += d.y ? Math.log(p) : Math.log(1 - p); }); return s; }
  var W, H, M, X, Y, curve;
  function build() {
    W = widthOf(svg); H = W < 520 ? 290 : 340; M = { l: W < 520 ? 40 : 52, r: 12, t: 16, b: 40 };
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px'; clear(svg);
    X = function (x) { return M.l + (x + 3) / 6 * (W - M.l - M.r); };
    var lo = st.scale === 'p' ? -0.06 : -6, hi = st.scale === 'p' ? 1.06 : 6;
    Y = function (v) { return M.t + (hi - v) / (hi - lo) * (H - M.t - M.b); };
    (st.scale === 'p' ? [0, .25, .5, .75, 1] : [-6, -4, -2, 0, 2, 4, 6]).forEach(function (v) {
      el('line', { x1: M.l, x2: W - M.r, y1: Y(v), y2: Y(v), class: 'grid' }, svg);
      T(svg, M.l - 8, Y(v) + 4, st.scale === 'p' ? v.toFixed(2).replace(/0$/, '') : fmt(v, 0), { 'text-anchor': 'end' });
    });
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (v) { T(svg, X(v), H - 20, fmt(v, 0), { 'text-anchor': 'middle' }); });
    T(svg, M.l + (W - M.l - M.r) / 2, H - 3, 'Risk score x', { 'text-anchor': 'middle', class: 'axis-title' });
    var yt = T(svg, 0, 0, st.scale === 'p' ? 'Probability of readmission' : 'Log-odds of readmission', { class: 'axis-title', 'text-anchor': 'middle', transform: 'translate(11 ' + (M.t + (H - M.t - M.b) / 2) + ') rotate(-90)' });
    yt.setAttribute('dy', '0.3em');
    if (st.scale === 'logit') el('line', { x1: M.l, x2: W - M.r, y1: Y(0), y2: Y(0), class: 'ref' }, svg);
    data.forEach(function (d) {
      if (st.scale === 'p') S('circle', { cx: X(d.x), cy: Y(d.y ? 1 - d.j : d.j), r: 5 }, 'fill:var(--ink);opacity:.55', svg);
      else S('line', { x1: X(d.x), x2: X(d.x), y1: d.y ? M.t : H - M.b, y2: d.y ? M.t + 10 : H - M.b - 10 }, 'stroke:var(--ink);stroke-width:2;opacity:.55', svg);
    });
    if (st.scale === 'logit') { T(svg, W - M.r - 4, M.t + 22, 'readmitted', { 'text-anchor': 'end', style: 'font-size:11.5px' }); T(svg, W - M.r - 4, H - M.b - 14, 'not readmitted', { 'text-anchor': 'end', style: 'font-size:11.5px' }); }
    curve = S('path', { fill: 'none' }, 'stroke:var(--petrol);stroke-width:3;stroke-linecap:round', svg);
    paint();
  }
  function paint() {
    var d = '';
    for (var k = 0; k <= 120; k++) {
      var x = -3 + k / 20, z = st.b0 + st.b1 * x, v = st.scale === 'p' ? sig(z) : Math.max(-6.4, Math.min(6.4, z));
      d += (k ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(v).toFixed(1);
    }
    curve.setAttribute('d', d);
    $('[data-lab-b0out]', LAB).textContent = fmt(st.b0, 2); $('[data-lab-b1out]', LAB).textContent = fmt(st.b1, 2);
    $('[data-lab-b0txt]', LAB).textContent = fmt(st.b0, 2); $('[data-lab-b1txt]', LAB).textContent = fmt(st.b1, 2);
    $('[data-lab-ll]', LAB).textContent = fmt(ll(st.b0, st.b1), 2);
    $('[data-lab-best]', LAB).textContent = st.best === null ? 'Larger is better. The best possible appears after you press Fit.' : 'Maximum: ' + fmt(st.best, 2) + (Math.abs(ll(st.b0, st.b1) - st.best) < 0.005 ? ', and you are on it' : '');
  }
  function setB(b0, b1) { st.b0 = b0; st.b1 = b1; s0.value = Math.max(-3, Math.min(3, b0)); s1.value = Math.max(-1, Math.min(4, b1)); paint(); }
  s0.addEventListener('input', function () { st.b0 = +s0.value; paint(); });
  s1.addEventListener('input', function () { st.b1 = +s1.value; paint(); });
  function newtonStep(b0, b1) {
    var g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
    data.forEach(function (d) { var p = sig(b0 + b1 * d.x), w = p * (1 - p); g0 += d.y - p; g1 += (d.y - p) * d.x; h00 += w; h01 += w * d.x; h11 += w * d.x * d.x; });
    var det = h00 * h11 - h01 * h01, d0 = (h11 * g0 - h01 * g1) / det, d1 = (-h01 * g0 + h00 * g1) / det, t = 1, l0 = ll(b0, b1);
    while (ll(b0 + t * d0, b1 + t * d1) < l0 - 1e-12 && t > 1e-3) t /= 2;
    return { b0: b0 + t * d0, b1: b1 + t * d1, size: Math.abs(t * d0) + Math.abs(t * d1), halved: t < 1 };
  }
  var body = $('[data-lab-log] tbody', LAB);
  function row(k, b0, b1, note) {
    var tr = document.createElement('tr'); tr.className = 'new';
    tr.innerHTML = '<td>' + k + '</td><td>' + fmt(b0, 3) + '</td><td>' + fmt(b1, 3) + '</td><td>' + fmt(ll(b0, b1), 3) + (note ? '<span class="visually-hidden"> ' + note + '</span>' : '') + '</td>';
    $$('tr.new', body).forEach(function (t) { t.className = ''; });
    body.appendChild(tr);
  }
  $('[data-lab-fit]', LAB).addEventListener('click', function () {
    if (st.busy) return; st.busy = true; body.innerHTML = '';
    var b0 = st.b0, b1 = st.b1, k = 0; row(0, b0, b1);
    (function next() {
      var s = newtonStep(b0, b1); b0 = s.b0; b1 = s.b1; k++;
      setB(b0, b1); row(k, b0, b1, s.halved ? 'step halved' : '');
      if (s.size > 1e-7 && k < 12) setTimeout(next, reducedMotion() ? 0 : 520);
      else { st.best = ll(b0, b1); st.busy = false; paint(); }
    })();
  });
  $('[data-lab-reset]', LAB).addEventListener('click', function () { if (st.busy) return; body.innerHTML = ''; setB(0, 1); });
  segInit($('[data-lab-scale]', LAB), function (v) { st.scale = v; build(); });
  build();
  cleanup.push(onResize(build));
})();


    return () => cleanup.forEach((f) => f());
  }, []);
  return (
    <div ref={ref} data-lab>
      <div className="lab">
        <div>
          <div className="toolbar">
            <div className="field">
              <span id="scale-label">Scale</span>
              <div className="seg quiet" role="group" aria-labelledby="scale-label" data-lab-scale>
                <button type="button" data-value="p" aria-pressed="true">Probability</button>
                <button type="button" data-value="logit" aria-pressed="false">Log-odds</button>
              </div>
            </div>
          </div>
          <svg className="chart" data-lab-svg role="img" aria-label="Patients and a logistic curve" />
        </div>
        <div className="controls">
          <div className="eqlive" dangerouslySetInnerHTML={{ __html: EQ }} />
          <div className="slider"><label htmlFor="b0">β<sub>0</sub></label><input id="b0" type="range" min="-3" max="3" step="0.01" defaultValue="0" data-lab-b0 /><output data-lab-b0out>0.00</output></div>
          <div className="slider"><label htmlFor="b1">β<sub>1</sub></label><input id="b1" type="range" min="-1" max="4" step="0.01" defaultValue="1" data-lab-b1 /><output data-lab-b1out>1.00</output></div>
          <div className="ll">Log-likelihood ℓ<span className="v" data-lab-ll>−</span><span className="best" data-lab-best /></div>
          <div className="row">
            <button className="btn primary" type="button" style={{ height: 36, fontSize: 14 }} data-lab-fit>Fit with Newton&rsquo;s method</button>
            <button className="btn secondary" type="button" style={{ height: 36, fontSize: 14 }} data-lab-reset>Reset</button>
          </div>
          <table className="iterlog" data-lab-log aria-label="Newton iterations">
            <thead><tr><th scope="col">Step</th><th scope="col">β₀</th><th scope="col">β₁</th><th scope="col">ℓ</th></tr></thead>
            <tbody />
          </table>
        </div>
      </div>
    </div>
  );
}
