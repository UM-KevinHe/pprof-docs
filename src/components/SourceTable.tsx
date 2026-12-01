import { generated } from '@/lib/data';
import { sup } from '@/lib/draw';

type T = { header: string[]; rows: string[][]; url: string; file: string; commit: string };
const nice = (s: string) => s.replace(/(\d+(?:\.\d+)?)e([+-]?\d+)/g, (_, m: string, e: string) => `${m} × 10${sup(Number(e))}`);

/** A table read from a source repository's documentation when the site is built. */
export function SourceTable({ slug, table }: { slug: string; table: string }) {
  const t = generated<{ tables: Record<string, T> }>(`algorithms/${slug}.json`).tables[table];
  if (!t) return null;
  return (
    <div className="wide">
      <div className="table-scroll">
        <table className="data">
          <thead><tr>{t.header.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="tnum">{nice(c)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="generated-note">From <a href={t.url}>{t.file}</a> in pprof_spark at commit {t.commit.slice(0, 7)}.</p>
    </div>
  );
}
