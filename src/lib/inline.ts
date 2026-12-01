import katex from 'katex';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const md = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>');

/** The little Markdown that generated descriptions use: `code`, **strong**, *emphasis* and $TeX$, rendered as MathML. */
export function inline(text: string) {
  return text.split(/(\$[^$]+\$)/g).map((part) =>
    part.length > 2 && part.startsWith('$') && part.endsWith('$')
      ? katex.renderToString(part.slice(1, -1), { output: 'mathml', throwOnError: false })
      : md(part),
  ).join('');
}
