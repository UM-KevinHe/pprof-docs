'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fixed, path } from '@/lib/figures';
import { flagRates, midpTest, poissonTails, type Flag } from '@/lib/poisson';
import { useWidth } from '@/lib/useWidth';

/**
 * Deaths observed and expected at the 200 facilities of R pprof's sim_kecc(n_providers = 200, type = "survival",
 * seed = 1), from fit_cox() and standardize() at R pprof 2.0.12; the expected deaths add up to the 3,310 observed.
 */
const OBSERVED = [6, 24, 8, 26, 11, 23, 13, 10, 23, 13, 17, 23, 21, 8, 11, 12, 12, 7, 22, 35, 14, 30, 18, 14, 21, 38, 9, 27, 14, 28, 22, 23, 4, 18, 16, 22, 26, 21, 25, 7, 15, 6, 16, 29, 27, 11, 26, 33, 11, 3, 20, 14, 5, 22, 13, 13, 13, 8, 4, 18, 7, 15, 39, 7, 12, 20, 13, 10, 23, 6, 19, 21, 17, 14, 11, 14, 10, 10, 17, 17, 8, 11, 18, 17, 11, 16, 19, 25, 10, 4, 23, 18, 14, 16, 18, 23, 25, 10, 40, 17, 15, 5, 8, 21, 18, 13, 22, 24, 19, 11, 25, 20, 35, 17, 12, 16, 21, 9, 15, 20, 7, 16, 4, 16, 11, 18, 14, 22, 18, 6, 13, 20, 17, 18, 18, 10, 14, 18, 6, 22, 16, 9, 24, 19, 8, 10, 39, 21, 28, 5, 10, 16, 8, 16, 14, 20, 5, 9, 23, 22, 18, 8, 40, 16, 14, 27, 10, 15, 8, 5, 13, 25, 26, 19, 20, 14, 18, 9, 13, 23, 22, 12, 11, 6, 8, 14, 11, 36, 12, 8, 6, 14, 19, 38, 21, 12, 25, 27, 21, 16];
const EXPECTED = [10.592481, 20.408439, 5.157666, 14.217386, 19.690124, 22.090696, 11.781262, 16.114739, 19.795535, 14.926429, 15.101319, 19.456873, 25.902628, 11.118314, 10.035454, 6.491323, 12.080998, 15.654070, 22.985585, 20.141619, 14.680130, 25.412759, 21.874164, 25.080595, 22.363717, 16.265709, 21.885723, 26.482765, 12.634785, 15.232725, 9.347074, 19.136400, 12.017979, 7.951046, 23.703625, 22.001029, 6.865300, 14.065894, 10.205681, 27.580252, 11.914917, 7.668377, 22.115575, 23.103551, 12.616023, 8.133543, 22.963289, 19.594570, 6.646759, 17.574527, 21.064957, 11.522956, 6.942717, 27.183133, 10.402478, 17.291868, 11.913361, 24.415123, 7.387247, 26.451754, 8.775738, 14.241160, 17.908524, 10.342343, 23.329226, 23.507545, 9.472889, 12.855227, 18.930329, 13.988837, 21.705093, 15.852716, 14.117344, 15.733298, 30.545502, 13.498596, 29.230814, 19.291806, 7.873833, 10.925631, 19.554119, 25.415819, 27.318066, 21.924662, 27.592221, 13.791337, 15.041833, 20.672432, 13.610689, 12.045399, 21.349543, 12.733557, 16.854035, 13.742849, 22.998265, 15.096214, 22.757203, 24.765826, 8.977152, 18.907607, 17.182297, 8.455912, 4.509513, 21.220172, 14.585390, 9.838903, 13.800552, 10.578517, 28.518381, 14.502904, 21.073367, 12.719893, 5.962940, 14.312332, 33.050051, 23.907876, 9.487955, 16.042123, 23.337104, 26.977194, 6.268533, 20.240447, 15.525698, 11.558652, 5.865161, 15.734164, 25.029836, 24.024471, 29.155312, 7.110233, 14.274709, 20.763392, 5.168605, 28.730325, 25.384912, 27.961440, 23.612233, 17.620010, 9.605598, 11.849997, 13.041505, 17.581322, 7.966093, 20.086785, 6.733665, 5.736698, 19.543227, 22.563152, 17.270093, 18.373115, 21.199045, 18.456374, 6.992332, 12.643820, 12.201963, 20.684356, 12.222484, 25.461909, 18.016426, 23.693820, 27.813710, 17.374101, 17.979389, 9.469471, 13.510155, 20.734295, 8.949506, 20.560047, 18.988293, 14.564650, 9.578218, 20.636365, 17.678179, 20.745051, 19.709986, 23.116886, 21.850751, 19.107826, 10.633029, 6.295943, 22.920295, 11.388907, 13.724230, 10.177447, 7.125094, 3.506508, 9.376556, 13.937681, 14.947924, 12.164545, 7.957354, 22.291808, 15.178930, 22.930666, 18.060804, 7.879306, 19.756110, 18.875072, 16.015979, 13.761348];
const N = OBSERVED.length, E_MIN = 3, E_MAX = 40, S_MIN = 0.1, S_MAX = 8;
/** Each facility's flag from the mid-p test, the SMR convention; R pprof's test() gives the same flags. */
const FLAGS: Flag[] = OBSERVED.map((o, i) => midpTest(EXPECTED[i], o, poissonTails(EXPECTED[i], o)).flag);
const ABOVE = FLAGS.filter((f) => f > 0).length, BELOW = FLAGS.filter((f) => f < 0).length;
/** The band: halfway between the largest count flagged below and the next, and the smallest flagged above and the one before. */
const BAND = Array.from({ length: 301 }, (_, k) => {
  const e = E_MIN * Math.pow(E_MAX / E_MIN, k / 300), r = flagRates(e);
  return { e, lo: r.midpDown === null ? 0 : (r.midpDown + 0.5) / e, hi: ((r.midpUp ?? 0) - 0.5) / e };
});
/** Coordinates rounded to hundredths of a pixel, so that the server's render and the browser's agree. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const tone = (f: Flag) => (f > 0 ? 'above' : f < 0 ? 'below' : 'none');

/** The SMRs of 200 simulated facilities against their expected deaths, inside or outside the mid-p test's band. */
export function SmrFunnel() {
  const [em, setEm] = useState(10);
  const dragging = useRef(false);
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 520;
  const H = narrow ? 300 : 340, M = { l: 40, r: 14, t: 30, b: 44 };
  const X = (e: number) => r2(M.l + (Math.log(e / E_MIN) / Math.log(E_MAX / E_MIN)) * (W - M.l - M.r));
  const Y = (s: number) => r2(M.t + (Math.log(S_MAX / Math.max(S_MIN, Math.min(S_MAX, s))) / Math.log(S_MAX / S_MIN)) * (H - M.t - M.b));
  const band = path([
    ...BAND.map((b) => [X(b.e), Y(b.hi)] as [number, number]),
    ...BAND.map((b) => [X(b.e), Y(b.lo > 0 ? b.lo : S_MIN)] as [number, number]).reverse(),
  ]) + 'Z';
  const at = flagRates(em);
  const eFrom = (ev: PointerEvent<SVGSVGElement>) => {
    const b = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - b.left) * W) / b.width;
    return E_MIN * Math.pow(E_MAX / E_MIN, (x - M.l) / (W - M.l - M.r));
  };
  const setE = (e: number) => setEm(Math.max(E_MIN, Math.min(E_MAX - 0.5, Math.round(e * 10) / 10)));
  const onKey = (ev: KeyboardEvent<SVGCircleElement>) => {
    const k = ev.shiftKey ? 2 : 0.5;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') { ev.preventDefault(); setE(em + k); }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') { ev.preventDefault(); setE(em - k); }
  };
  const up = at.midpUp ?? 0, down = at.midpDown;

  return (
    <div className="sf">
      <div className="sf-legend" aria-hidden="true">
        <span><i className="above" />Flagged above</span><span><i className="below" />Flagged below</span><span><i className="none" />Not different</span><span><i className="sw-band" />Not flagged at that size</span>
      </div>
      <div ref={box}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ height: H }} role="img"
          aria-label={`SMRs of 200 simulated facilities against expected deaths; ${ABOVE} flagged above and ${BELOW} below`}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); setE(eFrom(ev)); }}
          onPointerMove={(ev) => { if (dragging.current) setE(eFrom(ev)); }}
          onPointerUp={() => { dragging.current = false; }}>
          <path d={band} className="sf-band" />
          {[0.2, 0.5, 1, 2, 5].map((s) => <g key={s}><line x1={M.l} x2={W - M.r} y1={Y(s)} y2={Y(s)} className={s === 1 ? 'ref' : 'grid'} /><text x={M.l - 6} y={Y(s) + 4} textAnchor="end">{s}</text></g>)}
          {OBSERVED.map((o, i) => <circle key={i} cx={X(EXPECTED[i])} cy={Y(o / EXPECTED[i])} r={narrow ? 3 : 3.5} className={`sf-pt ${tone(FLAGS[i])}`} />)}
          {[3, 5, 10, 20, 30].map((e) => <text key={e} x={X(e)} y={H - M.b + 18} textAnchor="middle">{e}</text>)}
          <text x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle" className="axis-title">Expected deaths, log scale</text>
          <text x={M.l} y={M.t - 14} className="sf-axis">SMR, log scale</text>
          <line x1={X(em)} x2={X(em)} y1={M.t - 6} y2={H - M.b} className="sf-cursor" />
          <circle cx={X(em)} cy={M.t - 10} r={8} className="sf-handle" tabIndex={0} role="slider" aria-label="Expected deaths"
            aria-valuemin={E_MIN} aria-valuemax={E_MAX} aria-valuenow={em} aria-valuetext={`${fixed(em, 1)} expected deaths`} onKeyDown={onKey} />
        </svg>
      </div>
      <div className="sf-readouts">
        <div className="readout"><span className="v">{N}</span><span className="k">Facilities</span></div>
        <div className="readout above"><span className="v">{ABOVE}</span><span className="k">Flagged above</span></div>
        <div className="readout below"><span className="v">{BELOW}</span><span className="k">Flagged below</span></div>
      </div>
      <p className="fig-say sf-say" aria-live="polite">
        At {fixed(em, 1)} expected deaths, the mid-p test flags a facility with {up} or more deaths, an SMR of {fixed(up / em, 2)} or more,
        {down === null ? ' and cannot flag one below the reference at all.' : ` or with ${down} or fewer, an SMR of ${fixed(down / em, 2)} or less.`}
      </p>
    </div>
  );
}
