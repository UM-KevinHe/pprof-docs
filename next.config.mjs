import createMDX from '@next/mdx';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { common } from 'lowlight';
import scala from 'highlight.js/lib/languages/scala';

// GitHub Pages serves a project site under /<repository>; CI sets this from the repository name.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const withMDX = createMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [remarkGfm, remarkMath],
    // MathML output: equations render natively, with STIX Two Math, and need no script or stylesheet.
    rehypePlugins: [[rehypeKatex, { output: 'mathml' }], [rehypeHighlight, { languages: { ...common, scala } }]],
  },
});

export default withMDX({
  output: 'export',
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
});
