// Small drawing helpers shared by the instruments ported from the prototype.
export const SVGNS = 'http://www.w3.org/2000/svg';
export function el(tag: string, attrs: Record<string, string | number | undefined> = {}, parent?: Element): SVGElement {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, String(attrs[k]));
  if (parent) parent.appendChild(e);
  return e;
}
export function text(parent: Element, x: number, y: number, t: string, attrs: Record<string, string | number> = {}) {
  const e = el('text', { ...attrs, x, y }, parent); e.textContent = t; return e;
}
export const clear = (n: Element) => { while (n.firstChild) n.removeChild(n.firstChild); };
export function rng(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gauss(r: () => number) { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const SUP = '\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079';
export const sup = (e: number) => String(e).replace('-', '\u207b').replace(/[0-9]/g, (d) => SUP[+d]);
export function sci(x: number) {
  if (x === 0) return '0';
  let e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e);
  if (m >= 9.95) { m = 1; e += 1; }
  return `${m.toFixed(1)} \u00d7 10${sup(e)}`;
}
export const tri = (x: number, y: number, s: number, up: boolean) => up
  ? `M${x} ${y - s} L${x + s} ${y + s * 0.8} L${x - s} ${y + s * 0.8}Z`
  : `M${x} ${y + s} L${x + s} ${y - s * 0.8} L${x - s} ${y - s * 0.8}Z`;
export const circlePath = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const width = (n: Element) => Math.max(300, Math.round(n.getBoundingClientRect().width));
