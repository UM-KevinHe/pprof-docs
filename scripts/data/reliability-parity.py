"""Compare R pprof's inter-unit reliability with pprof_py's, and write src/lib/reliabilityParity.ts.

    python3 scripts/data/reliability-parity.py

Run from the repository root, with R (R pprof) on the path and pprof_py importable (`.repos/pprof_py` after
`npm run sync`). No fixture covers the reliability measures (pprof_spark has none), so the comparison is made here,
on R pprof's sim_kecc(n_providers = 200, seed = 1), its logistic fixed-effects fit, and each patient's outcomes and
expected risks at the median provider effect, summed, written by R with 17 significant digits so that pprof_py reads
exactly R's inputs:

- the direct method on each provider's O/E and its standard error by patients, and the same from pprof_py's own fit;
- the bootstrap, iur("bootstrap", ..., seed = 1): R's 100 resamples are recorded by replaying R pprof's own sampler
  (pprof:::stratified_resample under pprof:::with_seed, checked to reproduce R's replicates exactly) and handed to
  pprof_py's BootstrapIUR in place of its sampler, so that both packages compute from the same resamples: the
  replicates, the decomposition, each provider's reliability, the curve at representative sizes and the strata;
- the split-half, iur("split_half", ..., seed = 1): R's 10 splits, recorded the same way, handed to SplitHalfIUR.

Values are compared relative to the largest of their kind (reliabilities, which lie below 1, absolutely). The two
packages' random number generators differ, so the script also runs both samplers on their own, over 200 seeds each,
and reports their means and spreads: pprof_py's SplitHalfIUR seeds split k with seed + k, so its seeds are taken
10 apart to keep the splits of different runs apart.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import warnings

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.getcwd(), ".repos", "pprof_py"))
from scipy.special import expit  # noqa: E402

from pprof_py import LogisticFixedEffectModel  # noqa: E402
from pprof_py.measures.iur import BootstrapIUR, DirectIUR, SplitHalfIUR  # noqa: E402
import pprof_py.measures.iur.bootstrap as boot_module  # noqa: E402
import pprof_py.measures.iur.split_half as split_module  # noqa: E402

SEEDS = 200

R_SCRIPT = r"""
suppressMessages(library(pprof))
dir <- commandArgs(TRUE)[1]
seeds <- as.integer(commandArgs(TRUE)[2])
g17 <- function(v) sprintf("%.17g", v)
num <- function(d) { for (k in names(d)) if (is.double(d[[k]])) d[[k]] <- g17(d[[k]]); d }
out <- function(x, name) write.csv(num(as.data.frame(x)), file.path(dir, name), row.names = FALSE, quote = FALSE)
d   <- sim_kecc(n_providers = 200, seed = 1)
out(d, "data.csv")
pd  <- pp_data(d, y = "y", x = c("x1", "x2", "x3"), provider = "provider", patient = "patient", message = FALSE)
fit <- fit_logistic_fe(pd)
fd  <- transform(fit$data, e = plogis(median(coef(fit)$gamma) + fit$linear_predictor))
p   <- aggregate(cbind(y, e) ~ provider + patient, data = fd, FUN = sum)
out(p, "patients.csv")

# The direct method, by patients.
O <- tapply(p$y, p$provider, sum); E <- tapply(p$e, p$provider, sum)
se <- sqrt(tapply((p$y - (O / E)[p$provider] * p$e)^2, p$provider, sum)) / E
dr <- iur("direct", estimate = O / E, se = se, size = table(p$provider))
out(data.frame(provider = names(O), size = as.numeric(table(p$provider)), estimate = as.numeric(O / E),
               se = as.numeric(se), reliability = dr$iur_providers), "direct.csv")
out(data.frame(iur = dr$iur, s2_between = dr$s2_between, s2_within = dr$s2_within, n_prime = dr$n_prime), "direct_sum.csv")
out(iur_curve(dr), "direct_curve.csv")

# The bootstrap, with the resamples it draws.
r <- iur("bootstrap", obs = p$y, expected = p$e, provider = p$provider, seed = 1)
rows <- pprof:::iur_rows(p$y, p$e, p$provider)
stopifnot(identical(rows$obs, as.numeric(p$y)), identical(rows$expected, as.numeric(p$e)))
idx <- pprof:::with_seed(1, lapply(seq_len(100), function(b) pprof:::stratified_resample(rows$first, rows$sizes)))
rep <- sapply(idx, function(i) ratio_measure(rows$obs[i], rows$expected[i], rows$provider[i]))
stopifnot(identical(unname(rep), unname(r$replicates)))
write.csv(do.call(cbind, idx) - 1L, file.path(dir, "resamples.csv"), row.names = FALSE)
out(unname(r$replicates), "replicates.csv")
out(data.frame(iur = r$iur, s2_between = r$s2_between, s2_within = r$s2_within, n_prime = r$n_prime), "boot_sum.csv")
out(data.frame(reliability = r$iur_providers), "boot_providers.csv")
out(iur_curve(r), "boot_curve.csv")
out(iur_stratified(r), "boot_strata.csv")

