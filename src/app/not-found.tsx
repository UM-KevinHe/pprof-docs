import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="wrap page-head" style={{ paddingBottom: 96 }}>
      <h1>No page here</h1>
      <p className="lede">The address may have moved while the documentation migrates. Try <Link href="/models/">the models</Link> or <Link href="/search/">search</Link>.</p>
    </div>
  );
}
