// Shared helpers for the generators. Every generator reads the pinned source repositories in .repos/
// (see repos.json and `npm run sync`) and writes JSON under generated/, which the site imports at build time.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';

export const ROOT = process.cwd();
export const repos = JSON.parse(readFileSync(join(ROOT, 'repos.json'), 'utf8'));
export const symbols = JSON.parse(readFileSync(join(ROOT, 'scripts/api-symbols.json'), 'utf8'));
export const repoPath = (name, ...p) => join(ROOT, '.repos', name, ...p);

export function read(name, p) {
  const f = repoPath(name, p);
  if (!existsSync(f)) throw new Error(`Missing .repos/${name}/${p}. Run \`npm run sync\` first.`);
  return readFileSync(f, 'utf8');
}
export function commit(name) {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoPath(name) }).toString().trim(); }
  catch { return repos.find((r) => r.name === name).commit; }
}
export function sourceUrl(name, path, line) {
  const r = repos.find((x) => x.name === name);
  return `${r.url.replace(/\.git$/, '')}/blob/${commit(name)}/${path}${line ? '#L' + line : ''}`;
}
export function lineOf(text, needle) {
  const i = text.indexOf(needle);
  return i < 0 ? undefined : text.slice(0, i).split('\n').length;
}
export function write(p, data) {
  const f = join(ROOT, 'generated', p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(data, null, 2) + '\n');
  console.log('  wrote generated/' + p);
}
/** The first fenced code block of `lang` after a Markdown heading. */
export function exampleAfter(markdown, heading, lang) {
  const i = markdown.indexOf(heading);
  if (i < 0) return null;
  const m = new RegExp('```' + lang + '\\n([\\s\\S]*?)\\n```').exec(markdown.slice(i));
  return m ? m[1] : null;
}
