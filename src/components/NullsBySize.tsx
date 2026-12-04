'use client';
import { useState } from 'react';
import { Seg } from './Seg';
import { fixed } from '@/lib/figures';
import { GROUP, NULL1, NULL4, Z } from '@/lib/reference200';
import { useWidth } from '@/lib/useWidth';

type Kind = 'theoretical' | 'fixed' | 'empirical';
type Groups = 'four' | 'one';
/** The 97.5% point of N(0, 1): a calibrated statistic beyond it, either way, is flagged. */
const C = 1.959963984540054;
const Z_LO = -6, Z_HI = 6, BIN = 0.25, BINS = (Z_HI - Z_LO) / BIN;
const SD_MIN = 1, SD_MAX = 3;
const N_GROUPS = NULL4.length;
const binOf = (z: number) => Math.max(0, Math.min(BINS - 1, Math.floor((z - Z_LO) / BIN)));
/** Each group's providers, and the tallest column of any group's unit histogram. */
const MEMBERS = Array.from({ length: N_GROUPS }, (_, g) => Z.map((_, i) => i).filter((i) => GROUP[i] === g + 1));
const MOST = Math.max(...MEMBERS.map((m) => {
  const c = new Array<number>(BINS).fill(0);
  m.forEach((i) => { c[binOf(Z[i])]++; });
  return Math.max(...c);
}));
/** N(0, 1)'s expected tallest column, in providers, for a group of this size: the reference curve's highest point. */
const PEAK = Math.max(...MEMBERS.map((m) => m.length)) * BIN / Math.sqrt(2 * Math.PI);
const KINDS: Record<Kind, string> = { theoretical: 'N(0, 1)', fixed: 'Fixed', empirical: 'Empirical' };
const GROUPINGS: Record<Groups, string> = { four: 'Four, by size', one: 'One for all' };
const r2 = (v: number) => Math.round(v * 100) / 100;
/** A normal null as N(μ, σ²), with a true minus sign and the given decimals. */
const normal = (mean: number, sd: number, d = 2) => `N(${fixed(Math.abs(mean) < 0.5 * 10 ** -d ? 0 : mean, d)}, ${fixed(sd, d)}²)`;

