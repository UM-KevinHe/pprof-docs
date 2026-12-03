import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DepthRail } from '@/components/DepthRail';
import { Status } from '@/components/Status';
import { algorithms, apiHref, capabilities, LANG_NAME, LANGS, lessons, model } from '@/lib/data';

export const dynamicParams = false;
export function generateStaticParams() {
  return capabilities().models.filter((m) => m.page).map((m) => ({ slug: m.id }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: `${model(slug)?.name ?? 'Model'}: pprof` };
}

const DEPTHS = [
  { id: 'idea', label: 'Idea' }, { id: 'model', label: 'Model' }, { id: 'computation', label: 'Computation' },
  { id: 'code', label: 'Code' }, { id: 'evidence', label: 'Evidence' },
];

export default async function ModelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = model(slug);
  if (!m) notFound();
  const group = capabilities().groups.find((g) => g.id === m.group);
  // The page is the hub for its model: the lesson that teaches it and the algorithm pages that compute it.
  const lesson = m.lesson ? lessons().lessons.find((l) => l.slug === m.lesson) : undefined;
  const computed = algorithms().algorithms.filter((a) => a.model === slug && a.page);
  const { default: Content } = await import(`../../../../content/models/${slug}.mdx`);
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li><Link href="/models/">Models</Link></li><li>{group?.title}</li><li>{m.name}</li></ol>
        <h1>{m.name}</h1>
        {m.lede && <p className="lede">{m.lede}</p>}
        <div className="statusbar">
          {LANGS.map((l) => (
            <div key={l}>
              <span className="lang">{LANG_NAME[l]}</span>
              {m[l].api && (m[l].ref ? <Link href={apiHref(m[l].ref!)}><code>{m[l].api}</code></Link> : <code>{m[l].api}</code>)}
              <Status impl={m[l]} long />
            </div>
          ))}
        </div>
        {(lesson || computed.length > 0) && (
          <p className="model-links">
            {lesson && <span className="grp"><span className="lbl">Learn</span><Link href={`/learn/${lesson.slug}/`}>{lesson.title}</Link></span>}
            {computed.length > 0 && <span className="grp"><span className="lbl">Computed by</span>{computed.map((a, i) => (
              <span key={a.slug}>{i > 0 && ', '}<Link href={`/algorithms/${a.slug}/`}>{a.name}</Link></span>
            ))}</span>}
          </p>
        )}
      </div>
      <div className="wrap reading">
        <DepthRail title="From idea to evidence" items={DEPTHS} />
        <article className="flow prose"><Content /></article>
      </div>
    </>
  );
}
