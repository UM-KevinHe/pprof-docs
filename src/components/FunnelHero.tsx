'use client';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { circlePath, gauss, reducedMotion, rng, tri } from '@/lib/draw';
import { path } from '@/lib/figures';
import { useWidth } from '@/lib/useWidth';
import { Seg } from './Seg';

type View = 'ranked' | 'funnel';
type Level = '95' | '99.8';
type Provider = { id: number; E: number; O: number; ratio: number; rank: number; tenth: '' | 'top' | 'bottom' };
type Status = 'above' | 'below' | 'nd';

const N = 300;
const Z: Record<Level, number> = { '95': 1.959964, '99.8': 3.090232 };

/** Three hundred simulated providers: most at the reference ratio of 1, about 9% truly above or below it. */
function simulate(): Provider[] {
  const r = rng(20261130);
  const poisson = (l: number) => {
    if (l > 40) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss(r)));
    const limit = Math.exp(-l);
    let k = 0, p = 1;
    do { k++; p *= r(); } while (p > limit);
    return k - 1;
  };
  const out: Provider[] = [];
  for (let i = 0; i < N; i++) {
    const E = Math.exp(Math.log(3) + r() * (Math.log(160) - Math.log(3)));
    const u = r(), R = u < 0.045 ? 1.6 : u < 0.09 ? 0.58 : Math.exp(gauss(r) * 0.05);
    const O = poisson(E * R);
    out.push({ id: i + 1, E, O, ratio: O / E, rank: 0, tenth: '' });
  }
  [...out].sort((a, b) => b.ratio - a.ratio || a.E - b.E).forEach((p, k) => { p.rank = k; p.tenth = k < 30 ? 'top' : k >= N - 30 ? 'bottom' : ''; });
  return out;
}
const PROVIDERS = simulate();
const BY_SIZE = [...PROVIDERS].sort((a, b) => b.E - a.E);

/** The test's limits for the ratio O/E at expected count E. */
function limits(E: number, z: number): [number, number] {
  const skew = (z * z - 1) / 6;
  return [Math.max(0, (E - z * Math.sqrt(E) + skew) / E), (E + z * Math.sqrt(E) + skew) / E];
}
function status(p: Provider, level: Level): Status {
  const [lo, hi] = limits(p.E, Z[level]);
  return p.ratio > hi ? 'above' : p.ratio < lo ? 'below' : 'nd';
}
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const size = (p: Provider) => r2(2.3 + 0.42 * Math.sqrt(p.E));
function shape(p: Provider, view: View, st: Status): { d: string; cls: string } {
  const s = size(p);
  if (view === 'ranked') {
    if (p.tenth === 'top') return { d: tri(0, 0, s + 1, true), cls: 'pt hollow above' };
    if (p.tenth === 'bottom') return { d: tri(0, 0, s + 1, false), cls: 'pt hollow below' };
    return { d: circlePath(0, 0, s * 0.8), cls: 'pt nd' };
  }
  if (st === 'above') return { d: tri(0, 0, s + 1, true), cls: 'pt above' };
  if (st === 'below') return { d: tri(0, 0, s + 1, false), cls: 'pt below' };
  return { d: circlePath(0, 0, s * 0.8), cls: 'pt nd' };
}

