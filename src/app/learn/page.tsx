import Link from 'next/link';
export const metadata = { title: 'Learn: pprof' };
export default function Page() {
  return (
    <div className="wrap page-head" style={{ paddingBottom: 96 }}>
      <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Learn</li></ol>
      <h1>Learn</h1>
      <p className="notice">Lessons move here next: From a probability to a provider effect, and Standardized ratios and the funnel plot. Their designs are in the documentation prototype; this site migrates them one page at a time, starting from <Link href="/models/cox/">the Cox model</Link>.</p>
    </div>
  );
}
