'use client';
import { useEffect, useRef } from 'react';
import { clear, el, sci, sup, text, width } from '@/lib/draw';

/** Relative differences on a log scale, from 10⁻² to 10⁻¹⁷; redrawn to the plate's width. */
export function PrecisionPlot({ rows }: { rows: { label: string; value: number }[] }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const s = ref.current;
    if (!s) return;
    const draw = () => {
      const W = width(s), narrow = W < 640, L = narrow ? 14 : 230, R = 24, top = 18, rowH = narrow ? 46 : 34;
      const H = top + rows.length * rowH + 52;
      s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.style.height = `${H}px`; clear(s);
      const lo = -2, hi = -17, X = (v: number) => L + ((Math.log10(v) - lo) / (hi - lo)) * (W - L - R);
      const plotTop = top - 6, plotBot = top + rows.length * rowH;
      el('rect', { x: X(1e-8), y: plotTop, width: X(1e-14) - X(1e-8), height: plotBot - plotTop, class: 'band-r', rx: 3 }, s);
      for (let e = -2; e >= -16; e -= 2) {
        const x = X(Math.pow(10, e));
        el('line', { x1: x, x2: x, y1: plotTop, y2: plotBot + 4, class: 'tick' }, s);
        if (!narrow || e % 4 === 0) text(s, x, plotBot + 20, `10${sup(e)}`, { 'text-anchor': 'middle' });
      }
      const eps = X(2.22e-16);
      el('line', { x1: eps, x2: eps, y1: plotTop - 4, y2: plotBot + 4, class: 'eps' }, s);
      text(s, eps - 6, plotBot + 40, 'Double precision', { 'text-anchor': 'end' });
      text(s, (X(1e-8) + X(1e-14)) / 2, plotBot + 40, 'Reported range, all survival features', { 'text-anchor': 'middle' });
      rows.forEach((r, i) => {
        const cy = top + i * rowH + (narrow ? 30 : rowH / 2);
        text(s, narrow ? L : L - 14, narrow ? cy - 14 : cy + 4, r.label, { 'text-anchor': narrow ? 'start' : 'end', class: 'mk-l' });
        el('line', { x1: X(1e-2), x2: X(r.value), y1: cy, y2: cy, style: 'stroke:var(--plate-line);stroke-width:1.5' }, s);
        el('circle', { cx: X(r.value), cy, r: 6, class: 'mk' }, s);
        text(s, X(r.value) - 12, cy + 4, sci(r.value), { 'text-anchor': 'end', class: 'mk-l' });
      });
    };
    draw();
    let t: ReturnType<typeof setTimeout>;
    const onResize = () => { clearTimeout(t); t = setTimeout(draw, 120); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [rows]);
  return <svg ref={ref} className="chart precision" role="img" aria-label="Relative differences between pprof_py and R, on a log scale" />;
}
