import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DepthRail } from '@/components/DepthRail';
import { Status } from '@/components/Status';
import { apiHref, capabilities, LANG_NAME, LANGS, model } from '@/lib/data';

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
      </div>
      <div className="wrap reading">
        <DepthRail title="From idea to evidence" items={DEPTHS} />
        <article className="flow prose"><Content /></article>
      </div>
    </>
  );
}
