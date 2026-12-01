import Link from 'next/link';
import { lessons } from '@/lib/data';

export const metadata = { title: 'Learn: pprof' };

export default function Learn() {
  const all = lessons();
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Learn</li></ol>
        <h1>Learn</h1>
        <p className="lede">Lessons that build provider profiling from the ground up, with figures you can move. Each ends in the code that does the same thing in R, Python or Spark.</p>
      </div>
      <div className="wrap" style={{ paddingBottom: 96, maxWidth: 980 }}>
        {all.tracks.map((t) => (
          <section key={t.id} aria-labelledby={`track-${t.id}`}>
            <h2 id={`track-${t.id}`}>{t.title}</h2>
            <ol className="lesson-list">
              {all.lessons.filter((l) => l.track === t.id).sort((a, b) => a.order - b.order).map((l) => (
                <li key={l.slug}>
                  <Link href={`/learn/${l.slug}/`}>
                    <span className="n">{l.order}</span>
                    <span><span className="t">{l.title}</span><span className="d">{l.lede}</span><span className="m">About {l.minutes} minutes</span></span>
                  </Link>
                </li>
              ))}
              {t.next && <li className="planned"><span className="n">+</span><span><span className="t">{t.next}</span><span className="m">Planned</span></span></li>}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
