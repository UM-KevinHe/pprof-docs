import Link from 'next/link';
import { ArrowheadCost } from '@/components/ArrowheadCost';
import { algorithms, LANG_NAME, type Algorithm } from '@/lib/data';

export const metadata = { title: 'Algorithms: pprof' };

function Packages({ a }: { a: Algorithm }) {
  return (
    <span className="pkgs-inline">
      {a.packages.map((l) => <span key={l} className="pk">{LANG_NAME[l]}</span>)}
      {a.partial?.map((l) => <span key={l} className="pk is-partial" title="In progress">{LANG_NAME[l]}</span>)}
    </span>
  );
}

function Row({ a }: { a: Algorithm }) {
  const inner = (
    <>
      <span className="nm">{a.name}</span>
      <span className="ds">{a.summary}{!a.page && !a.see && <span className="planned"> Page planned.</span>}</span>
      <span className="use">{a.usedBy}</span>
      <Packages a={a} />
    </>
  );
  const href = a.page ? `/algorithms/${a.slug}/` : a.see;
  return <li>{href ? <Link href={href}>{inner}</Link> : <div>{inner}</div>}</li>;
}

export default function Algorithms() {
  const all = algorithms();
  const featured = all.algorithms.find((a) => a.slug === 'serbin');
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Algorithms</li></ol>
        <h1>Algorithms</h1>
        <p className="lede">How pprof computes. Each method is explained from the problem it solves to the lines of source that implement it, with its cost, its failure modes and how it was checked.</p>
      </div>
      <div className="wrap hub">
        <nav className="hub-toc" aria-label="On this page">
          <ol>
            <li><a href="#featured">{featured?.name}</a></li>
            {all.groups.map((g) => <li key={g.id}><a href={`#${g.id}`}>{g.title}</a></li>)}
            <li><a href="#anatomy">Every algorithm page</a></li>
          </ol>
        </nav>
        <div className="hub-main">
          {featured && (
            <section aria-labelledby="featured">
              <h2 id="featured">{featured.title}</h2>
              <p className="hub-lead">{featured.lede}</p>
              <figure className="plate" style={{ marginBottom: 14 }}><ArrowheadCost m={1000000} id="m-hub" /></figure>
              <p><Link className="btn primary" href={`/algorithms/${featured.slug}/`}>Read SerBIN in seven parts</Link></p>
            </section>
          )}
          {all.groups.map((g) => (
            <section key={g.id} aria-labelledby={g.id}>
              <h2 id={g.id}>{g.title}</h2>
              <ul className="algo-list">{all.algorithms.filter((a) => a.group === g.id).map((a) => <Row key={a.slug} a={a} />)}</ul>
            </section>
          ))}
          <section aria-labelledby="anatomy">
            <h2 id="anatomy">What every algorithm page holds</h2>
            <p className="hub-lead">The same seven parts in the same order, modeled on pprof_spark&rsquo;s tutorials, so a statistician and an engineer can each find their part.</p>
            <ol className="anatomy">
              <li><b>Problem</b>What fails without it.</li>
              <li><b>Derivation</b>The mathematics, with numbered equations.</li>
              <li><b>Algorithm</b>The steps, as the code takes them.</li>
              <li><b>Cost</b>Time and memory in n, m and p.</li>
              <li><b>Source</b>File and lines in each package.</li>
              <li><b>Failure modes</b>What breaks it, and the guard.</li>
              <li><b>Validation</b>Which reference, which tolerance.</li>
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
