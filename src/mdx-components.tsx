import type { MDXComponents } from 'mdx/types';
import Link from 'next/link';
import type { AnchorHTMLAttributes } from 'react';
import { CodeTabs } from '@/components/CodeTabs';
import { Depth } from '@/components/Depth';
import { Equation } from '@/components/Equation';
import { Figure } from '@/components/Figure';
import { Note } from '@/components/Note';
import { ParityDigits } from '@/components/ParityDigits';
import { PrecisionFromFixtures } from '@/components/PrecisionFromFixtures';
import { RiskSets } from '@/components/RiskSets';

function A({ href = '', ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return href.startsWith('/') ? <Link href={href} {...props} /> : <a href={href} {...props} />;
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { ...components, a: A, CodeTabs, Depth, Equation, Figure, Note, ParityDigits, PrecisionFromFixtures, RiskSets };
}
