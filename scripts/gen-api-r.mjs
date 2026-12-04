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
function verbatim(s, start) {                     // s[start] is "{": the text up to the matching "}", escapes kept (for TeX)
  let depth = 0;
  for (let j = start; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { j++; continue; }            // \{, \} and \\ do not open or close a group
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return [s.slice(start + 1, j), j + 1];
  }
  return [s.slice(start + 1), s.length];
}
const rawBlock = (src, tag) => { const i = src.indexOf('\\' + tag + '{'); return i < 0 ? null : verbatim(src, i + tag.length + 1)[0]; };
function items(src) {
  const res = []; let k = 0;
  while ((k = src.indexOf('\\item{', k)) >= 0) {
    const [name, e1] = verbatim(src, k + 5);
    const [desc, e2] = verbatim(src, e1);
    res.push({ name: clean(name), description: clean(desc) }); k = e2;
  }
  return res;
}
// Rd's markup, matched brace by brace, to the little Markdown the API pages render: `code`, *emphasis*, **strong**
// and $TeX$. Lists are marked so that a block can become one paragraph per item.
const ITEM = '\u0001', LIST = '\u0002', END = '\u0003';
const CODE = new Set(['code', 'verb', 'samp', 'env', 'option', 'command', 'file', 'kbd']);
function markup(s) {
  let out = '';
  for (let i = 0; i < s.length;) {
    if (s[i] !== '\\') { out += s[i++]; continue; }
    const m = /^\\([A-Za-z]+)/.exec(s.slice(i));
    if (!m) { out += s[i + 1] ?? ''; i += 2; continue; }               // \%, \{, \}, \\: the character itself
    const name = m[1]; let j = i + m[0].length;
    if (name === 'link' && s[j] === '[') j = s.indexOf(']', j) + 1;    // \link[=topic]{text}: the text
    if (s[j] !== '{') { out += name === 'item' ? ITEM : name === 'R' ? 'R' : /^l?dots$/.test(name) ? '…' : ''; i = j; continue; }
    const [arg, e] = verbatim(s, j); i = e;
    if (name === 'eqn' || name === 'deqn') {                          // \deqn is display math, $$TeX$$
      const d = name === 'deqn' ? '$$' : '$';
      out += d + arg.replace(/\s+/g, ' ').trim() + d; if (s[i] === '{') i = verbatim(s, i)[1];
    }
    else if (CODE.has(name)) out += '`' + markup(arg) + '`';
    else if (name === 'emph') out += '*' + markup(arg) + '*';
    else if (name === 'strong' || name === 'bold') out += '**' + markup(arg) + '**';
    else if (name === 'itemize' || name === 'enumerate') out += LIST + markup(arg) + END;
    else if (name === 'href') { const [text, e2] = s[i] === '{' ? verbatim(s, i) : [arg, i]; out += markup(text); i = e2; }
    else out += markup(arg);                                               // \link, \url, \pkg and the rest: their text
  }
  return out;
}
const squash = (t) => t.replace(/\s+/g, ' ').trim();
const clean = (t) => (t ? squash(markup(t).replace(/[\u0001-\u0003]/g, ' ')) : '');
function paragraphs(t) {                          // a block's text, with a list's items as paragraphs of their own, marked "• "
  if (!t) return [];
  const out = [];
  markup(t).split(new RegExp(`[${LIST}${END}]`)).forEach((seg, k) => {
    if (k % 2 === 0) { const p = squash(seg); if (p) out.push(p); }
    else seg.split(ITEM).slice(1).forEach((x) => { const p = squash(x); if (p) out.push('• ' + p); });
  });
  return out;
}
// The usage as R prints it: an S3 method's \method{generic}{class}( becomes a comment line and generic(.
const usage = (t) => (t || '').trim().replace(/\\method\{([^}]+)\}\{([^}]+)\}\(/g, "## S3 method for class '$2'\n$1(");
function example(t) {                             // the examples, without the \donttest{ } and \dontrun{ } wrappers
  let s = (t || '').trim();
  for (let i; (i = s.search(/\\dont(test|run)\{/)) >= 0;) {
    const open = s.indexOf('{', i);
    let depth = 0, j = open;
    for (; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}' && --depth === 0) break; }
    s = s.slice(0, i) + s.slice(open + 1, j).replace(/^\n/, '') + s.slice(j + 1);
  }
  return s.trim();
}
const desc = read('pprof', 'DESCRIPTION');
const version = /^Version:\s*(\S+)/m.exec(desc)[1];
for (const s of symbols.r) {
  const rd = read('pprof', s.rd);
  const rFile = (/Please edit documentation in (\S+)/.exec(rd) || [])[1];
  const rSrc = rFile ? read('pprof', rFile) : '';
  const value = rawBlock(rd, 'value') || '';
  const valueIntro = clean(value.split('\\item{')[0]);
  write(`api/r/${s.symbol}.json`, {
    lang: 'r', package: 'pprof', version, symbol: s.symbol, title: s.title ?? `${s.symbol}()`, model: s.model,
    summary: clean(rawBlock(rd, 'title')),
    description: [...paragraphs(rawBlock(rd, 'description')), ...paragraphs(rawBlock(rd, 'details'))],
    signatures: [usage(block(rd, 'usage'))],
    paramGroups: [{ title: 'Arguments', params: items(rawBlock(rd, 'arguments') || '') }],
    value: { intro: valueIntro, items: items(value) },
    example: { language: 'r', code: example(block(rd, 'examples')), source: s.rd },
    source: { repo: 'UM-KevinHe/pprof', path: rFile || s.rd, commit: commit('pprof'),
      url: sourceUrl('pprof', rFile || s.rd, rFile ? lineOf(rSrc, s.anchor ?? `${s.symbol} <- function`) : undefined) },
  });
}
