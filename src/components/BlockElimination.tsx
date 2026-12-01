import katex from 'katex';
import { BlockEliminationView, type ElimStep } from './BlockEliminationView';

const tex = (t: string) => katex.renderToString(t, { output: 'mathml', displayMode: true, throwOnError: false });

/** SerBIN's elimination in four steps; equations rendered to MathML at build time. */
export function BlockElimination() {
  const steps: ElimStep[] = [
    { title: 'The Newton system', on: ['H', 'B', 'C'], corner: 'C',
      text: 'Every step of Newton’s method solves this system. Formed whole, its matrix holds (m + p)² numbers.',
      html: tex('\\begin{pmatrix} H & B \\\\ B^{\\top} & C \\end{pmatrix}\\begin{pmatrix} \\Delta\\gamma \\\\ \\Delta\\beta \\end{pmatrix} = \\begin{pmatrix} g \\\\ g_\\beta \\end{pmatrix}') },
    { title: 'The provider block is diagonal', on: ['H', 'B'], corner: 'C',
      text: 'A record belongs to one provider, so each provider’s equation involves only its own effect and the shared coefficients.',
      html: tex('h_i\\,\\Delta\\gamma_i + b_i^{\\top}\\Delta\\beta = g_i') },
    { title: 'Eliminate the provider effects', on: ['B', 'C'], corner: 'S',
      text: 'Solving each provider’s equation and substituting it into the last block row leaves a p × p system, the Schur complement.',
      html: tex('S\\,\\Delta\\beta = r, \\qquad S = C - \\sum_i \\frac{b_i b_i^{\\top}}{h_i}') },
    { title: 'Back-substitute', on: ['H'], corner: 'S',
      text: 'With Δβ known, each provider’s step follows from its own sums, independently of every other provider.',
      html: tex('\\Delta\\gamma_i = \\frac{g_i}{h_i} - \\bar Z_i^{\\top}\\Delta\\beta, \\qquad \\bar Z_i = \\frac{b_i}{h_i}') },
  ];
  return <BlockEliminationView steps={steps} />;
}
