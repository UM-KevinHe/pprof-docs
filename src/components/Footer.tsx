import Link from 'next/link';
import { Mark } from './Mark';

export function Footer() {
  return (
    <footer className="site">
      <div className="wrap">
        <div className="cols">
          <div>
            <Link className="brand" href="/" aria-label="pprof home" style={{ marginBottom: 12 }}><Mark /><span className="word">pprof</span></Link>
            <p style={{ margin: '0 0 6px', maxWidth: '34ch' }}>Statistical computing for provider profiling, in R, Python and Spark. Developed by Kevin He&rsquo;s group at the University of Michigan. MIT licensed.</p>
          </div>
          <div><h4>Learn</h4><ul><li><Link href="/learn/">Lessons</Link></li><li><Link href="/models/">Models</Link></li><li><Link href="/algorithms/">Algorithms</Link></li></ul></div>
          <div><h4>Use</h4><ul><li><Link href="/packages/">API reference</Link></li><li><Link href="/validation/">Validation</Link></li><li><Link href="/search/">Search</Link></li></ul></div>
          <div><h4>Source</h4><ul>
            <li><a href="https://github.com/UM-KevinHe/pprof">pprof for R</a></li>
            <li><a href="https://github.com/UM-KevinHe/pprof_py">pprof_py</a></li>
            <li><a href="https://github.com/UM-KevinHe/pprof_spark">pprof_spark</a></li>
          </ul></div>
          <div><h4>Current sites</h4><ul>
            <li><a href="https://um-kevinhe.github.io/pprof/">pprof for R, pkgdown</a></li>
            <li><a href="https://um-kevinhe.github.io/pprof_py/">pprof_py, Sphinx</a></li>
            <li><a href="https://github.com/UM-KevinHe/pprof_spark/tree/main/docs/tutorials">pprof_spark tutorials</a></li>
          </ul></div>
        </div>
        <p className="fine">API pages, parity values and tolerance classes are generated from the source repositories at the commits pinned in repos.json. The current pkgdown and Sphinx sites stay up during the migration.</p>
      </div>
    </footer>
  );
}