/** The homepage instrument: the same providers as a league table, then as a funnel plot with a test's limits. */
export function FunnelHero() {
  const [view, setView] = useState<View>('ranked');
  const [level, setLevel] = useState<Level>('95');
  const [moving, setMoving] = useState(false);
  const [hot, setHot] = useState<{ p: Provider; x: number; y: number } | null>(null);
  const touched = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>(1200);

  const go = (v: View, animate = true) => {
    setView(v);
    if (animate) { setMoving(true); setTimeout(() => setMoving(false), 1500); }
  };
  useEffect(() => {
    if (reducedMotion()) { go('funnel', false); return; }
    const t = setTimeout(() => { if (!touched.current) go('funnel'); }, 1700);
    return () => clearTimeout(t);
  }, []);

  const H = W < 560 ? 340 : Math.round(Math.min(460, Math.max(360, W * 0.36)));
  const M = { l: W < 560 ? 40 : 54, r: 14, t: 14, b: 46 };
  const xFunnel = (E: number) => r2(M.l + ((Math.log(E) - Math.log(2.6)) / (Math.log(175) - Math.log(2.6))) * (W - M.l - M.r));
  const xRank = (k: number) => r2(M.l + 6 + (k / (N - 1)) * (W - M.l - M.r - 12));
  const yOf = (v: number) => r2(M.t + (1 - Math.min(v, 3.05) / 3.05) * (H - M.t - M.b));
  const xOf = (p: Provider) => (view === 'ranked' ? xRank(p.rank) : xFunnel(p.E));

  const statuses = useMemo(() => new Map(PROVIDERS.map((p) => [p.id, status(p, level)])), [level]);
  const z = Z[level], zOther = Z[level === '95' ? '99.8' : '95'];
  const grid: number[] = [];
  for (let E = 2.6; E <= 175; E *= 1.04) grid.push(E);
  const upper = grid.map((E): [number, number] => [xFunnel(E), yOf(limits(E, z)[1])]);
  const lower = grid.map((E): [number, number] => [xFunnel(E), yOf(limits(E, z)[0])]);
  const corridor = path(upper) + [...lower].reverse().map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z';

  const above = PROVIDERS.filter((p) => statuses.get(p.id) === 'above').length;
  const below = PROVIDERS.filter((p) => statuses.get(p.id) === 'below').length;
  const small = PROVIDERS.filter((p) => p.tenth && p.E < 20).length;
  const inside = PROVIDERS.filter((p) => p.tenth && statuses.get(p.id) === 'nd').length;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const mx = ((e.clientX - b.left) * W) / b.width, my = ((e.clientY - b.top) * H) / b.height;
    let best: Provider | null = null, bd = 196;
    for (const p of PROVIDERS) { const d = (xOf(p) - mx) ** 2 + (yOf(p.ratio) - my) ** 2; if (d < bd) { bd = d; best = p; } }
    setHot(best ? { p: best, x: (xOf(best) * b.width) / W, y: (yOf(best.ratio) * b.height) / H } : null);
  };
  const hotText = (p: Provider) => view === 'ranked'
    ? (p.tenth === 'top' ? 'In the top tenth of the league table' : p.tenth === 'bottom' ? 'In the bottom tenth of the league table' : 'In the middle of the league table')
    : ({ above: 'Above the reference', below: 'Below the reference', nd: 'Not different from the reference' } as const)[statuses.get(p.id) ?? 'nd'];

  return (
    <figure className="plate instrument" data-funnel>
      <div className="toolbar">
        <Seg id="view-label" label="View" value={view} onChange={(v) => { touched.current = true; go(v); }}
          options={[{ value: 'ranked', label: 'League table' }, { value: 'funnel', label: 'Funnel plot' }]} />
        <Seg id="limits-label" label="Limits" value={level} onChange={(v) => { touched.current = true; setLevel(v); }}
          options={[{ value: '95', label: '95%' }, { value: '99.8', label: '99.8%' }]} />
        <span className="spacer" />
        <div className="readouts" aria-live="polite">
          {view === 'ranked' ? (
            <>
              <div className="readout"><span className="v">60</span><span className="k">Singled out</span></div>
              <div className="readout"><span className="v">{small}</span><span className="k">Fewer than 20 expected</span></div>
            </>
          ) : (
            <>
              <div className="readout above"><span className="v">{above}</span><span className="k">&#9650; Above</span></div>
              <div className="readout below"><span className="v">{below}</span><span className="k">&#9660; Below</span></div>
              <div className="readout"><span className="v">{N - above - below}</span><span className="k">Not different</span></div>
            </>
          )}
        </div>
      </div>
      <div ref={box} style={{ position: 'relative' }}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img" aria-label="Simulated providers shown as a league table or as a funnel plot"
          onPointerMove={onMove} onPointerLeave={() => setHot(null)}>
          {[0, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => (
            <g key={v}>
              <line x1={M.l} x2={W - M.r} y1={yOf(v)} y2={yOf(v)} className="grid" />
              {(v % 1 === 0 || W > 560) && <text x={M.l - 8} y={yOf(v) + 4} textAnchor="end">{v.toFixed(v % 1 ? 1 : 0)}</text>}
            </g>
          ))}
          <text className="axis-title" textAnchor="middle" dy="0.3em" transform={`translate(12 ${M.t + (H - M.t - M.b) / 2}) rotate(-90)`}>Observed &divide; expected</text>
          <g style={{ opacity: view === 'funnel' ? 1 : 0, transition: 'opacity .5s' }}>
            <path d={corridor} className="corridor" />
            <path d={path(upper)} className="limit" />
            <path d={path(lower)} className="limit" />
            <path d={path(grid.map((E): [number, number] => [xFunnel(E), yOf(limits(E, zOther)[1])]))} className="limit outer" />
            <path d={path(grid.map((E): [number, number] => [xFunnel(E), yOf(limits(E, zOther)[0])]))} className="limit outer" />
            <g className="ax">
              <line x1={M.l} x2={W - M.r} y1={H - M.b + 0.5} y2={H - M.b + 0.5} />
              {[3, 5, 10, 20, 50, 100, 150].filter((v) => !(W < 560 && (v === 5 || v === 150))).map((v) => (
                <g key={v}><line x1={xFunnel(v)} x2={xFunnel(v)} y1={H - M.b} y2={H - M.b + 5} /><text x={xFunnel(v)} y={H - M.b + 19} textAnchor="middle">{v}</text></g>
              ))}
            </g>
            <text x={M.l + (W - M.l - M.r) / 2} y={H - 8} textAnchor="middle" className="axis-title">Expected events (provider volume)</text>
            <text x={xFunnel(4.2) + 8} y={yOf(Math.min(2.9, limits(4.2, z)[1])) + 16} style={{ fill: 'var(--petrol)', fontWeight: 500 }}>{level === '95' ? '95%' : '99.8%'} limits</text>
          </g>
          <g style={{ opacity: view === 'ranked' ? 1 : 0, transition: 'opacity .5s' }}>
            <g className="ax">
              <line x1={M.l} x2={W - M.r} y1={H - M.b + 0.5} y2={H - M.b + 0.5} />
              {[1, 50, 100, 150, 200, 250, 300].filter((k) => !(W < 560 && (k === 50 || k === 250))).map((k) => (
                <g key={k}><line x1={xRank(k - 1)} x2={xRank(k - 1)} y1={H - M.b} y2={H - M.b + 5} /><text x={xRank(k - 1)} y={H - M.b + 19} textAnchor="middle">{k}</text></g>
              ))}
            </g>
            <text x={M.l + (W - M.l - M.r) / 2} y={H - 8} textAnchor="middle" className="axis-title">Rank by ratio, highest first</text>
            <rect x={xRank(0) - 6} y={M.t} width={xRank(29) - xRank(0) + 12} height={H - M.t - M.b} rx={4} style={{ fill: 'var(--copper-wash)', opacity: 0.55 }} />
            <rect x={xRank(N - 30) - 6} y={M.t} width={xRank(N - 1) - xRank(N - 30) + 12} height={H - M.t - M.b} rx={4} style={{ fill: 'var(--petrol-wash)', opacity: 0.7 }} />
            <text x={xRank(0)} y={M.t + 14} style={{ fill: 'var(--copper-ink)', fontWeight: 500 }}>Top tenth</text>
            <text x={xRank(N - 1)} y={H - M.b - 8} textAnchor="end" style={{ fill: 'var(--petrol)', fontWeight: 500 }}>Bottom tenth</text>
          </g>
          <line x1={M.l} x2={W - M.r} y1={yOf(1)} y2={yOf(1)} className="ref" />
          <g>
            {BY_SIZE.map((p) => {
              const s = shape(p, view, statuses.get(p.id) ?? 'nd');
              return (
                <path key={p.id} d={s.d} className={`${s.cls}${moving ? ' move' : ''}${hot?.p === p ? ' is-hot' : ''}`}
                  style={{ transform: `translate(${xOf(p).toFixed(1)}px, ${yOf(p.ratio).toFixed(1)}px)`, transitionDelay: moving ? `${Math.round((p.rank / (N - 1)) * 380)}ms` : undefined }} />
              );
            })}
          </g>
        </svg>
        <div className={`tip${hot ? ' on' : ''}`} style={hot ? { left: Math.max(0, Math.min(W - 230, hot.x + 12)), top: Math.max(0, hot.y - 86) } : undefined}>
          {hot && <><b>Provider {hot.p.id}</b><br />{hot.p.O} observed, {hot.p.E.toFixed(1)} expected<br />Ratio {hot.p.ratio.toFixed(2)}, rank {hot.p.rank + 1} of {N}<br />{hotText(hot.p)}</>}
        </div>
      </div>
      <p className="verdict">
        {view === 'ranked'
          ? <>A league table singles out the top and bottom tenth: <b>60 providers</b>. <b>{small} of them</b> expect fewer than 20 events, where a few events either way swing the ratio. Switch to the funnel plot to see which differences are more than chance.</>
          : <>The test flags <b>{above + below} providers</b>. <b>{inside} of the league table&rsquo;s 60</b> sit inside the limits: their ratios look extreme, but no more than chance produces at their size.</>}
      </p>
      <figcaption>Simulated data for 300 providers with 3 to 160 expected events each. The limits come from a Poisson test of each provider against the reference ratio of 1. Triangles mark providers above or below the reference; marker size shows volume. Direction is never good or bad.</figcaption>
    </figure>
  );
}
