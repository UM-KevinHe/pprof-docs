// API pages for R, parsed from the roxygen-generated Rd files.
import { read, write, commit, sourceUrl, lineOf, symbols } from './lib.mjs';

function braced(s, start) {                       // s[start] is "{": the content and the index after the matching "}"
  let depth = 0, out = '';
  for (let j = start; j < s.length; j++) {
    const c = s[j];
    if (c === '\\' && (s[j + 1] === '{' || s[j + 1] === '}')) { out += s[j + 1]; j++; continue; }
    if (c === '{') { if (depth++ > 0) out += c; continue; }
    if (c === '}') { if (--depth === 0) return [out, j + 1]; out += c; continue; }
    out += c;
  }
  return [out, s.length];
}
const block = (src, tag) => { const i = src.indexOf('\\' + tag + '{'); return i < 0 ? null : braced(src, i + tag.length + 1)[0]; };
function items(src) {
  const res = []; let k = 0;
  while ((k = src.indexOf('\\item{', k)) >= 0) {
    const [name, e1] = braced(src, k + 5);
    const [desc, e2] = braced(src, e1);
    res.push({ name: clean(name), description: clean(desc) }); k = e2;
  }
  return res;
}
function clean(t) {
  if (!t) return '';
  return t
    .replace(/\\code\{\\link\[[^\]]*\]\{([^}]*)\}\}/g, '`$1`')
    .replace(/\\link\[[^\]]*\]\{([^}]*)\}/g, '$1')
    .replace(/\\link\{([^}]*)\}/g, '$1')
    .replace(/\\code\{([^}]*)\}/g, '`$1`')
    .replace(/\\eqn\{([^}]*)\}/g, '$$$1$$')
    .replace(/\\emph\{([^}]*)\}/g, '*$1*')
    .replace(/\\strong\{([^}]*)\}/g, '**$1**')
    .replace(/\\(?:itemize|describe|enumerate)\{/g, '')
    .replace(/\s+/g, ' ').trim();
}
const desc = read('pprof', 'DESCRIPTION');
const version = /^Version:\s*(\S+)/m.exec(desc)[1];
for (const s of symbols.r) {
  const rd = read('pprof', s.rd);
  const rFile = (/Please edit documentation in (\S+)/.exec(rd) || [])[1];
  const rSrc = rFile ? read('pprof', rFile) : '';
  const value = block(rd, 'value') || '';
  const valueIntro = clean(value.split('\\item{')[0]);
  write(`api/r/${s.symbol}.json`, {
    lang: 'r', package: 'pprof', version, symbol: s.symbol, title: s.title ?? `${s.symbol}()`, model: s.model,
    summary: clean(block(rd, 'title')),
    description: [clean(block(rd, 'description')), clean(block(rd, 'details'))].filter(Boolean),
    signatures: [(block(rd, 'usage') || '').trim()],
    paramGroups: [{ title: 'Arguments', params: items(block(rd, 'arguments') || '') }],
    value: { intro: valueIntro, items: items(value) },
    example: { language: 'r', code: (block(rd, 'examples') || '').trim(), source: s.rd },
    source: { repo: 'UM-KevinHe/pprof', path: rFile || s.rd, commit: commit('pprof'),
      url: sourceUrl('pprof', rFile || s.rd, rFile ? lineOf(rSrc, s.anchor ?? `${s.symbol} <- function`) : undefined) },
  });
}
