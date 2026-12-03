import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LensSync } from '@/components/LensSync';
import { Status } from '@/components/Status';
import { apiDoc, apiHref, apiIndex, capabilities, LANG_NAME, LANGS, type Lang } from '@/lib/data';
import { highlight } from '@/lib/highlight';
import { inline } from '@/lib/inline';

export const dynamicParams = false;
export function generateStaticParams() {
  return apiIndex().map((e) => ({ lang: e.lang, symbol: e.symbol }));
}
type P = { params: Promise<{ lang: string; symbol: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, symbol } = await params;
  const d = apiDoc(lang, symbol);
  return { title: `${d.title} in ${LANG_NAME[d.lang]}: pprof` };
}

const TEXT = { fontSize: 15.5, lineHeight: 1.6, maxWidth: '72ch' } as const;
/** Consecutive paragraphs marked "• " were a list in the source, and are shown as one. */
function listed(paras: string[]) {
  const out: (string | string[])[] = [];
  for (const p of paras) {
    const last = out[out.length - 1];
    if (!p.startsWith('• ')) out.push(p);
    else if (Array.isArray(last)) last.push(p.slice(2));
    else out.push([p.slice(2)]);
  }
  return out;
}

export default async function ApiPage({ params }: P) {
  const { lang, symbol } = await params;
  const index = apiIndex();
  if (!index.some((e) => e.lang === lang && e.symbol === symbol)) notFound();
  const d = apiDoc(lang, symbol);
  const m = d.model ? capabilities().models.find((x) => x.id === d.model) : undefined;
  const impl = m?.[d.lang];
  const targets: Partial<Record<Lang, string>> = {};
  if (m) for (const l of LANGS) if (m[l].ref) targets[l] = apiHref(m[l].ref!);
  const exLang = d.example?.language ?? (d.lang === 'spark' ? 'scala' : d.lang);
  return (
    <div className="wrap api">
      <LensSync lang={d.lang} targets={targets} />
      <nav className="api-tree" aria-label="API reference">
        <p className="pkgname">{d.package} {d.version}</p>
        <ul>
          {index.filter((e) => e.lang === d.lang).map((e) => (
            <li key={e.symbol}><Link href={`/packages/${e.lang}/api/${e.symbol}/`} aria-current={e.symbol === d.symbol ? 'true' : undefined}>{e.title}</Link></li>
          ))}
        </ul>
      </nav>
      <article className="api-main">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li><Link href="/packages/">Packages</Link></li><li>{d.package}</li></ol>
        <h1>{d.title}</h1>
        <p className="lede">{d.summary}</p>
        {impl && m && (
          <div className="callout"><Status impl={impl} long /> <span style={{ marginLeft: 12 }}>Model: <Link href={m.page ? `/models/${m.id}/` : '/models/'}>{m.name}</Link></span></div>
        )}
        {listed(d.description).map((p, i) => typeof p === 'string'
          ? <p key={i} style={TEXT} dangerouslySetInnerHTML={{ __html: inline(p) }} />
          : <ul key={i} style={{ ...TEXT, paddingLeft: '1.25em' }}>{p.map((x, k) => <li key={k} style={{ marginBottom: 6 }} dangerouslySetInnerHTML={{ __html: inline(x) }} />)}</ul>)}
        <h2 id="signature">Signature</h2>
        {d.signatures.map((s, i) => <pre className="sig" key={i}>{s}</pre>)}
        <h2 id="parameters">Parameters</h2>
        {d.paramGroups.map((g) => (
          <section key={g.title}>
            {d.paramGroups.length > 1 && <h3 style={{ fontFamily: 'var(--f-mono)', fontSize: 16, margin: '26px 0 8px' }}>{g.title}</h3>}
            {g.intro && <p style={{ fontSize: 14.5, color: 'var(--ink-2)', maxWidth: '72ch' }} dangerouslySetInnerHTML={{ __html: inline(g.intro) }} />}
            <div className="params">
              {g.params.map((p) => (
                <div className="param" key={p.name}>
                  <div className="name">{p.name}{p.type && <span className="type">{p.type}</span>}{p.default && <span className="def">default {p.default}</span>}</div>
                  <div className="desc">{p.description ? <p dangerouslySetInnerHTML={{ __html: inline(p.description) }} /> : <p className="small">No description in the source yet.</p>}</div>
                </div>
              ))}
            </div>
          </section>
        ))}
        {d.value && (
          <>
            <h2 id="returns">Value</h2>
            {d.value.intro && <p style={{ fontSize: 15.5 }} dangerouslySetInnerHTML={{ __html: inline(d.value.intro) }} />}
            <ul className="attrs">{d.value.items.map((v) => <li key={v.name}><code>{v.name}</code><span dangerouslySetInnerHTML={{ __html: inline(v.description) }} /></li>)}</ul>
          </>
        )}
        {d.attributes && d.attributes.length > 0 && (
          <>
            <h2 id="returns">Fitted attributes</h2>
            <ul className="attrs">{d.attributes.map((a) => <li key={a.name}><code>{a.name}</code>{a.description && <span dangerouslySetInnerHTML={{ __html: inline(a.description) }} />}</li>)}</ul>
          </>
        )}
        {d.methods && d.methods.length > 0 && (
          <>
            <h2 id="methods">Methods</h2>
            <div className="table-scroll"><table className="data"><tbody>
              {d.methods.map((x) => <tr key={x.name}><td><code>{x.signature}</code></td><td>{x.summary}</td></tr>)}
            </tbody></table></div>
          </>
        )}
        {d.example?.code && (
          <>
            <h2 id="example">Example</h2>
            <div className="code">
              <div className="code-head"><span className="code-file">From {d.example.source}</span></div>
              <pre dangerouslySetInnerHTML={{ __html: highlight(d.example.code, exLang) }} />
            </div>
          </>
        )}
        <p className="generated-note">Generated from <a href={d.source.url}>{d.source.path}</a> in {d.source.repo} at commit {d.source.commit.slice(0, 7)}.</p>
      </article>
      <aside className="api-aside" aria-label="On this page">
        <h4>On this page</h4>
        <ol>
          <li><a href="#signature">Signature</a></li>
          <li><a href="#parameters">Parameters</a></li>
          {(d.value || (d.attributes && d.attributes.length > 0)) && <li><a href="#returns">Returns</a></li>}
          {d.methods && d.methods.length > 0 && <li><a href="#methods">Methods</a></li>}
          {d.example?.code && <li><a href="#example">Example</a></li>}
        </ol>
        <div className="facts">
          {impl && <div><span className="k">Status</span><Status impl={impl} long /></div>}
          <div><span className="k">Version</span>{d.package} {d.version}</div>
          <div><span className="k">Source</span><a href={d.source.url}>{d.source.path.split('/').slice(-2).join('/')}</a></div>
          {Object.keys(targets).length > 1 && (
            <div><span className="k">Other packages</span>
              {LANGS.filter((l) => l !== d.lang && targets[l]).map((l) => <Link key={l} href={targets[l]!}>{LANG_NAME[l]}: {m![l].api}</Link>)}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
