import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DepthRail } from '@/components/DepthRail';
import { Status } from '@/components/Status';
import { algorithms, capabilities, LANG_NAME, LANGS } from '@/lib/data';

export const dynamicParams = false;
export function generateStaticParams() {
  return algorithms().algorithms.filter((a) => a.page).map((a) => ({ slug: a.slug }));
}
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const { slug } = await params;
  return { title: `${algorithms().algorithms.find((a) => a.slug === slug)?.name ?? 'Algorithm'}: pprof algorithms` };
}

/** Every algorithm page has the same seven parts, in the same order. */
const PARTS = [
  { id: 'problem', label: 'Problem' }, { id: 'derivation', label: 'Derivation' }, { id: 'algorithm', label: 'Algorithm' },
  { id: 'cost', label: 'Cost' }, { id: 'source', label: 'Source' }, { id: 'failures', label: 'Failure modes' }, { id: 'validation', label: 'Validation' },
];

export default async function AlgorithmPage({ params }: P) {
  const { slug } = await params;
  const all = algorithms();
  const a = all.algorithms.find((x) => x.slug === slug && x.page);
  if (!a) notFound();
  const group = all.groups.find((g) => g.id === a.group);
  const model = a.model ? capabilities().models.find((m) => m.id === a.model) : undefined;
  const { default: Content } = await import(`../../../../content/algorithms/${slug}.mdx`);
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li><Link href="/algorithms/">Algorithms</Link></li><li>{group?.title}</li><li>{a.name}</li></ol>
        <h1>{a.title ?? a.name}</h1>
        {a.lede && <p className="lede">{a.lede}</p>}
        <div className="statusbar">
          {LANGS.filter((l) => a.packages.includes(l)).map((l) => (
            <div key={l}>
              <span className="lang">{LANG_NAME[l]}</span>
              {a.entry?.[l] && <code>{a.entry[l]}</code>}
              {model && <Status impl={model[l]} long />}
            </div>
          ))}
          {model && <div><span className="lang">Used by</span><Link href={model.page ? `/models/${model.id}/` : '/models/'}>{model.name}</Link></div>}
        </div>
      </div>
      <div className="wrap reading">
        <DepthRail title="Seven parts" items={PARTS} />
        <article className="flow prose"><Content /></article>
      </div>
    </>
  );
}
