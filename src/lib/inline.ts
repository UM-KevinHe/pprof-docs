import katex from 'katex';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const md = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>');

/**
 * The little Markdown that generated descriptions use: `code`, **strong**, *emphasis*, $TeX$ and $$TeX$$ for display
 * math, rendered as MathML. Display math sits in a block of its own that scrolls sideways when it is wider than the page.
 */
export function inline(text: string) {
  return text.split(/(\$\$[^$]+\$\$|\$[^$]+\$)/g).map((part) =>
    part.length > 4 && part.startsWith('$$') && part.endsWith('$$')
      ? `<span class="api-deqn">${katex.renderToString(part.slice(2, -2), { output: 'mathml', displayMode: true, throwOnError: false })}</span>`
      : part.length > 2 && part.startsWith('$') && part.endsWith('$')
        ? katex.renderToString(part.slice(1, -1), { output: 'mathml', throwOnError: false })
        : md(part),
  ).join('');
}
