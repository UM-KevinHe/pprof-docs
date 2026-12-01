// The list of API pages, for static routes and the package trees.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, write } from './lib.mjs';
const dir = join(ROOT, 'generated/api');
const index = [];
for (const lang of ['r', 'python', 'spark']) {
  let files = [];
  try { files = readdirSync(join(dir, lang)).filter((f) => f.endsWith('.json')); } catch { continue; }
  for (const f of files) {
    const d = JSON.parse(readFileSync(join(dir, lang, f), 'utf8'));
    index.push({ lang, symbol: d.symbol, title: d.title, summary: d.summary, model: d.model, package: d.package, version: d.version });
  }
}
write('api/index.json', index);
