'use client';
import { useState } from 'react';
import { sci, sup } from '@/lib/draw';
import { R_CONFORMANCE, type Check } from '@/lib/rConformance';
import { useWidth } from '@/lib/useWidth';
import { Seg } from './Seg';

type SettingId = 'default' | 'tol8' | 'exact';
type Column = { section: string; quantity: string; variant?: string; head: string };
type Group = { label: string; columns: Column[] };
type Model = { id: string; title: string; href: string; note?: string; cases: [string, string][]; groups: Group[] };

/** pprof_spark's tolerance classes, as scripts/data/r-conformance.R applies them: the limit drawn, and its wording. */
const CLASSES: Record<string, { limit: number; text: string }> = {
  'T-fn': { limit: 1e-12, text: 'relative 1e-12' },
  'T-coef': { limit: 1e-8, text: 'absolute 1e-10 plus relative 1e-8' },
  'T-var': { limit: 1e-7, text: 'relative 1e-7' },
  'T-meas': { limit: 1e-8, text: 'relative 1e-8' },
  'T-test': { limit: 1e-8, text: 'relative 1e-8' },
};
const ties = (section: string, quantity: string): Column[] => [
  { section, quantity, variant: 'breslow', head: 'Breslow' }, { section, quantity, variant: 'efron', head: 'Efron' },
];
const MODELS: Model[] = [
  {
    id: 'logistic-fe', title: 'Logistic fixed effects', href: '/models/logistic-fe/#evidence',
    cases: [
      ['lfe-base', '30 providers of 11 to 60 records'],
      ['lfe-shifted', 'risk factors shifted far from zero'],
      ['lfe-binomial', 'counts out of up to 20 trials'],
      ['lfe-many', '500 providers'],
      ['lfe-clustered', 'patients with up to three records'],
      ['lfe-degenerate', 'one provider with no events, one with only events'],
      ['lfe-zero-events', '600 providers, 22 with no events by chance'],
    ],
    groups: [
      { label: 'Fit, against glm', columns: [
        { section: 'logistic-fe-fit', quantity: 'coefficients', head: 'Coefficients' },
        { section: 'logistic-fe-fit', quantity: 'provider effects', head: 'Provider effects' },
        { section: 'logistic-fe-fit', quantity: 'log-likelihood', head: 'Log-likelihood' }] },
      { label: 'Tests, against pprof_py', columns: [
        { section: 'logistic-fe-tests', quantity: 'exact test', head: 'Exact' },
        { section: 'logistic-fe-tests', quantity: 'score test', head: 'Score' }] },
      { label: 'Ratios, against pprof_py', columns: [
        { section: 'logistic-fe-measures', quantity: 'indirect ratio', head: 'Indirect' },
        { section: 'logistic-fe-measures', quantity: 'direct ratio', head: 'Direct' }] },
    ],
  },
  {
    id: 'linear-fe', title: 'Linear fixed effects', href: '/models/linear-fe/#evidence',
    note: 'One closed-form fit, so the setting above does not apply.',
    cases: [
      ['lin-base', '40 providers of 1 to 113 records'],
      ['lin-singletons', 'many providers of one or two records'],
      ['lin-shifted', 'risk factors near ±10⁴'],
      ['lin-text', 'providers keyed by text'],
      ['lin-many', '2,000 providers of 3 to 8 records'],
      ['lin-extreme', 'one provider 60 above the rest'],
    ],
    groups: [
      { label: 'Fit, against lm', columns: [
        { section: 'linear-fe-fit', quantity: 'coefficients', head: 'Coefficients' },
        { section: 'linear-fe-fit', quantity: 'provider effects', head: 'Provider effects' },
        { section: 'linear-fe-fit', quantity: 'variances of the effects', head: 'Their variances' },
        { section: 'linear-fe-fit', quantity: 'covariance of the coefficients', head: 'Covariance' },
        { section: 'linear-fe-fit', quantity: 'residual standard deviation', head: 'σ' },
        { section: 'linear-fe-fit', quantity: 'log-likelihood', head: 'Log-likelihood' }] },
      { label: 'Against pprof_py', columns: [
        { section: 'linear-fe-tests', quantity: 'test: p-values', head: 'Test p-values' },
        { section: 'linear-fe-measures', quantity: 'indirect difference', head: 'Indirect difference' }] },
    ],
  },
  {
    id: 'cox', title: 'Cox model', href: '/models/cox/#evidence',
    note: 'R pprof fits the Cox model with survival::coxph, so its fit is compared with pprof_py’s own implementation, both at their defaults. pprof_py’s measures take no case weights, so the ratios are compared where there are none.',
    cases: [
      ['tiny-ties', '8 records with tied times'],
      ['rc-unstratified', 'right-censored, one stratum'],
      ['rc-stratified', 'right-censored, 25 strata'],
      ['rc-stratified-weights-offset', '25 strata, weights and an offset'],
      ['lt-stratified', 'delayed entry, 10 strata'],
      ['lt-weights-offset', 'delayed entry, weights and an offset'],
      ['lt-heavy-ties', 'delayed entry, heavily tied times'],
      ['lt-unstratified', 'delayed entry, 5,000 records in one stratum'],
    ],
    groups: [
      { label: 'Coefficients', columns: ties('cox-fit', 'coefficients') },
      { label: 'Log partial likelihood', columns: ties('cox-fit', 'log partial likelihood') },
      { label: 'Indirect ratios', columns: ties('cox-measures', 'indirect ratio') },
    ],
  },
];

