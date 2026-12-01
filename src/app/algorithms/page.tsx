import Link from 'next/link';
export const metadata = { title: 'Algorithms: pprof' };
export default function Page() {
  return (
    <div className="wrap page-head" style={{ paddingBottom: 96 }}>
      <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Algorithms</li></ol>
      <h1>Algorithms</h1>
      <p className="notice">The algorithm pages move here next, starting with SerBIN, each in seven parts: problem, derivation, algorithm, cost, source, failure modes and validation. Their designs are in the documentation prototype; this site migrates them one page at a time, starting from <Link href="/models/cox/">the Cox model</Link>. SerBIN&rsquo;s derivation is already in <Link href="/learn/probability-to-provider-effect/#thousands">the first lesson</Link>.</p>
    </div>
  );
}
