import { generated } from '@/lib/data';
import { NewtonHalvingView, type CoxRow } from './NewtonHalvingView';

type Data = { datasets: Record<string, { columns: string[]; rows: number[][]; file: string }> };

/** The Newton figure on pprof_spark's tiny-ties fixture, read from the repository when the site is built. */
export function NewtonHalving() {
  const d = generated<Data>('algorithms/newton-halving.json').datasets['tiny-ties'];
  const col = (name: string) => d.columns.indexOf(name);
  const rows: CoxRow[] = d.rows.map((r) => ({ time: r[col('time')], event: r[col('event')] === 1, x: r[col('x1')] }));
  return <NewtonHalvingView rows={rows} fixture="tiny-ties" />;
}
