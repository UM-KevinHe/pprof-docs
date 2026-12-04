"""Write src/lib/frailty200.ts, the data of the shared frailty Cox page's first figure.

    python3 scripts/data/frailty200.py

Run from the repository root, with R (R pprof and survival) on the path and pprof_py importable (`.repos/pprof_py`
after `npm run sync`). It takes the 200 facilities of R pprof's sim_kecc(n_providers = 200, type = "survival",
seed = 1), written by R with 17 significant digits so that pprof_py reads exactly R's data, and records:

- pprof_py's estimate of the frailty variance θ, at its default tolerance and at 1e-12;
- the marginal log-likelihood of the shared gamma frailty model (the frailty-em page's equation 2, with Breslow's
  baseline), profiled over the coefficients and the baseline by pprof_py's fits at fixed θ, as its drop below the
  maximum: fitted every 0.005 from 0.10 to 0.45 and interpolated every 0.001 by a cubic spline. R's survival
  package, fitted at four of the same θ, gives the same values up to a constant (checked here);
- the 95% profile-likelihood interval for θ, where the drop is half the 95% point of chi-square with one degree of
  freedom, located with fits rather than the spline;
- the θ that R's survival::coxph() reports at its defaults: the last one it fitted, as print() shows it.

The profile takes several minutes: every point is a complete EM fit at fixed θ.
"""
import os
import subprocess
import sys
import tempfile
import warnings

import numpy as np
import pandas as pd
from scipy.interpolate import CubicSpline
from scipy.optimize import brentq
from scipy.special import gammaln
from scipy.stats import chi2

sys.path.insert(0, os.path.join(os.getcwd(), ".repos", "pprof_py"))
from pprof_py import FrailtyCoxPH  # noqa: E402

COLS = ["x1", "x2", "x3"]
GRID = np.round(np.arange(0.10, 0.45001, 0.005), 3)
FINE = np.round(np.arange(0.10, 0.45001, 0.001), 3)
CUT = chi2.ppf(0.95, 1) / 2
CHECKS = [0.15, 0.2, 0.3, 0.4]

R_SCRIPT = r"""
suppressMessages({library(pprof); library(survival)})
args <- commandArgs(TRUE)
s <- sim_kecc(n_providers = 200, type = "survival", seed = 1)
out <- s
for (k in names(out)) if (is.double(out[[k]])) out[[k]] <- sprintf("%.17g", out[[k]])
write.csv(out, args[1], row.names = FALSE, quote = FALSE)
f <- coxph(Surv(start, stop, event) ~ x1 + x2 + x3 + frailty(provider, distribution = "gamma"),
           data = s, ties = "breslow")
h <- f$history[[1]]$history
cat(sprintf("%.17g\n", h[nrow(h), "theta"]))
for (th in as.numeric(strsplit(args[2], ",")[[1]])) {
  g <- coxph(Surv(start, stop, event) ~ x1 + x2 + x3 + frailty(provider, distribution = "gamma", theta = th),
             data = s, ties = "breslow", control = coxph.control(eps = 1e-12, toler.chol = 1e-13, iter.max = 100))
  cat(sprintf("%.17g %.17g\n", th, g$history[[1]]$c.loglik))
}
"""


def marginal_loglik(df, model, theta):
    """Equation 2 of the frailty-em page at pprof_py's fitted coefficients and Breslow baseline."""
    eta = df[COLS].to_numpy() @ model.coef_
    base = model.baseline_hazard_
    t = base["time"].to_numpy()
    cum = np.concatenate([[0.0], base["hazard"].to_numpy()])
    at = lambda x: cum[np.searchsorted(t, x, side="right")]  # noqa: E731
    exposure = np.exp(eta) * (at(df["stop"].to_numpy()) - at(df["start"].to_numpy()))
    codes, _ = pd.factorize(df["provider"])
    lam = np.bincount(codes, weights=exposure)
    d = np.bincount(codes, weights=df["event"].to_numpy())
    ev = df["event"].to_numpy() == 1
    jumps = np.diff(cum)[np.searchsorted(t, df["stop"].to_numpy()[ev])]
    a = 1.0 / theta
    return (np.sum(np.log(jumps)) + np.sum(eta[ev])
            + np.sum(a * np.log(a) - gammaln(a) + gammaln(a + d) - (a + d) * np.log(a + lam)))