# The split-half, with its splits.
sh <- iur("split_half", obs = p$y, expected = p$e, provider = p$provider, seed = 1)
halves <- pprof:::with_seed(1, lapply(seq_len(10), function(k) pprof:::split_half_sample(rows$first, rows$sizes)))
redo <- t(sapply(halves, function(h1) {
  h2 <- setdiff(seq_along(rows$obs), h1)
  pprof:::split_half_agreement(ratio_measure(rows$obs[h1], rows$expected[h1], rows$provider[h1]),
                               ratio_measure(rows$obs[h2], rows$expected[h2], rows$provider[h2]), c(0.1, 0.3, 0.7, 0.9))
}))
stopifnot(identical(unname(redo), unname(sh$correlations)))
write.csv(do.call(cbind, halves) - 1L, file.path(dir, "halves.csv"), row.names = FALSE)
out(unname(sh$iterations), "split_iterations.csv")

# Each sampler on its own, over many seeds.
mc <- t(sapply(seq_len(seeds), function(s) c(
  boot = iur("bootstrap", obs = p$y, expected = p$e, provider = p$provider, seed = s)$iur,
  split = unname(iur("split_half", obs = p$y, expected = p$e, provider = p$provider, seed = s)$iur["pearson"]))))
out(mc, "r_seeds.csv")
"""


def rel(a, b):
    """The largest difference between a and b, relative to the largest absolute value of b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    return float(np.max(np.abs(a - b)) / np.max(np.abs(b)))