/** 200 providers' score statistics in four groups by size, each judged against the reference chosen. */
export function NullsBySize() {
  const [kind, setKind] = useState<Kind>('theoretical');
  const [sd, setSd] = useState(2);
  const [groups, setGroups] = useState<Groups>('four');
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;

  const nullOf = (g: number) => kind === 'theoretical' ? { mean: 0, sd: 1 }
    : kind === 'fixed' ? { mean: 0, sd }
    : groups === 'four' ? NULL4[g] : NULL1;
  const flags = Z.map((z, i) => {
    const n = nullOf(GROUP[i] - 1), a = (z - n.mean) / n.sd;
    return a > C ? 1 : a < -C ? -1 : 0;
  });
  const above = flags.filter((f) => f > 0).length, below = flags.filter((f) => f < 0).length;

  const M = { l: 12, r: 12, t: 6, b: 44 }, LABEL = 20, GAP = 16;
  const bw = (W - M.l - M.r) / BINS, hu = Math.min(bw, 10), sq = Math.max(2, bw - 1), sh = Math.max(1.5, hu - 1);
  const plotH = Math.max(MOST, PEAK) * hu + 4, rowH = LABEL + plotH + GAP, H = M.t + N_GROUPS * rowH + M.b;
  const X = (v: number) => M.l + ((v - Z_LO) / (Z_HI - Z_LO)) * (W - M.l - M.r);
  const ticks = [-6, -4, -2, 0, 2, 4, 6];
  const grid = Array.from({ length: 161 }, (_, k) => Z_LO + (k / 160) * (Z_HI - Z_LO));

  const sds = NULL4.map((n) => n.sd);
  const total = above + below;
  const verdict = total === 0 ? `none of the ${Z.length} providers is flagged.`
    : `${total} of the ${Z.length} providers ${total === 1 ? 'is' : 'are'} flagged: ${above} above the median provider and ${below} below.`;
  const say = kind === 'theoretical'
    ? `Against N(0, 1), ${verdict} In every group the statistics spread wider than N(0, 1) allows: their robust standard deviations run from ${fixed(Math.min(...sds), 2)} to ${fixed(Math.max(...sds), 2)}.`
    : kind === 'fixed'
      ? `Against N(0, ${fixed(sd, 2)}²) for every provider, ${verdict} A fixed null widens every group’s band alike, whatever the group’s own spread.`
      : groups === 'four'
        ? `Against each group’s own empirical null, from ${normal(NULL4[0].mean, NULL4[0].sd)} for the smallest providers to ${normal(NULL4[N_GROUPS - 1].mean, NULL4[N_GROUPS - 1].sd)} for the largest, ${verdict} Each of them stands out from the providers of its size.`
        : `Against one empirical null for all ${Z.length}, ${normal(NULL1.mean, NULL1.sd)}, ${verdict}`;

  return (
    <div className="rd">
      <div className="rd-controls">
        <div className="toolbar"><Seg id="rd-kind" label="Reference" value={kind} onChange={setKind}
          options={(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k] }))} /></div>
        <div className={`slider${kind === 'fixed' ? '' : ' rd-off'}`}><label htmlFor="rd-sd">Fixed null’s σ</label>
          <input id="rd-sd" type="range" min={SD_MIN} max={SD_MAX} step="0.05" value={sd}
            aria-valuetext={`standard deviation ${fixed(sd, 2)}`}
            onChange={(ev) => { setSd(+ev.target.value); setKind('fixed'); }} /><output htmlFor="rd-sd">{fixed(sd, 2)}</output></div>
        <div className={`toolbar${kind === 'empirical' ? '' : ' rd-off'}`}><Seg id="rd-groups" label="Empirical null" value={groups}
          onChange={(v) => { setGroups(v); setKind('empirical'); }}
          options={(Object.keys(GROUPINGS) as Groups[]).map((k) => ({ value: k, label: GROUPINGS[k] }))} /></div>
      </div>
      <div className="rd-legend">
        <span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span>
        <span><i className="none" />Not flagged</span><span><i className="span" />Where the reference does not flag</span>
        <span><i className="curve" />The reference, at the group’s scale</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`${Z.length} providers' statistics in four groups by size; against ${kind === 'theoretical' ? 'N(0, 1)' : kind === 'fixed' ? `a fixed N(0, ${fixed(sd, 2)} squared)` : groups === 'four' ? 'each group’s empirical null' : 'one empirical null'}, ${above} are flagged above and ${below} below`}>
          {MEMBERS.map((members, g) => {
            const n = nullOf(g), top = M.t + g * rowH, base = top + LABEL + plotH;
            const lo = Math.max(Z_LO, n.mean - C * n.sd), hi = Math.min(Z_HI, n.mean + C * n.sd);
            const columns: number[][] = Array.from({ length: BINS }, () => []);
            [...members].sort((a, b) => Z[a] - Z[b]).forEach((i) => columns[binOf(Z[i])].push(i));
            const scale = members.length * BIN * hu;
            const curve = grid.map((v) => {
              const u = (v - n.mean) / n.sd;
              return `${r2(X(v))},${r2(base - (scale * Math.exp(-0.5 * u * u)) / (n.sd * Math.sqrt(2 * Math.PI)))}`;
            }).join(' ');
            const params = kind === 'theoretical' ? 'N(0, 1)' : kind === 'fixed' ? `N(0, ${fixed(sd, 2)}²)` : normal(n.mean, n.sd);
            return (
              <g key={g}>
                <rect x={r2(X(lo))} y={r2(top + LABEL)} width={r2(X(hi) - X(lo))} height={r2(plotH)} className="rd-span" />
                {columns.map((col, b) => col.map((i, k) => (
                  <rect key={i} x={r2(M.l + b * bw + (bw - sq) / 2)} y={r2(base - (k + 1) * hu + (hu - sh) / 2)} width={r2(sq)} height={r2(sh)}
                    rx={r2(Math.min(1.5, sh / 4))} className={`rd-unit ${flags[i] > 0 ? 'above' : flags[i] < 0 ? 'below' : 'none'}`} />
                )))}
                <polyline points={curve} className="rd-curve" />
                <line x1={M.l} x2={W - M.r} y1={r2(base)} y2={r2(base)} className="rd-axis" />
                <text x={M.l} y={r2(top + 13)} className="rd-row">{`${NULL4[g].lo} to ${NULL4[g].hi} patients`}</text>
                <text x={W - M.r} y={r2(top + 13)} textAnchor="end" className="rd-params">{params}</text>
              </g>
            );
          })}
          {ticks.map((t) => <text key={t} x={r2(X(t))} y={H - M.b + 16} textAnchor="middle">{fixed(t, 0)}</text>)}
          <text x={r2(M.l + (W - M.l - M.r) / 2)} y={H - 8} textAnchor="middle" className="axis-title">
            {narrow ? 'Each provider’s score statistic' : 'Each provider’s score statistic, with the patient-clustered variance'}
          </text>
        </svg>
      </div>
      <div className="rd-readouts">
        <div className="readout above"><span className="v">{above}</span><span className="k">Flagged above</span></div>
        <div className="readout below"><span className="v">{below}</span><span className="k">Flagged below</span></div>
        <div className="readout"><span className="v">{Z.length - above - below}</span><span className="k">Not flagged</span></div>
      </div>
      <p className="fig-say rd-say" aria-live="polite">{say}</p>
    </div>
  );
}
