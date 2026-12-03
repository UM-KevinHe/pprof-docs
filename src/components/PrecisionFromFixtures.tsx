import { generated } from '@/lib/data';
import { PrecisionPlot } from './PrecisionPlot';

type Q = { name: string; relDiff: number | null };
type Case = { id: string; ties?: string; fit: string; criterion?: string; quantities: Q[] };
type Parity = { cases: Case[] };

const worst = (c: Case | undefined, name: string) => {
  const v = c?.quantities.filter((q) => q.name === name && typeof q.relDiff === 'number').map((q) => q.relDiff as number) ?? [];
  return v.length ? Math.max(...v) : null;
};

/**
 * Each model page's rows: a label and the largest relative difference of one quantity in one fixture case, read from
 * one parity file or more (`files`, passed to `rows` in order).
 */
const MODELS = {
  cox: {
    files: ['parity/cox.json'],
    label: 'Relative differences between pprof_py and R, on a log scale',
    band: { from: 1e-8, to: 1e-14, label: 'Reported range, all survival features' },
    rows: ([p]: Parity[]) => {
      const at = (ties: string) => p.cases.find((x) => x.ties === ties);
      return [
        ['Coefficients, Breslow ties', worst(at('breslow'), 'coefficient')],
        ['Log partial likelihood, Breslow', worst(at('breslow'), 'log partial likelihood')],
        ['Coefficients, Efron ties', worst(at('efron'), 'coefficient')],
        ['Standard errors, Efron ties', worst(at('efron'), 'standard error')],
      ] as [string, number | null][];
    },
  },
  'logistic-fe': {
    files: ['parity/logistic-fe.json'],
    label: "Relative differences between pprof_py and R's glm, on a log scale",
    band: null,
    rows: ([p]: Parity[]) => {
      const at = (id: string) => p.cases.find((x) => x.id === id && x.fit === 'default');
      return [
        ['Coefficients, base case', worst(at('lfe-base'), 'coefficient')],
        ['Provider effects, base case', worst(at('lfe-base'), 'provider effect')],
        ['Log-likelihood, base case', worst(at('lfe-base'), 'log-likelihood')],
        ['Coefficients, shifted covariates', worst(at('lfe-shifted'), 'coefficient')],
        ['Provider effects, 500 providers', worst(at('lfe-many'), 'provider effect')],
        ['Coefficients, two at the bound', worst(at('lfe-degenerate'), 'coefficient')],
      ] as [string, number | null][];
    },
  },
  'logistic-re': {
    files: ['parity/logistic-re.json'],
    label: "Relative differences between pprof_py and lme4's glmer, on a log scale",
    band: null,
    rows: ([p]: Parity[]) => {
      const at = (id: string, fit: string) => p.cases.find((x) => x.id === id && x.fit === fit);
      const base = at('lgre-base', 'tight');
      return [
        ['σ, base case', worst(base, 'standard deviation σ')],
        ['Coefficients, base case', worst(base, 'coefficient')],
        ['Predicted effects, base case', worst(base, 'predicted effect')],
        ['Conditional variances, base case', worst(base, 'conditional variance')],
        ['Log-likelihood, base case', worst(base, 'log-likelihood')],
        ['Coefficients, 500 providers', worst(at('lgre-many', 'tight'), 'coefficient')],
        ['σ, base case, at defaults', worst(at('lgre-base', 'default'), 'standard deviation σ')],
        ['σ, 500 providers, at defaults', worst(at('lgre-many', 'default'), 'standard deviation σ')],
      ] as [string, number | null][];
    },
  },
  linear: {
    files: ['parity/linear-fe.json', 'parity/linear-re.json'],
    label: "Relative differences between pprof_py and R's lm and lme4's lmer, on a log scale",
    band: null,
    rows: ([fe, re]: Parity[]) => {
      const at = (id: string) => fe.cases.find((x) => x.id === id);
      const reml = (id: string, fit: string) => re.cases.find((x) => x.id === id && x.criterion === 'reml' && x.fit === fit);
      return [
        ['Coefficients, base case', worst(at('lin-base'), 'coefficient')],
        ['Provider effects, base case', worst(at('lin-base'), 'provider effect')],
        ['Their variances, base case', worst(at('lin-base'), 'variance of a provider effect')],
        ['Coefficients, shifted features', worst(at('lin-shifted'), 'coefficient')],
        ['Provider effects, 2,000 providers', worst(at('lin-many'), 'provider effect')],
        ['Random: σα, base case', worst(reml('lre-base', 'tight'), 'provider standard deviation σα')],
        ['Random: coefficients', worst(reml('lre-base', 'tight'), 'coefficient')],
        ['Random: predicted effects', worst(reml('lre-base', 'tight'), 'predicted effect')],
        ['Random: σα, at defaults', worst(reml('lre-base', 'default'), 'provider standard deviation σα')],
      ] as [string, number | null][];
    },
  },
  standardization: {
    files: ['parity/standardization.json'],
    label: 'Relative differences between pprof_py and R pprof 1.0.3, on a log scale',
    band: null,
    rows: ([p]: Parity[]) => {
      const at = (id: string) => p.cases.find((x) => x.id === id);
      return [
        ['Logistic: indirect ratios, base case', worst(at('lfe-base'), 'indirect ratio')],
        ['Logistic: direct ratios, base case', worst(at('lfe-base'), 'direct ratio')],
        ['Logistic: direct rates, 500 providers', worst(at('lfe-many'), 'direct rate')],
        ['Logistic: direct ratios, clustered', worst(at('lfe-clustered'), 'direct ratio')],
        ['Linear: indirect differences, base case', worst(at('lin-base'), 'indirect difference')],
        ['Linear: direct differences, base case', worst(at('lin-base'), 'direct difference')],
        ['Linear: differences, shifted features', worst(at('lin-shifted'), 'indirect difference')],
        ['Random: direct ratios, base case', worst(at('lgre-base'), 'direct ratio')],
        ['Random: direct ratios, 500 providers', worst(at('lgre-many'), 'direct ratio')],
      ] as [string, number | null][];
    },
  },
  'provider-tests': {
    files: ['parity/provider-tests.json'],
    label: 'Relative differences between pprof_py and R pprof 1.0.3, on a log scale',
    band: null,
    rows: ([p]: Parity[]) => {
      const at = (id: string) => p.cases.find((x) => x.id === id);
      return [
        ['Logistic: exact z, base case', worst(at('lfe-base'), 'exact z')],
        ['Logistic: exact p-values, base case', worst(at('lfe-base'), 'exact p-value')],
        ['Logistic: score z, base case', worst(at('lfe-base'), 'score z')],
        ['Logistic: exact z, 500 providers', worst(at('lfe-many'), 'exact z')],
        ['Logistic: exact z, clustered records', worst(at('lfe-clustered'), 'exact z')],
        ['Logistic: exact p-values, 600 providers', worst(at('lfe-zero-events'), 'exact p-value')],
        ['Linear: p-values, base case', worst(at('lin-base'), 'p-value')],
        ['Linear: p-values, 2,000 providers', worst(at('lin-many'), 'p-value')],
        ['Random: Wald z, base case', worst(at('lgre-base'), 'Wald z')],
        ['Random: Wald z, 500 providers', worst(at('lgre-many'), 'Wald z')],
      ] as [string, number | null][];
    },
  },
};

/** The precision dot plot, with rows computed from a model's generated parity file. */
export function PrecisionFromFixtures({ model = 'cox' }: { model?: keyof typeof MODELS }) {
  const m = MODELS[model];
  const rows = m.rows(m.files.map((f) => generated<Parity>(f)))
    .filter((r): r is [string, number] => typeof r[1] === 'number')
    .map(([label, v]) => ({ label, value: v }));
  return <PrecisionPlot rows={rows} band={m.band} label={m.label} />;
}
