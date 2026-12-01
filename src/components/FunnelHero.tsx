// @ts-nocheck
'use client';
// The homepage instrument, ported from the prototype with its drawing code intact. To be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { clear, el, gauss, reducedMotion, rng, text, tri, width, circlePath } from '@/lib/draw';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
function S(tag, attrs, style, parent) { const e = el(tag, attrs, parent); if (style) e.setAttribute('style', style); return e; }
function T(parent, x, y, t, attrs) { return text(parent, x, y, t, attrs || {}); }
const widthOf = width;
function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function segInit(seg, onChange) { seg.addEventListener('click', (e) => { const b = e.target.closest('button[data-value]'); if (!b || b.getAttribute('aria-pressed') === 'true') return; segSet(seg, b.dataset.value); onChange(b.dataset.value); }); }
function segSet(seg, v) { $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === v))); }

export function FunnelHero() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
    const cleanup = [];
const F = { host: root };
(function () {
  var r = rng(20261130), N = 300, P = [];
  function poisson(l) {
    if (l > 40) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss(r)));
    var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1;
  }
  for (var i = 0; i < N; i++) {
    var E = Math.exp(Math.log(3) + r() * (Math.log(160) - Math.log(3)));
    var u = r(), R = u < 0.045 ? 1.6 : u < 0.09 ? 0.58 : Math.exp(gauss(r) * 0.05);
    var O = poisson(E * R);
    P.push({ id: i + 1, E: E, O: O, ratio: O / E });
  }
  var order = P.slice().sort(function (a, b) { return b.ratio - a.ratio || a.E - b.E; });
  order.forEach(function (p, k) { p.rank = k; p.lt = k < 30 ? 'top' : k >= N - 30 ? 'bottom' : ''; });
  var Z = { '95': 1.959964, '99.8': 3.090232 };
  function lim(E, z) { return [Math.max(0, (E - z * Math.sqrt(E) + (z * z - 1) / 6) / E), (E + z * Math.sqrt(E) + (z * z - 1) / 6) / E]; }
  F.view = 'ranked'; F.level = '95'; F.touched = false;
  function flag() {
    var z = Z[F.level];
    P.forEach(function (p) { var l = lim(p.E, z); p.st = p.ratio > l[1] ? 'above' : p.ratio < l[0] ? 'below' : 'nd'; });
  }
  flag();
  var svg = $('[data-funnel-svg]', root), tip = $('[data-funnel-tip]', root), W, H, M, sx, sy, gFun, gRank, nodes = [];
  function size(p) { return 2.3 + 0.42 * Math.sqrt(p.E); }
  function xFunnel(E) { return M.l + (Math.log(E) - Math.log(2.6)) / (Math.log(175) - Math.log(2.6)) * (W - M.l - M.r); }
  function xRank(k) { return M.l + 6 + k / (N - 1) * (W - M.l - M.r - 12); }
  function yOf(v) { return M.t + (1 - Math.min(v, 3.05) / 3.05) * (H - M.t - M.b); }
  function shape(p, view) {
    var x = 0, y = 0, s = size(p);
    if (view === 'ranked') {
      if (p.lt === 'top') return { d: tri(x, y, s + 1, true), c: 'pt hollow above' };
      if (p.lt === 'bottom') return { d: tri(x, y, s + 1, false), c: 'pt hollow below' };
      return { d: circlePath(x, y, s * .8), c: 'pt nd' };
    }
    if (p.st === 'above') return { d: tri(x, y, s + 1, true), c: 'pt above' };
    if (p.st === 'below') return { d: tri(x, y, s + 1, false), c: 'pt below' };
    return { d: circlePath(x, y, s * .8), c: 'pt nd' };
  }
  function build() {
    W = widthOf(svg); H = W < 560 ? 340 : Math.round(Math.min(460, Math.max(360, W * .36)));
    M = { l: W < 560 ? 40 : 54, r: 14, t: 14, b: 46 };
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px'; clear(svg);
    var grid = el('g', null, svg);
    [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach(function (v) {
      el('line', { x1: M.l, x2: W - M.r, y1: yOf(v), y2: yOf(v), class: 'grid' }, grid);
      if (v % 1 === 0 || W > 560) T(grid, M.l - 8, yOf(v) + 4, v.toFixed(v % 1 ? 1 : 0), { 'text-anchor': 'end' });
    });
    var yl = T(svg, 0, 0, 'Observed \u00f7 expected', { class: 'axis-title', transform: 'translate(12 ' + (M.t + (H - M.t - M.b) / 2) + ') rotate(-90)', 'text-anchor': 'middle' });
    yl.setAttribute('dy', '0.3em');
    gFun = el('g', null, svg); gFun.style.transition = 'opacity .5s';
    var zs = F.level === '95' ? ['95', '99.8'] : ['99.8', '95'];
    var up = '', lo = '', poly = [];
    for (var E = 2.6; E <= 175; E *= 1.04) poly.push([xFunnel(E), lim(E, Z[zs[0]])]);
    var dU = '', dL = '';
    poly.forEach(function (q, k) { dU += (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + yOf(q[1][1]).toFixed(1); dL += (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + yOf(q[1][0]).toFixed(1); });
    var back = poly.slice().reverse().map(function (q) { return 'L' + q[0].toFixed(1) + ' ' + yOf(q[1][0]).toFixed(1); }).join('');
    el('path', { d: dU + back + 'Z', class: 'corridor' }, gFun);
    el('path', { d: dU, class: 'limit' }, gFun); el('path', { d: dL, class: 'limit' }, gFun);
    var oU = '', oL = '';
    for (E = 2.6; E <= 175; E *= 1.04) { var l2 = lim(E, Z[zs[1]]), xx = xFunnel(E).toFixed(1); oU += (oU ? 'L' : 'M') + xx + ' ' + yOf(l2[1]).toFixed(1); oL += (oL ? 'L' : 'M') + xx + ' ' + yOf(l2[0]).toFixed(1); }
    el('path', { d: oU, class: 'limit outer' }, gFun); el('path', { d: oL, class: 'limit outer' }, gFun);
    var ax = el('g', { class: 'ax' }, gFun);
    el('line', { x1: M.l, x2: W - M.r, y1: H - M.b + .5, y2: H - M.b + .5 }, ax);
    [3, 5, 10, 20, 50, 100, 150].forEach(function (v) { if (W < 560 && (v === 5 || v === 150)) return; var x = xFunnel(v); el('line', { x1: x, x2: x, y1: H - M.b, y2: H - M.b + 5 }, ax); T(ax, x, H - M.b + 19, String(v), { 'text-anchor': 'middle' }); });
    T(gFun, M.l + (W - M.l - M.r) / 2, H - 8, 'Expected events (provider volume)', { class: 'axis-title', 'text-anchor': 'middle' });
    T(gFun, xFunnel(4.2) + 8, yOf(Math.min(2.9, lim(4.2, Z[zs[0]])[1])) + 16, (F.level === '95' ? '95%' : '99.8%') + ' limits', { 'text-anchor': 'start', style: 'fill:var(--petrol);font-weight:500' });
    gRank = el('g', null, svg); gRank.style.transition = 'opacity .5s';
    var ax2 = el('g', { class: 'ax' }, gRank);
    el('line', { x1: M.l, x2: W - M.r, y1: H - M.b + .5, y2: H - M.b + .5 }, ax2);
    [1, 50, 100, 150, 200, 250, 300].forEach(function (k) { if (W < 560 && (k === 50 || k === 250)) return; var x = xRank(k - 1); el('line', { x1: x, x2: x, y1: H - M.b, y2: H - M.b + 5 }, ax2); T(ax2, x, H - M.b + 19, String(k), { 'text-anchor': 'middle' }); });
    T(gRank, M.l + (W - M.l - M.r) / 2, H - 8, 'Rank by ratio, highest first', { class: 'axis-title', 'text-anchor': 'middle' });
    el('rect', { x: xRank(0) - 6, y: M.t, width: xRank(29) - xRank(0) + 12, height: H - M.t - M.b, rx: 4, style: 'fill:var(--copper-wash);opacity:.55' }, gRank);
    el('rect', { x: xRank(N - 30) - 6, y: M.t, width: xRank(N - 1) - xRank(N - 30) + 12, height: H - M.t - M.b, rx: 4, style: 'fill:var(--petrol-wash);opacity:.7' }, gRank);
    T(gRank, xRank(0), M.t + 14, 'Top tenth', { style: 'fill:var(--copper-ink);font-weight:500' });
    T(gRank, xRank(N - 1), H - M.b - 8, 'Bottom tenth', { 'text-anchor': 'end', style: 'fill:var(--petrol);font-weight:500' });
    el('line', { x1: M.l, x2: W - M.r, y1: yOf(1), y2: yOf(1), class: 'ref' }, svg);
    var pts = el('g', null, svg);
    nodes = [];
    P.slice().sort(function (a, b) { return b.E - a.E; }).forEach(function (p) {
      var n = el('path', null, pts); n.__p = p; nodes.push(n);
      p.x = F.view === 'ranked' ? xRank(p.rank) : xFunnel(p.E); p.y = yOf(p.ratio);
      n.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
    });
    paintPoints(); layers();
  }
  function layers() { gFun.style.opacity = F.view === 'funnel' ? 1 : 0; gRank.style.opacity = F.view === 'ranked' ? 1 : 0; }
  function paintPoints() { nodes.forEach(function (n) { var s = shape(n.__p, F.view); n.setAttribute('d', s.d); n.setAttribute('class', s.c); }); }
  function readouts() {
    var box = $('[data-funnel-readouts]', root), v = $('[data-funnel-verdict]', root);
    var small = P.filter(function (p) { return p.lt && p.E < 20; }).length;
    var a = P.filter(function (p) { return p.st === 'above'; }).length, b = P.filter(function (p) { return p.st === 'below'; }).length;
    var inside = P.filter(function (p) { return p.lt && p.st === 'nd'; }).length;
    if (F.view === 'ranked') {
      box.innerHTML = '<div class="readout"><span class="v">60</span><span class="k">Singled out</span></div><div class="readout"><span class="v">' + small + '</span><span class="k">Fewer than 20 expected</span></div>';
      v.innerHTML = 'A league table singles out the top and bottom tenth: <b>60 providers</b>. <b>' + small + ' of them</b> expect fewer than 20 events, where a few events either way swing the ratio. Switch to the funnel plot to see which differences are more than chance.';
    } else {
      box.innerHTML = '<div class="readout above"><span class="v">' + a + '</span><span class="k">\u25b2 Above</span></div><div class="readout below"><span class="v">' + b + '</span><span class="k">\u25bc Below</span></div><div class="readout"><span class="v">' + (N - a - b) + '</span><span class="k">Not different</span></div>';
      v.innerHTML = 'The test flags <b>' + (a + b) + ' providers</b>. <b>' + inside + ' of the league table\u2019s 60</b> sit inside the limits: their ratios look extreme, but no more than chance produces at their size.';
    }
  }
  var anim;
  function go(view) {
    F.view = view; segSet($('[data-funnel-view]', root), view);
    cancelAnimationFrame(anim);
    var from = nodes.map(function (n) { return n.__p.x; });
    var to = nodes.map(function (n) { return view === 'ranked' ? xRank(n.__p.rank) : xFunnel(n.__p.E); });
    paintPoints(); layers(); readouts();
    if (reducedMotion()) { nodes.forEach(function (n, i) { n.__p.x = to[i]; n.setAttribute('transform', 'translate(' + to[i].toFixed(1) + ' ' + n.__p.y.toFixed(1) + ')'); }); return; }
    var t0 = performance.now(), dur = 1000, spread = 380;
    (function frame(now) {
      var done = true;
      nodes.forEach(function (n, i) {
        var d = (n.__p.rank / (N - 1)) * spread, t = Math.min(1, Math.max(0, (now - t0 - d) / dur));
        if (t < 1) done = false;
        var x = from[i] + (to[i] - from[i]) * ease(t); n.__p.x = x;
        n.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + n.__p.y.toFixed(1) + ')');
      });
      if (!done) anim = requestAnimationFrame(frame);
    })(t0);
  }
  segInit($('[data-funnel-view]', root), function (v) { F.touched = true; go(v); });
  segInit($('[data-funnel-limits]', root), function (v) { F.touched = true; F.level = v; flag(); build(); readouts(); });
  var plotWrap = svg.parentNode;
  function nearest(evt) {
    var b = svg.getBoundingClientRect(), mx = (evt.clientX - b.left) * W / b.width, my = (evt.clientY - b.top) * H / b.height, best = null, bd = 196;
    nodes.forEach(function (n) { var p = n.__p, d = (p.x - mx) * (p.x - mx) + (p.y - my) * (p.y - my); if (d < bd) { bd = d; best = n; } });
    return best;
  }
  var hot;
  svg.addEventListener('pointermove', function (e) {
    var n = nearest(e);
    if (hot && hot !== n) hot.classList.remove('is-hot');
    hot = n;
    if (!n) { tip.classList.remove('on'); return; }
    n.classList.add('is-hot');
    var p = n.__p, st = F.view === 'ranked' ? (p.lt === 'top' ? 'In the top tenth of the league table' : p.lt === 'bottom' ? 'In the bottom tenth of the league table' : 'In the middle of the league table') : (p.st === 'above' ? 'Above the reference' : p.st === 'below' ? 'Below the reference' : 'Not different from the reference');
    tip.innerHTML = '<b>Provider ' + p.id + '</b><br>' + p.O + ' observed, ' + p.E.toFixed(1) + ' expected<br>Ratio ' + p.ratio.toFixed(2) + ', rank ' + (p.rank + 1) + ' of ' + N + '<br>' + st;
    var b = svg.getBoundingClientRect(), x = p.x * b.width / W, y = p.y * b.height / H;
    tip.style.left = Math.min(b.width - 230, Math.max(0, x + 12)) + 'px'; tip.style.top = Math.max(0, y - 86) + 'px';
    tip.classList.add('on');
  });
  svg.addEventListener('pointerleave', function () { tip.classList.remove('on'); if (hot) hot.classList.remove('is-hot'); });
  build(); readouts(); segSet($('[data-funnel-view]', root), F.view);
  if (!reducedMotion()) { const t0 = setTimeout(function () { if (!F.touched && F.view === 'ranked') go('funnel'); }, 1700); cleanup.push(() => clearTimeout(t0)); }
  let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 140); };
  window.addEventListener('resize', onResize);
  cleanup.push(() => window.removeEventListener('resize', onResize));
})();


    return () => cleanup.forEach((f) => f());
  }, []);
  return (
    <figure className="plate instrument" ref={ref} data-funnel>
      <div className="toolbar">
        <div className="field">
          <span id="view-label">View</span>
          <div className="seg quiet" role="group" aria-labelledby="view-label" data-funnel-view>
            <button type="button" data-value="ranked" aria-pressed="true">League table</button>
            <button type="button" data-value="funnel" aria-pressed="false">Funnel plot</button>
          </div>
        </div>
        <div className="field">
          <span id="limits-label">Limits</span>
          <div className="seg quiet" role="group" aria-labelledby="limits-label" data-funnel-limits>
            <button type="button" data-value="95" aria-pressed="true">95%</button>
            <button type="button" data-value="99.8" aria-pressed="false">99.8%</button>
          </div>
        </div>
        <span className="spacer" />
        <div className="readouts" aria-live="polite" data-funnel-readouts />
      </div>
      <div style={{ position: 'relative' }}>
        <svg className="chart" data-funnel-svg role="img" aria-label="Simulated providers shown as a league table or as a funnel plot" />
        <div className="tip" data-funnel-tip />
      </div>
      <p className="verdict" data-funnel-verdict />
      <figcaption>Simulated data for 300 providers with 3 to 160 expected events each. The limits come from a Poisson test of each provider against the reference ratio of 1. Triangles mark providers above or below the reference; marker size shows volume. Direction is never good or bad.</figcaption>
    </figure>
  );
}
