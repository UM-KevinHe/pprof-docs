import Link from 'next/link';
import { SearchBox } from '@/components/SearchBox';
export const metadata = { title: 'Search: pprof' };
export default function Search() {
  return (
    <div className="wrap page-head" style={{ paddingBottom: 96, maxWidth: 900 }}>
      <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Search</li></ol>
      <h1>Search</h1>
      <SearchBox />
    </div>
  );
}