def main():
    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(["Rscript", "-e", R_SCRIPT, tmp, str(SEEDS)], check=True)
        read = lambda name: pd.read_csv(os.path.join(tmp, name), float_precision="round_trip")  # noqa: E731
        data, p = read("data.csv"), read("patients.csv")
        direct, direct_sum, direct_curve = read("direct.csv"), read("direct_sum.csv"), read("direct_curve.csv")
        resamples, replicates = read("resamples.csv").to_numpy(), read("replicates.csv").to_numpy()
        boot_sum, boot_providers = read("boot_sum.csv"), read("boot_providers.csv")
        boot_curve, boot_strata = read("boot_curve.csv"), read("boot_strata.csv")
        halves, split_iterations = read("halves.csv").to_numpy(), read("split_iterations.csv").to_numpy()
        r_seeds = read("r_seeds.csv")
    finally:
        shutil.rmtree(tmp)
    o, e, g = p["y"].to_numpy(float), p["e"].to_numpy(float), p["provider"].to_numpy()
    rows = []

    # The direct method on R's inputs.
    d = DirectIUR().fit(sizes=direct["size"], estimates=direct["estimate"], standard_errors=direct["se"])
    ours = [d.iur_, d.s2_between_, d.s2_within_, d.n_prime_]
    theirs = direct_sum[["iur", "s2_between", "s2_within", "n_prime"]].iloc[0].to_numpy()
    direct_diff = max(rel(a, b) for a, b in zip(ours, theirs))
    curve_diff = float(np.max(np.abs(d.decile_table().to_numpy().ravel() - direct_curve["iur"])))
    rows.append(("Direct method", max(direct_diff, curve_diff)))
    print(f"direct: IUR {d.iur_:.6f} (R {theirs[0]:.6f}); largest relative difference {direct_diff:.3g}, curve {curve_diff:.3g}")

    # The direct method from pprof_py's own fit.
    df = data.copy()
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        model = LogisticFixedEffectModel().fit(df, y_var="y", x_vars=["x1", "x2", "x3"], provider_var="provider")
    beta, gamma = model.coefficients_["beta"], model.coefficients_["gamma"]
    df["e"] = expit(np.median(gamma) + df[["x1", "x2", "x3"]].to_numpy() @ beta)
    q = df.groupby(["provider", "patient"], as_index=False)[["y", "e"]].sum()
    gq = q["provider"]
    O, E = q["y"].groupby(gq).sum(), q["e"].groupby(gq).sum()
    res = q["y"] - (O / E)[gq].to_numpy() * q["e"]
    se = np.sqrt((res ** 2).groupby(gq).sum()) / E
    own = DirectIUR().fit(sizes=gq.value_counts().sort_index(), estimates=O / E, standard_errors=se)
    expected_diff = rel(E.to_numpy(), p["e"].groupby(p["provider"]).sum().to_numpy())
    own_diff = max(rel(a, b) for a, b in zip([own.iur_, own.s2_between_, own.s2_within_, own.n_prime_], theirs))
    rows.append(("Direct, each package’s own fit", own_diff))
    print(f"own fit: IUR {own.iur_:.10f}; expected counts differ by {expected_diff:.3g}, the decomposition by {own_diff:.3g}")

    # The bootstrap on R's resamples.
    draws = iter(resamples.T)
    original = boot_module._stratified_bootstrap
    boot_module._stratified_bootstrap = lambda sizes, rng: next(draws)
    try:
        b = BootstrapIUR(n_boot=100, seed=1).fit(o, e, g)
    finally:
        boot_module._stratified_bootstrap = original
    rep_diff = rel(b.measure_bootstrap_, replicates)
    ours = [b.iur_, b.s2_between_, b.s2_within_, b.n_prime_]
    theirs = boot_sum[["iur", "s2_between", "s2_within", "n_prime"]].iloc[0].to_numpy()
    boot_diff = max(rel(a, b_) for a, b_ in zip(ours, theirs))
    prov_diff = float(np.max(np.abs(b.iur_groups_ - boot_providers["reliability"])))
    curve_b = float(np.max(np.abs(b.decile_table().to_numpy().ravel() - boot_curve["iur"])))
    strata = b.stratified_iur()
    assert (strata["Group size"].to_numpy() == boot_strata["n_providers"].to_numpy()).all()
    strata_diff = float(np.max(np.abs(strata["IUR"].to_numpy() - boot_strata["iur"].to_numpy())))
    rows += [("Bootstrap replicates, R’s resamples", rep_diff), ("Bootstrap decomposition", boot_diff),
             ("Each provider’s reliability", prov_diff), ("Reliability at representative sizes", curve_b),
             ("Strata by tenths of size", strata_diff)]
    print(f"bootstrap on R's resamples: IUR {b.iur_:.6f} (R {theirs[0]:.6f}); replicates {rep_diff:.3g}, "
          f"decomposition {boot_diff:.3g}, providers {prov_diff:.3g}, curve {curve_b:.3g}, strata {strata_diff:.3g}")

    # The split-half on R's splits.
    splits = iter(halves.T)
    original = split_module._split_half_sample
    split_module._split_half_sample = lambda sizes, rng: next(splits)
    try:
        s = SplitHalfIUR(n_iter=10, seed=1).fit(o, e, g)
    finally:
        split_module._split_half_sample = original
    split_diff = float(np.max(np.abs(s.iur_all_ - split_iterations)))
    rows.append(("Split-half, six coefficients, R’s splits", split_diff))
    print(f"split-half on R's splits: Pearson {s.iur_pearson_:.6f}; six coefficients differ by {split_diff:.3g}")

    # Each package's own samplers.
    py_boot = np.array([BootstrapIUR(n_boot=100, seed=k).fit(o, e, g).iur_ for k in range(1, SEEDS + 1)])
    py_split = np.array([SplitHalfIUR(n_iter=10, seed=10 * k).fit(o, e, g).iur_pearson_ for k in range(1, SEEDS + 1)])
    for name, r_, py in (("bootstrap", r_seeds["boot"].to_numpy(), py_boot), ("split-half Pearson", r_seeds["split"].to_numpy(), py_split)):
        print(f"{name} over {SEEDS} seeds: R mean {r_.mean():.4f} sd {r_.std(ddof=1):.4f} [{r_.min():.4f}, {r_.max():.4f}]; "
              f"pprof_py mean {py.mean():.4f} sd {py.std(ddof=1):.4f} [{py.min():.4f}, {py.max():.4f}]; "
              f"difference of means {py.mean() - r_.mean():+.4f} (standard error {np.sqrt(r_.var(ddof=1) / SEEDS + py.var(ddof=1) / SEEDS):.4f})")

    lines = [
        "/**",
        " * The inter-unit reliability page's comparison of R pprof with pprof_py, on sim_kecc(n_providers = 200, seed = 1):",
        " * the direct method, and the bootstrap and the split-half on R's own resamples and splits. Written by",
        " * scripts/data/reliability-parity.py; do not edit by hand.",
        " */",
        "",
        "/** Largest difference in each comparison, relative as the script's docstring says. */",
        "export const ROWS = [",
        *[f"  {{ label: '{label}', value: {float(f'{v:.3g}')} }}," for label, v in rows],
        "];",
        "",
    ]
    with open("src/lib/reliabilityParity.ts", "w") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main()
