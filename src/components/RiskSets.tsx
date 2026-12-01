// @ts-nocheck
'use client';
// The risk-set scrubber, ported from the prototype with its drawing code intact. To be rewritten as typed React.
import { useEffect, useRef } from 'react';
import { clear, el, gauss, reducedMotion, rng, text, tri, width } from '@/lib/draw';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
function S(tag, attrs, style, parent) { const e = el(tag, attrs, parent); if (style) e.setAttribute('style', style); return e; }
function T(parent, x, y, t, attrs) { return text(parent, x, y, t, attrs || {}); }
const widthOf = width;
function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function segInit(seg, onChange) { seg.addEventListener('click', (e) => { const b = e.target.closest('button[data-value]'); if (!b || b.getAttribute('aria-pressed') === 'true') return; segSet(seg, b.dataset.value); onChange(b.dataset.value); }); }
function segSet(seg, v) { $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === v))); }

export function RiskSets() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
    const cleanup = [];
const RS = root;
(function () {
  var beta = 0.444;
  var pts = [
    ['A1', 'A', 0, 14, 1, 1.2], ['A2', 'A', 0, 30, 0, -0.4], ['A3', 'A', 6, 41, 1, 0.3], ['A4', 'A', 0, 52, 0, -1.1], ['A5', 'A', 0, 23, 1, 0.8], ['A6', 'A', 12, 60, 0, 0.1],
    ['B1', 'B', 0, 9, 1, 1.6], ['B2', 'B', 0, 33, 1, -0.2], ['B3', 'B', 0, 47, 0, 0.5], ['B4', 'B', 18, 57, 1, 0.9], ['B5', 'B', 0, 27, 0, -0.8], ['B6', 'B', 0, 38, 1, 0.0]
  ].map(function (a) { return { id: a[0], prov: a[1], a: a[2], b: a[3], ev: !!a[4], x: a[5], r: Math.exp(beta * a[5]) }; });
  var events = pts.filter(function (p) { return p.ev; }).sort(function (u, v) { return u.b - v.b; });
  var state = { t: 23, mode: 'strata' }, svg = $('[data-rs-svg]', RS), W, H, L, R, X, rowY = {}, nodes = {};
  function atRisk(p, t) { return p.a < t && t <= p.b; }
  function eventAt(t) { for (var i = 0; i < events.length; i++) if (Math.abs(events[i].b - t) < 1e-9) return events[i]; return null; }
  function riskSet(e) { return pts.filter(function (p) { return atRisk(p, e.b) && (state.mode === 'pooled' || p.prov === e.prov); }); }
  function factor(e) { var rs = riskSet(e), s = 0; rs.forEach(function (p) { s += p.r; }); return { n: rs.length, sum: s, f: e.r / s }; }
  function build() {
    W = widthOf(svg); var narrow = W < 560;
    L = narrow ? 40 : 82; R = narrow ? 54 : 110;
    var top = 46, rh = narrow ? 22 : 24, y = top;
    rowY = {};
    ['A', 'B'].forEach(function (g, gi) {
      rowY['h' + g] = y + 12; y += rh;
      pts.filter(function (p) { return p.prov === g; }).forEach(function (p) { rowY[p.id] = y + rh / 2; y += rh; });
      if (gi === 0) y += 8;
    });
    H = y + 44;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px'; clear(svg);
    X = function (t) { return L + t / 60 * (W - L - R - 14); };
    for (var t = 0; t <= 60; t += 10) {
      el('line', { x1: X(t), x2: X(t), y1: top - 6, y2: H - 40, class: 'grid' }, svg);
      T(svg, X(t), H - 22, String(t), { 'text-anchor': 'middle' });
    }
    T(svg, X(30), H - 4, 'Months since the start of dialysis', { 'text-anchor': 'middle', class: 'axis-title' });
    ['A', 'B'].forEach(function (g) { T(svg, 0, rowY['h' + g], 'Provider ' + g, { class: 'prov' }); });
    T(svg, W - R + 6, top - 12, narrow ? 'exp(x\u03b2)' : 'Relative risk', { class: 'prov' });
    nodes = {};
    pts.forEach(function (p) {
      var yy = rowY[p.id], n = {};
      T(svg, narrow ? 0 : 14, yy + 4, p.id, { class: 'pid' });
      n.line = el('line', { x1: X(p.a), x2: X(p.b), y1: yy, y2: yy, class: 'life' }, svg);
      if (p.a > 0) S('line', { x1: X(p.a), x2: X(p.a), y1: yy - 5, y2: yy + 5 }, 'stroke:var(--ink-3);stroke-width:1.5', svg);
      if (p.ev) n.mark = el('circle', { cx: X(p.b), cy: yy, r: 5.5, class: 'ev' }, svg);
      else n.mark = el('line', { x1: X(p.b), x2: X(p.b), y1: yy - 6, y2: yy + 6, class: 'cens' }, svg);
      n.bar = el('rect', { x: W - R + 6, y: yy - 5, width: Math.max(3, (R - 30) * p.r / 2.1), height: 10, rx: 2, class: 'rbar' }, svg);
      if (!narrow) T(svg, W - 6, yy + 4, p.r.toFixed(2), { 'text-anchor': 'end', style: 'font-size:11px' });
      nodes[p.id] = n;
    });
    var cur = el('g', { class: 'cursor-g' }, svg);
    nodes.cursor = el('line', { y1: top - 10, y2: H - 40, class: 'cursor' }, cur);
    nodes.handle = el('circle', { cy: top - 14, r: 9, class: 'handle', tabindex: 0, role: 'slider', 'aria-label': 'Time in months', 'aria-valuemin': 0, 'aria-valuemax': 60 }, cur);
    nodes.tlabel = T(cur, 0, top - 30, '', { 'text-anchor': 'middle', style: 'font-weight:600;fill:var(--ink)' });
    paint();
  }
  function paint() {
    var t = state.t, e = eventAt(t), rs = e ? riskSet(e) : pts.filter(function (p) { return atRisk(p, t); });
    nodes.cursor.setAttribute('x1', X(t)); nodes.cursor.setAttribute('x2', X(t));
    nodes.handle.setAttribute('cx', X(t)); nodes.handle.setAttribute('aria-valuenow', Math.round(t));
    nodes.handle.setAttribute('aria-valuetext', 'Month ' + Math.round(t));
    nodes.tlabel.setAttribute('x', Math.min(W - 40, Math.max(30, X(t)))); nodes.tlabel.textContent = 'Month ' + Math.round(t);
    pts.forEach(function (p) {
      var on = rs.indexOf(p) >= 0, n = nodes[p.id];
      n.line.setAttribute('class', 'life' + (on ? ' at-risk' : '') + (e === p ? ' is-event-row' : ''));
      n.bar.setAttribute('class', 'rbar' + (on ? ' at-risk' : ''));
      if (p.ev) n.mark.setAttribute('class', 'ev' + (e === p ? ' is-now' : ''));
    });
    var box = $('[data-rs-factor]', RS);
    if (e) {
      var f = factor(e), prod = 1, k = 0;
      events.forEach(function (q) { if (q.b <= t) { prod *= factor(q).f; k++; } });
      box.innerHTML = '<span>Month ' + e.b + ': patient <b>' + e.id + '</b> has the event. Its share of the risk set:</span>' +
        '<span class="big">' + e.r.toFixed(2) + ' \u00f7 ' + f.sum.toFixed(2) + ' = ' + f.f.toFixed(3) + '</span>' +
        '<span>' + f.n + ' at risk' + (state.mode === 'strata' ? ' at provider ' + e.prov : ' in the pooled risk set') + '. Partial likelihood over the first ' + k + ' event' + (k > 1 ? 's' : '') + ': ' + prod.toPrecision(3) + '</span>';
    } else {
      var na = rs.filter(function (p) { return p.prov === 'A'; }).length;
      box.innerHTML = '<span>Month ' + Math.round(t) + ': ' + rs.length + ' patients at risk, ' + na + ' at provider A and ' + (rs.length - na) + ' at provider B.</span><span>Move the marker to an event to see its factor.</span>';
    }
  }
  function setT(t, snap) {
    t = Math.max(0, Math.min(60, t));
    if (snap) events.forEach(function (e) { if (Math.abs(e.b - t) < 1.6) t = e.b; });
    state.t = t; paint();
  }
  var drag = false;
  function tFromEvent(evt) { var b = svg.getBoundingClientRect(), x = (evt.clientX - b.left) * W / b.width; return (x - L) / (W - L - R - 14) * 60; }
  svg.addEventListener('pointerdown', function (e) { var t = tFromEvent(e); if (t < -2 || t > 62) return; drag = true; svg.setPointerCapture(e.pointerId); setT(t, true); });
  svg.addEventListener('pointermove', function (e) { if (drag) setT(tFromEvent(e), true); });
  svg.addEventListener('pointerup', function () { drag = false; });
  svg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setT(Math.round(state.t) + 1, false); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setT(Math.round(state.t) - 1, false); }
  });
  function step(dir) {
    var t = state.t, next = null;
    if (dir > 0) { for (var i = 0; i < events.length; i++) if (events[i].b > t + 1e-9) { next = events[i]; break; } if (!next) next = events[0]; }
    else { for (var j = events.length - 1; j >= 0; j--) if (events[j].b < t - 1e-9) { next = events[j]; break; } if (!next) next = events[events.length - 1]; }
    setT(next.b, false);
  }
  $('[data-rs-next]', RS).addEventListener('click', function () { step(1); });
  $('[data-rs-prev]', RS).addEventListener('click', function () { step(-1); });
  segInit($('[data-rs-mode]', RS), function (v) { state.mode = v; paint(); });
  build();
  let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 140); };
  window.addEventListener('resize', onResize);
  cleanup.push(() => window.removeEventListener('resize', onResize));
})();


    return () => cleanup.forEach((f) => f());
  }, []);
  return (
    <div ref={ref} data-risksets>
      <div className="toolbar">
        <div className="field">
          <span id="rs-label">Risk sets</span>
          <div className="seg quiet" role="group" aria-labelledby="rs-label" data-rs-mode>
            <button type="button" data-value="pooled" aria-pressed="false">Pooled</button>
            <button type="button" data-value="strata" aria-pressed="true">Stratified by provider</button>
          </div>
        </div>
        <span className="spacer" />
        <div className="field">
          <button className="btn secondary" type="button" style={{ height: 32, padding: '0 12px', fontSize: 13.5 }} data-rs-prev>Previous event</button>
          <button className="btn secondary" type="button" style={{ height: 32, padding: '0 12px', fontSize: 13.5 }} data-rs-next>Next event</button>
        </div>
      </div>
      <svg className="chart lifelines" data-rs-svg role="img" aria-label="Follow-up of twelve patients at two providers, with a movable time marker" />
      <div className="factor" aria-live="polite" data-rs-factor />
    </div>
  );
}
