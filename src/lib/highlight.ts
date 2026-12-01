import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import r from 'highlight.js/lib/languages/r';
import scala from 'highlight.js/lib/languages/scala';
hljs.registerLanguage('python', python);
hljs.registerLanguage('r', r);
hljs.registerLanguage('scala', scala);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Highlighted HTML for a code sample, at build time. */
export function highlight(code: string, lang: string) {
  try { return hljs.highlight(code, { language: lang }).value; } catch { return esc(code); }
}
