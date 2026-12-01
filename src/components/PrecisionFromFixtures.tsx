import { generated } from '@/lib/data';
import { PrecisionPlot } from './PrecisionPlot';

type Q = { name: string; relDiff: number };
type Parity = { cases: { ties: string; fit: string; quantities: Q[] }[] };

/** The precision dot plot, with rows computed from the generated parity file. */
export function PrecisionFromFixtures() {
  const p = generated<Parity>('parity/cox.json');
  const worst = (ties: string, name: string) => {
    const c = p.cases.find((x) => x.ties === ties);
    const v = c?.quantities.filter((q) => q.name === name).map((q) => q.relDiff) ?? [];
    return v.length ? Math.max(...v) : null;
  };
  const rows = [
    ['Coefficients, Breslow ties', worst('breslow', 'coefficient')],
    ['Log partial likelihood, Breslow', worst('breslow', 'log partial likelihood')],
    ['Coefficients, Efron ties', worst('efron', 'coefficient')],
    ['Standard errors, Efron ties', worst('efron', 'standard error')],
  ].filter((r): r is [string, number] => typeof r[1] === 'number').map(([label, v]) => ({ label, value: Math.max(v, 1e-17) }));
  return <PrecisionPlot rows={rows} />;
}
