// Algorithm pages: where each algorithm lives in the three packages, and how its implementation was checked.
// Source anchors are searched in the pinned commits, so a renamed or moved function fails the build
// instead of leaving a stale link.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read, write, commit, sourceUrl } from './lib.mjs';

const config = JSON.parse(readFileSync(join(ROOT, 'scripts/algorithm-sources.json'), 'utf8'));
const matrix = read('pprof_spark', 'docs/parity/matrix.md').split('\n');

function anchor(src, needles) {
  for (const n of needles) { const i = src.indexOf(n); if (i >= 0) return { i, needle: n }; }
  return null;
}
for (const [slug, cfg] of Object.entries(config)) {
  const sources = cfg.sources.map((s) => {
    const src = read(s.repo, s.file);
    const a = anchor(src, s.from);
    if (!a) throw new Error(`${slug}: none of ${JSON.stringify(s.from)} found in ${s.repo}/${s.file}. Update scripts/algorithm-sources.json.`);
    const start = src.slice(0, a.i).split('\n').length;
    let end;
    if (s.to) { const j = src.indexOf(s.to, a.i + 1); if (j > 0) end = src.slice(0, j).split('\n').length - 1; }
    const url = sourceUrl(s.repo, s.file) + `#L${start}` + (end && end > start ? `-L${end}` : '');
    return { package: s.package, piece: s.piece, repo: s.repo, file: s.file, start, end: end ?? null, url, commit: commit(s.repo) };
  });
  const parity = (cfg.parity ?? []).map((p) => {
    const row = matrix.find((l) => l.startsWith('|') && (p.match ? l.split('|')[1]?.trim().startsWith(p.match) : l.split('|')[1]?.includes(`(${p.id})`)));
    if (!row) throw new Error(`${slug}: parity row ${p.match ?? `(${p.id})`} not found in docs/parity/matrix.md`);
    const cells = row.split('|').slice(1, -1).map((c) => c.trim());
    const status = cells[cells.length - 1];
    const ratios = [...status.matchAll(/T-([a-z]+) ([0-9.]+(?:e-?\d+)?)(?: \(([^)]*)\))?/g)]
      .map((m) => ({ cls: `T-${m[1]}`, ratio: Number(m[2]), case: m[3] ?? null }));
    return {
      id: p.id ?? p.match, label: p.label,
      status: status.includes('parity-verified') ? 'parity-verified' : status.includes('in progress') ? 'in progress' : 'other',
      experimental: status.includes('Experimental'),
      ratios,
    };
  });
  const tables = {};
  for (const t of cfg.tables ?? []) {
    const lines = read(t.repo, t.file).split('\n');
    const at = lines.findIndex((l) => l.startsWith(t.header));
    if (at < 0) throw new Error(`${slug}: table "${t.header}" not found in ${t.repo}/${t.file}`);
    const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
    const rows = [];
    for (let k = at + 2; k < lines.length && lines[k].startsWith('|'); k++) rows.push(cells(lines[k]));
    tables[t.id] = { header: cells(lines[at]), rows, url: sourceUrl(t.repo, t.file) + `#L${at + 1}`, file: t.file, commit: commit(t.repo) };
  }
  const datasets = {};
  for (const d of cfg.datasets ?? []) {
    const [head, ...lines] = read(d.repo, d.file).trim().split('\n');
    const columns = head.split(',');
    datasets[d.id] = { columns, rows: lines.map((l) => l.split(',').map(Number)), url: sourceUrl(d.repo, d.file), file: d.file, commit: commit(d.repo) };
  }
  write(`algorithms/${slug}.json`, { slug, sources, parity, tables, datasets, matrix: { url: sourceUrl('pprof_spark', 'docs/parity/matrix.md'), commit: commit('pprof_spark') } });
}
