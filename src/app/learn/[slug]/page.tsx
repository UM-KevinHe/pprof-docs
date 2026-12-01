import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DepthRail } from '@/components/DepthRail';
import { lessons } from '@/lib/data';

export const dynamicParams = false;
export function generateStaticParams() {
  return lessons().lessons.map((l) => ({ slug: l.slug }));
}
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const { slug } = await params;
  return { title: `${lessons().lessons.find((l) => l.slug === slug)?.title ?? 'Lesson'}: pprof lessons` };
}

export default async function LessonPage({ params }: P) {
  const { slug } = await params;
  const all = lessons();
  const lesson = all.lessons.find((l) => l.slug === slug);
  if (!lesson) notFound();
  const track = all.tracks.find((t) => t.id === lesson.track);
  const inTrack = all.lessons.filter((l) => l.track === lesson.track).sort((a, b) => a.order - b.order);
  const i = inTrack.findIndex((l) => l.slug === slug);
  const prev = inTrack[i - 1], next = inTrack[i + 1];
  const { default: Content } = await import(`../../../../content/lessons/${slug}.mdx`);
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li><Link href="/learn/">Learn</Link></li><li>{track?.title}</li><li>Lesson {lesson.order}</li></ol>
        <h1>{lesson.title}</h1>
        <p className="lede">{lesson.lede}</p>
        <div className="lesson-meta">
          <span>About {lesson.minutes} minutes</span>
          {prev ? <span>Follows: <Link href={`/learn/${prev.slug}/`}>{prev.title}</Link></span> : lesson.needs && <span>You need: {lesson.needs}</span>}
          <span>Uses: {lesson.uses.map((u, k) => <span key={u}>{k > 0 && ', '}<code className="inline">{u}</code></span>)}</span>
        </div>
      </div>
      <div className="wrap reading">
        <DepthRail title={`${track?.title}, lesson ${lesson.order}`} items={lesson.sections} />
        <article className="flow prose">
          <Content />
          <div className="next-steps">
            {prev ? <Link href={`/learn/${prev.slug}/`}><span className="dir">Previous</span><span className="t">{prev.title}</span></Link> : <Link href="/learn/"><span className="dir">All lessons</span><span className="t">Learn</span></Link>}
            {next ? <Link href={`/learn/${next.slug}/`}><span className="dir">Next</span><span className="t">{next.title}</span></Link> : <Link href="/learn/"><span className="dir">Coming next</span><span className="t">{track?.next ?? 'More lessons'}</span></Link>}
          </div>
        </article>
      </div>
    </>
  );
}
