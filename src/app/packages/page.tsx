import Link from 'next/link';
import { apiIndex, LANG_NAME, LANGS } from '@/lib/data';

export const metadata = { title: 'Packages: pprof' };
const INSTALL = {
  r: 'remotes::install_github("UM-KevinHe/pprof")',
  python: 'pip install git+https://github.com/UM-KevinHe/pprof_py',
  spark: 'sbt numerics/package engine/package app/package',
};

export default function Packages() {
  const index = apiIndex();
  return (
    <>
      <div className="wrap page-head">
        <ol className="crumbs"><li><Link href="/">pprof</Link></li><li>Packages</li></ol>
        <h1>Packages</h1>
        <p className="lede">One set of definitions, three implementations. Every API page here is generated from its package&rsquo;s source at a pinned commit.</p>
      </div>
      <div className="wrap" style={{ paddingBottom: 80 }}>
        <div className="pkgs">
          {LANGS.map((l) => {
            const entries = index.filter((e) => e.lang === l);
            return (
              <div className="pkg" key={l} data-pkg={l}>
                <h3>{LANG_NAME[l]} <span className="ver">{entries[0] ? `${entries[0].package} ${entries[0].version}` : ''}</span></h3>
                <pre>{INSTALL[l]}</pre>
                <ul style={{ paddingLeft: 18, marginTop: 14 }}>
                  {entries.map((e) => <li key={e.symbol}><Link href={`/packages/${e.lang}/api/${e.symbol}/`}><code>{e.title}</code></Link> {e.summary}</li>)}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
