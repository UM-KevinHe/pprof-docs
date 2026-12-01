/** How pprof_spark runs Armijo backtracking: eight step lengths in one pass instead of a job per length. */
export function BacktrackLadder() {
  const ladder = [1, 0.6, 0.36, 0.22, 0.13, 0.08, 0.05, 0.03];
  return (
    <div className="ladder-demo">
      <div className="lrow"><b>Sequential search</b>
        <div className="cells"><span className="cell no">job 1<br />1.00</span><span className="cell no">job 2<br />0.60</span><span className="cell ok">job 3<br />0.36</span></div>
        <span className="lnote">Three Spark jobs</span>
      </div>
      <div className="lrow"><b>pprof_spark</b>
        <div className="cells one">{ladder.map((v, i) => <span key={v} className={`cell${i < 2 ? ' no' : i === 2 ? ' ok' : ''}`}>{v.toFixed(2)}</span>)}</div>
        <span className="lnote">One pass; the driver accepts 0.36</span>
      </div>
    </div>
  );
}