def fit(df, **kw):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return FrailtyCoxPH(ties="breslow", **kw).fit(
            df[COLS], start=df["start"], stop=df["stop"], event=df["event"], frailty=df["provider"])


def main():
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "surv200.csv")
        r = subprocess.run(["Rscript", "-e", R_SCRIPT, path, ",".join(map(str, CHECKS))],
                           check=True, capture_output=True, text=True).stdout.split("\n")
        df = pd.read_csv(path, float_precision="round_trip")
    r_default = float(r[0])
    r_profile = {float(x.split()[0]): float(x.split()[1]) for x in r[1:] if x.strip()}

    default = fit(df)
    tight = fit(df, max_iter=5000, tol=1e-12)
    top = marginal_loglik(df, tight, tight.theta_)
    drop = lambda th: top - marginal_loglik(  # noqa: E731
        df, fit(df, theta=th, theta_fixed=True, max_iter=5000, tol=1e-10), th)
    profile = {th: drop(th) for th in sorted(set(GRID) | set(CHECKS))}

    # R's I-likelihood is equation 2 plus the number of events, a constant: the drops must agree.
    events = df["event"].sum()
    for th, value in r_profile.items():
        assert abs((top + events - value) - profile[th]) < 1e-4, (th, top + events - value, profile[th])

    knots = np.array(sorted(set(GRID) | {tight.theta_}))
    spline = CubicSpline(knots, [0.0 if k == tight.theta_ else profile[k] for k in knots])
    fine = spline(FINE)
    below = max(th for th in GRID if th < tight.theta_ and profile[th] > CUT)
    above = min(th for th in GRID if th > tight.theta_ and profile[th] > CUT)
    interval = [brentq(lambda th: drop(th) - CUT, below, round(below + 0.005, 3), xtol=1e-8),
                brentq(lambda th: drop(th) - CUT, round(above - 0.005, 3), above, xtol=1e-8)]
    for edge in interval:  # the spline puts the interval's edges where the fits do
        assert abs(spline(edge) - CUT) < 1e-3, (edge, spline(edge))

    lines = [
        "/**",
        " * The shared frailty Cox page's first figure: R pprof's sim_kecc(n_providers = 200, type = \"survival\", seed = 1),",
        f" * {len(df):,} rows of {df['patient'].nunique():,} patients at {df['provider'].nunique()} facilities, with {events:,} deaths,"
        " fitted by pprof_py's FrailtyCoxPH with Breslow's ties.",
        " * Written by scripts/data/frailty200.py; do not edit by hand.",
        " */",
        "",
        "/** pprof_py's estimate of the frailty variance θ, with its tolerance tightened to 1e-12. */",
        f"export const THETA_HAT = {tight.theta_:.6f};",
        "/**",
        " * The marginal log-likelihood's drop below its maximum, profiled over the coefficients and the baseline at fixed θ:",
        " * at θ = FROM + k STEP for k = 0, 1, ..., from fits every 0.005 interpolated by a cubic spline.",
        " */",
        f"export const FROM = {FINE[0]:.3f};",
        "export const STEP = 0.001;",
        f"export const DROP = [{', '.join(f'{v:.4f}' for v in fine)}];",
        "/** The 95% profile-likelihood interval: where the drop is half chi-square's 95% point with one degree of freedom. */",
        f"export const CUT = {CUT:.6f};",
        f"export const INTERVAL = [{interval[0]:.5f}, {interval[1]:.5f}];",
        "/** The θ that R's survival::coxph() reports at its defaults: the last one it fitted, as print() shows it. */",
        f"export const R_DEFAULT = {r_default:.5f};",
        "",
    ]
    with open("src/lib/frailty200.ts", "w") as out:
        out.write("\n".join(lines))
    print(f"theta {default.theta_:.10f} (default, {default.n_iter_} iterations), {tight.theta_:.10f} "
          f"({tight.n_iter_} at 1e-12); interval {interval[0]:.6f} to {interval[1]:.6f}; R default {r_default:.8f} "
          f"(drop {spline(r_default):.4f}); spline at the knots within "
          f"{max(abs(spline(k) - profile[k]) for k in GRID):.1e}")


if __name__ == "__main__":
    main()