const SECTIONS = new Map(R_CONFORMANCE.sections.map((s) => [s.id, s]));
const find = (c: Column, id: string): Check | undefined =>
  SECTIONS.get(c.section)?.checks.find((k) => k.case === id && k.quantity === c.quantity && k.variant === c.variant);
/** A check's value at a setting; the models with one fit have it under "default". */
const at = <T,>(by: Record<string, T>, s: SettingId): T | undefined => (s in by ? by[s] : by.default);
const show = (v: number) => (v === 0 ? 'identical' : sci(v));
const count = (n: number) => n.toLocaleString('en-US');

type Pick = { model: string; id: string; column: number };

/** One check on a log scale: R pprof at each setting, pprof_py against the same reference, and the class's limit. */
function Strip({ check, setting }: { check: Check; setting: SettingId }) {
  const [box, w] = useWidth<HTMLDivElement>(640);
  const python = typeof check.python === 'number' ? check.python : null;
  const l = 78, r = 18, lo = 2, hi = -17, top = 26, y = top + 12, yPy = y + 26, bottom = python === null ? y + 14 : yPy + 14, h = bottom + 40;
  const X = (v: number) => l + ((lo - Math.log10(Math.min(100, Math.max(v, 1e-17)))) / (lo - hi)) * (w - l - r);
  const limit = CLASSES[check.class].limit;
  const settings = R_CONFORMANCE.settings.filter((s) => typeof check.r[s.id] === 'number');
  const one = settings.length === 1;
  return (
    <div ref={box}>
      <svg className="chart rc-strip" viewBox={`0 0 ${w} ${h}`} style={{ height: h }} role="img"
        aria-label={`Differences on a log scale, from 100 at the left to 1e-17 at the right; the limit is ${limit}`}>
        <rect x={X(100)} y={top} width={X(limit) - X(100)} height={bottom - top} className="rc-out" />
        {[2, -2, -6, -10, -14].map((e) => (
          <g key={e}>
            <line x1={X(10 ** e)} x2={X(10 ** e)} y1={top} y2={bottom + 5} className="tick" />
            <text x={X(10 ** e)} y={bottom + 20} textAnchor="middle">{e === 2 ? '100' : `10${sup(e)}`}</text>
          </g>
        ))}
        <line x1={X(limit)} x2={X(limit)} y1={top - 8} y2={bottom + 5} className="rc-limit" />
        <text x={X(limit) + 6} y={top - 10} className="rc-limit-l">limit</text>
        <line x1={X(2.22e-16)} x2={X(2.22e-16)} y1={top} y2={bottom + 5} className="eps" />
        <text x={X(2.22e-16) - 5} y={bottom + 36} textAnchor="end">double precision</text>
        <text x={l - 12} y={y + 4} textAnchor="end" className="rc-row">R pprof</text>
        <line x1={l} x2={w - r} y1={y} y2={y} className="rc-axis" />
        {settings.map((s) => (
          <g key={s.id} className="rc-move" style={{ transform: `translateX(${X(check.r[s.id] as number)}px)` }}>
            <circle cx={0} cy={y} r={one || s.id === setting ? 7 : 4.5}
              className={`rc-dot${check.within[s.id] ? '' : ' out'}${one || s.id === setting ? ' on' : ''}`} />
          </g>
        ))}
        {python !== null && (
          <>
            <text x={l - 12} y={yPy + 4} textAnchor="end" className="rc-row">pprof_py</text>
            <line x1={l} x2={w - r} y1={yPy} y2={yPy} className="rc-axis" />
            <g className="rc-move" style={{ transform: `translateX(${X(python)}px)` }}>
              <path d={`M0 ${yPy - 7}L7 ${yPy}L0 ${yPy + 7}L-7 ${yPy}Z`} className="rc-py" />
            </g>
          </>
        )}
      </svg>
      <p className="rc-key">
        {!one && <span><i className="rc-k dot" />the setting chosen</span>}
        {!one && <span><i className="rc-k dot small" />the other settings</span>}
        <span><i className="rc-k out" />outside the limit</span>
        {python !== null && <span><i className="rc-k py" />pprof_py against the same reference</span>}
      </p>
    </div>
  );
}

