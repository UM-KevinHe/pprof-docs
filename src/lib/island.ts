// @ts-nocheck
// Helpers for the instruments ported from the prototype as client islands: DOM-drawn SVG inside a React shell.
import { clear, el, gauss, reducedMotion, rng, sci, text, tri, width } from './draw';
export { clear, el, gauss, reducedMotion, rng, sci, tri, width };
export const $ = (s, r) => (r || document).querySelector(s);
export const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
export function S(tag, attrs, style, parent) { const e = el(tag, attrs, parent); if (style) e.setAttribute('style', style); return e; }
export function T(parent, x, y, t, attrs) { return text(parent, x, y, t, attrs || {}); }
export const widthOf = width;
export const wid = width;
export const sig = (z) => 1 / (1 + Math.exp(-z));
export const fmt = (x, d) => x.toFixed(d).replace('-', '\u2212');
export const group = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function bytes(b) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; let i = 0;
  while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; }
  return (b >= 100 ? b.toFixed(0) : b >= 10 ? b.toFixed(1) : b.toFixed(2)) + ' ' + u[i];
}
export function segSet(seg, v) { $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === v))); }
export function segInit(seg, onChange) {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    segSet(seg, b.dataset.value); onChange(b.dataset.value);
  });
}
/** Redraw on resize, debounced; returns the cleanup. */
export function onResize(fn) {
  let t; const h = () => { clearTimeout(t); t = setTimeout(fn, 140); };
  window.addEventListener('resize', h);
  return () => { clearTimeout(t); window.removeEventListener('resize', h); };
}
