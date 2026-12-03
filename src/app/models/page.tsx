import Link from 'next/link';
import { Status } from '@/components/Status';
import { Tex } from '@/components/Tex';
import { apiHref, capabilities, LANG_NAME, LANGS, modelHref } from '@/lib/data';
import { miniGlyph } from '@/lib/glyphs';

export const metadata = { title: 'Models: pprof' };

export default function Models() {
  const cap = capabilities();
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Models</li></ol>
        <div className="cat-intro">
          <div>
            <h1>Models</h1>
            <p className="lede">Organized by the outcome you model and by how providers enter it. Each row shows which packages implement the model and how far each implementation has been verified.</p>
          </div>
          <aside className="ladder-legend" aria-label="How to read the status bars">
            <dl>
              <dt><span className="ladder" data-level="1"><i /><i /><i /><i /></span>Planned</dt><dd>On a roadmap; no code yet.</dd>
              <dt><span className="ladder" data-level="2"><i /><i /><i /><i /></span>In progress</dt><dd>Code exists; not complete or not yet checked.</dd>
              <dt><span className="ladder" data-level="3"><i /><i /><i /><i /></span>Available</dt><dd>Implemented and tested within its package.</dd>
              <dt><span className="ladder" data-level="4"><i /><i /><i /><i /></span>Verified</dt><dd>Matches an independent reference within stated tolerances.</dd>
            </dl>
            <p>A lifecycle tag such as <span className="life">Experimental</span> says whether the interface may still change. <Link href="/validation/#status">How to read a status</Link></p>
          </aside>
        </div>
      </div>
      <div className="wrap">
        <div className="cat-table">
          {cap.groups.map((g) => {
            const rows = cap.models.filter((m) => m.group === g.id);
            return (
              <section className="cat-group" key={g.id} aria-label={g.title}>
                <header>
                  <h2>{g.title}<span className="n">{rows.length}</span></h2>
                  <span className="colhead col-r">R</span><span className="colhead col-python">Python</span><span className="colhead col-spark">Spark</span>
                </header>
                {rows.map((m) => (
                  <div className={`cat-row${m.page ? ' is-designed' : ''}`} key={m.id}>
                    <span className="glyph" dangerouslySetInnerHTML={{ __html: miniGlyph(m.glyph) }} />
                    <div className="what">
                      <h3>{modelHref(m) ? <Link href={modelHref(m)!}>{m.name}</Link> : m.name}</h3>
                      <p>{m.summary}{m.lesson && <> <Link href={`/learn/${m.lesson}/`}>Lesson</Link></>}</p>
                      <div className="eqline">{m.equation ? <Tex tex={m.equation} /> : m.note}</div>
                    </div>
                    <div className="impls">
                      {LANGS.map((l) => {
                        const impl = m[l];
                        const shown = impl.api && (impl.status === 'in-progress' || impl.status === 'available' || impl.status === 'verified');
                        return (
                          <div className={`impl col-${l}`} key={l}>
                            <span className="mobile-lang">{LANG_NAME[l]}</span>
                            <Status impl={impl} />
                            {shown ? (impl.ref ? <Link href={apiHref(impl.ref)}><code>{impl.api}</code></Link> : <code>{impl.api}</code>) : <code>&nbsp;</code>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
        <p className="cat-note">Statuses live in content/capabilities.yaml, the single place they are edited. Rows with a linked name have a model page, or a section of one; linked function names have an API page.</p>
      </div>
    </>
  );
}
