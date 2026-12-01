import katex from 'katex';
/** TeX rendered at build time to MathML; the browser draws it with STIX Two Math. */
export function Tex({ tex, display = false }: { tex: string; display?: boolean }) {
  return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { output: 'mathml', displayMode: display, throwOnError: false }) }} />;
}
