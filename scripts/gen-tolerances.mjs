// Tolerance classes, read from the table in pprof_spark's project context.
import { read, write, commit, sourceUrl, lineOf } from './lib.mjs';
const md = read('pprof_spark', 'docs/PROJECT_CONTEXT.md');
const rows = md.split('\n')
  .filter((l) => /^\| T-[a-z]+ \|/.test(l))
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
  .filter((c) => c.length === 3)
  .map(([name, compares, limit]) => ({ name, compares, limit }));
if (!rows.length) throw new Error('No tolerance table found in docs/PROJECT_CONTEXT.md');
const line = lineOf(md, '| T-fn |');
write('validation/tolerances.json', { source: { repo: 'pprof_spark', commit: commit('pprof_spark'), url: sourceUrl('pprof_spark', 'docs/PROJECT_CONTEXT.md', line) }, classes: rows });
