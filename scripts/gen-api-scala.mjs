// API pages for pprof_spark, read from the Scala sources: method signatures and case-class fields.
// Per-field descriptions are authored in content/api-notes/spark/<Symbol>.json and merged here.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read, write, commit, sourceUrl, lineOf, symbols, exampleAfter } from './lib.mjs';

const build = read('pprof_spark', 'build.sbt');
const version = (/version\s*:=\s*"([^"]+)"/.exec(build) || [])[1] || 'unknown';
function signature(src, name) {
  const i = src.indexOf(`  def ${name}(`);
  if (i < 0) return null;
  let depth = 0, j = src.indexOf('(', i);
  for (; j < src.length; j++) { if (src[j] === '(') depth++; if (src[j] === ')' && --depth === 0) break; }
  const ret = /^\)\s*:\s*([\w\[\], ]+?)\s*=/.exec(src.slice(j));
  const params = src.slice(src.indexOf('(', i) + 1, j).replace(/\s+/g, ' ').trim();
  return `def ${name}(${params})${ret ? ': ' + ret[1].trim() : ''}`;
}
function caseClass(src, name) {
  const i = src.indexOf(`final case class ${name}(`);
  if (i < 0) throw new Error(`case class ${name} not found`);
  // The doc comment that ends right before the class: searched from the last opening, so that an earlier class's
  // comment and code are not taken with it.
  const head = src.slice(0, i), open = head.lastIndexOf('/**');
  const doc = open < 0 ? null : /^\/\*\*([\s\S]*?)\*\/\s*$/.exec(head.slice(open));
  const body = src.slice(i).split('\n) {')[0].split('\n)\n')[0];
  const fields = body.split('\n').slice(1)
    .map((l) => /^\s*(\w+):\s*(.+?)(?:\s*=\s*(.+?))?,?\s*$/.exec(l))
    .filter(Boolean)
    .map(([, n, t, d]) => ({ name: n, type: t.trim(), default: d ? d.replace(/,$/, '').trim() : null }));
  return { doc: doc ? doc[1].replace(/^\s*\* ?/gm, '').replace(/\s+/g, ' ').trim() : '', fields, line: lineOf(src, `final case class ${name}(`) };
}
for (const s of symbols.spark) {
  const src = read('pprof_spark', s.file);
  const notesFile = join(ROOT, 'content/api-notes/spark', `${s.symbol}.json`);
  const notes = existsSync(notesFile) ? JSON.parse(readFileSync(notesFile, 'utf8')) : {};
  const paramGroups = s.classes.map((c) => {
    const cc = caseClass(read('pprof_spark', c.file), c.name);
    return { title: c.title, intro: cc.doc, params: cc.fields.map((f) => ({ ...f, description: notes[c.name]?.[f.name] ?? '' })) };
  });
  const guide = read('pprof_spark', s.example.file);
  write(`api/spark/${s.symbol}.json`, {
    lang: 'spark', package: 'pprof_spark', version, symbol: s.symbol, title: s.symbol, model: s.model,
    summary: notes.summary ?? '', description: notes.description ? [notes.description] : [],
    signatures: [`object ${s.symbol} {\n  ${s.defs.map((d) => signature(src, d)).filter(Boolean).join('\n  ')}\n}`],
    paramGroups,
    example: { language: 'python', code: exampleAfter(guide, s.example.after, 'python') ?? '', source: s.example.file },
    source: { repo: 'UM-KevinHe/pprof_spark', path: s.file, commit: commit('pprof_spark'), url: sourceUrl('pprof_spark', s.file, lineOf(src, `object ${s.symbol}`)) },
  });
}
