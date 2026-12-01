// The empirical null's two pieces, as R pprof's null_model and pprof_py's EmpiricalNull compute them:
// providers grouped by size, and an intercept-only robust fit of each group (MASS::rlm, method "M").
export type LocationScale = { location: number; scale: number; nIter: number; converged: boolean };

const MAD_CONSTANT = 0.6745; // MASS's literal constant: median(|r|) / 0.6745 estimates σ for normal data

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b), n = s.length, h = n >> 1;
  return n % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}

/**
 * Huber's M-estimate of location with the MAD scale re-estimated at every iteration, as
 * rlm(z ~ 1, psi = psi.huber) and pprof_py's HUBER_RLM: start at the mean, weights min(1, k / |u|),
 * stop when the residuals change by at most `tol` relative, or after `maxit` iterations.
 */
export function huber(x: number[], k = 1.345, maxit = 20, tol = 1e-4): LocationScale {
  let mu = x.reduce((s, v) => s + v, 0) / x.length;
  let resid = x.map((v) => v - mu);
  let scale = median(resid.map(Math.abs)) / MAD_CONSTANT, nIter = 0, converged = false;
  for (let it = 1; it <= maxit; it++) {
    scale = median(resid.map(Math.abs)) / MAD_CONSTANT;
    if (scale === 0) { converged = true; break; }
    let sw = 0, swx = 0;
    for (let i = 0; i < x.length; i++) {
      const w = Math.min(1, k / Math.abs(resid[i] / scale));
      sw += w; swx += w * x[i];
    }
    const next = swx / sw, nextResid = x.map((v) => v - next);
    let change = 0, size = 0;
    for (let i = 0; i < x.length; i++) { change += (resid[i] - nextResid[i]) ** 2; size += resid[i] ** 2; }
    mu = next; resid = nextResid; nIter = it;
    if (Math.sqrt(change / Math.max(1e-20, size)) <= tol) { converged = true; break; }
  }
  return { location: mu, scale, nIter, converged };
}

/** R pprof's default grouping: providers sorted by size and dealt into blocks of ⌈m / groups⌉, labelled 0, 1, .... */
export function rankGroups(size: number[], groups = 4): number[] {
  const order = size.map((v, i) => [v, i] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const block = Math.ceil(size.length / groups), labels = new Array<number>(size.length);
  order.forEach(([, i], pos) => { labels[i] = Math.min(Math.floor(pos / block), groups - 1); });
  return labels;
}