/**
 * R pprof on pprof_spark's fixtures: a grid of the largest difference per case and quantity for each model, the fit's
 * setting for the logistic model, and one check in detail.
 */
export function RConformance() {
  const [setting, setSetting] = useState<SettingId>('default');
  const [pick, setPick] = useState<Pick>({ model: 'logistic-fe', id: 'lfe-many', column: 1 });
  const checks = R_CONFORMANCE.sections.flatMap((s) => s.checks);
  const inside = checks.filter((c) => at(c.within, setting) === true).length;
  const flags = checks.reduce<[number, number]>((t, c) => {
    const f = c.flags && at(c.flags, setting);
    return f ? [t[0] + f[0], t[1] + f[1]] : t;
  }, [0, 0]);
  const chosen = R_CONFORMANCE.settings.find((s) => s.id === setting)!;
  const model = MODELS.find((m) => m.id === pick.model)!;
  const column = model.groups.flatMap((g) => g.columns)[pick.column];
  const group = model.groups.find((g) => g.columns.includes(column))!;
  const detail = find(column, pick.id);
  const value = detail && at(detail.r, setting);
  const flagged = detail?.flags && at(detail.flags, setting);

  return (
    <div className="rc">
      <div className="rc-top">
        <Seg id="rc-setting" label="fit_logistic_fe() is called" value={setting} onChange={setSetting}
          options={R_CONFORMANCE.settings.map((s) => ({ value: s.id as SettingId, label: s.label }))} />
        <code className="rc-call">{chosen.call}</code>
        <div className="readouts" aria-live="polite">
          <div className={`readout${inside === checks.length ? ' below' : ' above'}`}>
            <span className="v">{inside} of {checks.length}</span><span className="k">checks within tolerance</span>
          </div>
          <div className="readout below">
            <span className="v">{count(flags[0])} of {count(flags[1])}</span><span className="k">flags the same as pprof_py’s</span>
          </div>
        </div>
      </div>

      {MODELS.map((m) => {
        const columns = m.groups.flatMap((g) => g.columns);
        return (
          <section key={m.id} className="rc-model" aria-labelledby={`rc-${m.id}`}>
            <h3 id={`rc-${m.id}`}><a href={m.href}>{m.title}</a></h3>
            {m.note && <p className="rc-note">{m.note}</p>}
            <div className="table-scroll">
              <table className="rc-grid">
                <thead>
                  <tr>
                    <th scope="col" rowSpan={2}>Case</th>
                    {m.groups.map((g) => <th key={g.label} scope="colgroup" colSpan={g.columns.length} className="rc-group">{g.label}</th>)}
                  </tr>
                  <tr>{columns.map((c, j) => <th key={j} scope="col">{c.head}</th>)}</tr>
                </thead>
                <tbody>
                  {m.cases.map(([id, what]) => (
                    <tr key={id}>
                      <th scope="row"><code>{id}</code><span>{what}</span></th>
                      {columns.map((c, j) => {
                        const k = find(c, id), v = k && at(k.r, setting);
                        if (!k || typeof v !== 'number') return <td key={j} className="rc-none"><span aria-label="not compared">–</span></td>;
                        const ok = at(k.within, setting) === true, on = pick.model === m.id && pick.id === id && pick.column === j;
                        return (
                          <td key={j}>
                            <button type="button" className={`rc-cell${ok ? '' : ' out'}`} aria-pressed={on}
                              aria-label={`${id}, ${c.quantity}${c.variant ? `, ${c.variant}` : ''}: ${show(v)}, ${ok ? 'within' : 'outside'} tolerance`}
                              onClick={() => setPick({ model: m.id, id, column: j })}
                              onMouseEnter={() => setPick({ model: m.id, id, column: j })}
                              onFocus={() => setPick({ model: m.id, id, column: j })}>
                              {show(v)}{!ok && <em>outside</em>}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <div className="rc-detail" aria-live="polite">
        {detail && (
          <>
            <p className="rc-what">
              <b>{model.title}, <code>{pick.id}</code>: {detail.quantity}{detail.variant ? `, ${detail.variant[0].toUpperCase()}${detail.variant.slice(1)} ties` : ''}.</b>{' '}
              {group.label.includes('glm') ? 'Against glm' : group.label.includes('lm') ? 'Against lm' : 'Against pprof_py'}, the largest of {count(detail.n)}{' '}
              {detail.n === 1 ? 'difference' : 'differences'}, {detail.basis === 'largest' ? 'relative to the largest reference value' : 'each relative to its reference value'}
              {typeof value === 'number' && <>: <b className={at(detail.within, setting) ? '' : 'rc-bad'}>{show(value)}</b></>}.
              {' '}Class <a href={`#${detail.class}`}><code>{detail.class}</code></a>, {CLASSES[detail.class].text}.
              {flagged && <> Flags: {count(flagged[0])} of {count(flagged[1])} the same.</>}
              {detail.iterations && <> Iterations: {at(detail.iterations, setting)}.</>}
            </p>
            <Strip check={detail} setting={setting} />
          </>
        )}
      </div>
    </div>
  );
}

const two = (v: number) => (Math.abs(v) >= 9.995 ? v.toFixed(1) : v.toFixed(2)).replace('-', '−');
const span = (a: number, b: number) => (Math.abs(a - b) < 0.005 ? two(a) : `${two(a)} to ${two(b)}`);

/** Where the effects of providers with no events end, and the direct ratio that follows. */
export function RConformanceBound() {
  const labels = Object.fromEntries(R_CONFORMANCE.settings.map((s) => [s.id, s.label]));
  return (
    <div className="table-scroll">
      <table className="data rc-bound">
        <thead>
          <tr>
            <th scope="col">Case</th><th scope="col">Fit</th>
            <th scope="col">Effects of the providers with no events, from the median effect</th>
            <th scope="col">Their largest direct ratio</th>
          </tr>
        </thead>
        <tbody>
          {R_CONFORMANCE.bound.flatMap((b) => [
            ...(['default', 'tol8'] as const).map((s, i) => (
              <tr key={`${b.case}-${s}`}>
                {i === 0 && <td rowSpan={3}><code>{b.case}</code><br />{b.noEvents} of {b.providers} providers</td>}
                <td>R pprof, {labels[s]}</td>
                <td className="tnum">{span(b.r[s].nearest, b.r[s].farthest)}</td>
                <td className="tnum">{b.r[s].directRatio === undefined ? '' : b.r[s].directRatio.toFixed(5)}</td>
              </tr>
            )),
            <tr key={`${b.case}-py`}>
              <td>pprof_py</td>
              <td className="tnum">{span(b.python.nearest, b.python.farthest)}</td>
              <td className="tnum">{b.python.directRatio === undefined ? '' : b.python.directRatio.toFixed(5)}</td>
            </tr>,
          ])}
        </tbody>
      </table>
    </div>
  );
}
