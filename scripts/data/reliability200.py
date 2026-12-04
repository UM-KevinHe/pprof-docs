"""Write src/lib/reliability200.ts, the data of the inter-unit reliability page's first figure.

    python3 scripts/data/reliability200.py

Run from the repository root, with R (R pprof) on the path. It takes R pprof's sim_kecc(n_providers = 200, seed = 1),
fits logistic fixed effects with fit_logistic_fe(), sums each patient's outcomes and expected risks at the median
provider effect, and runs iur("bootstrap", ..., seed = 1) on the patients, as the page's code does. It records each
provider's number of patients, its ratio O/E and the variance of its 100 resampled ratios. From these the figure
draws the reliability curve and repeats the decomposition for the providers on either side of a cut, as
iur_stratified(r, cuts = k) does.

The script checks that the decomposition the figure computes (lib/reliability.ts's decompose()), applied to the
rounded values written, gives R's iur() and iur_stratified() at every cut from 20 to 55 patients, and prints the
numbers the page quotes.
"""
import os
import shutil
import subprocess
import tempfile

import numpy as np
import pandas as pd

CUTS = range(20, 56)

R_SCRIPT = r"""
suppressMessages(library(pprof))
dir <- commandArgs(TRUE)[1]
cuts <- as.numeric(strsplit(commandArgs(TRUE)[2], ",")[[1]])
d   <- sim_kecc(n_providers = 200, seed = 1)
pd  <- pp_data(d, y = "y", x = c("x1", "x2", "x3"), provider = "provider", patient = "patient", message = FALSE)
fit <- fit_logistic_fe(pd)
fd  <- transform(fit$data, e = plogis(median(coef(fit)$gamma) + fit$linear_predictor))
p   <- aggregate(cbind(y, e) ~ provider + patient, data = fd, FUN = sum)
r   <- iur("bootstrap", obs = p$y, expected = p$e, provider = p$provider, seed = 1)
g17 <- function(v) sprintf("%.17g", v)
write.csv(data.frame(provider = r$providers, size = r$sizes, measure = g17(r$measure), within = g17(r$within_variance),
                     reliability = g17(r$iur_providers)), file.path(dir, "providers.csv"), row.names = FALSE, quote = FALSE)
s <- do.call(rbind, lapply(cuts, function(k) {
  st <- iur_stratified(r, cuts = k)
  data.frame(cut = k, n_lo = st$n_providers[2], iur_lo = g17(st$iur[2]), n_hi = st$n_providers[3], iur_hi = g17(st$iur[3]))
}))
write.csv(s, file.path(dir, "strata.csv"), row.names = FALSE, quote = FALSE)
cv <- iur_curve(r)
write.csv(data.frame(size = g17(cv$size), iur = g17(cv$iur)), file.path(dir, "curve.csv"), row.names = FALSE, quote = FALSE)
cat(g17(c(r$iur, r$s2_between, r$s2_within, r$n_prime)), "\n", file = file.path(dir, "overall.txt"))
cat(nrow(fd), "records,", nrow(p), "patients,", length(r$providers), "providers\n")
"""


def decompose(sizes, within, measure):
    """lib/reliability.ts's decompose(): R pprof's iur_decomposition()."""
    n = np.asarray(sizes, float)
    w = np.maximum(n - 1, 0)
    pooled = (w * within).sum() / w.sum()
    total = n.sum()
    n_prime = (total - (n * n).sum() / total) / (len(n) - 1)
    tbar = (n * measure).sum() / total
    s2t = (n * (measure - tbar) ** 2).sum() / (n_prime * (len(n) - 1))
    s2b = s2t - pooled
    return dict(iur=s2b / s2t, s2b=s2b, s2w=pooled * n_prime, n_prime=n_prime)


def main():
    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(["Rscript", "-e", R_SCRIPT, tmp, ",".join(str(k) for k in CUTS)], check=True)
        prov = pd.read_csv(os.path.join(tmp, "providers.csv"), float_precision="round_trip")
        strata = pd.read_csv(os.path.join(tmp, "strata.csv"), float_precision="round_trip")
        curve = pd.read_csv(os.path.join(tmp, "curve.csv"), float_precision="round_trip")
        overall = [float(v) for v in open(os.path.join(tmp, "overall.txt")).read().split()]
    finally:
        shutil.rmtree(tmp)

    sizes = prov["size"].to_numpy(int)
    measure = np.array([float(f"{v:.9g}") for v in prov["measure"]])
    within = np.array([float(f"{v:.9g}") for v in prov["within"]])

    full = decompose(sizes, within, measure)
    worst = max(abs(full["iur"] - overall[0]), abs(full["s2b"] - overall[1]), abs(full["s2w"] - overall[2]),
                abs(full["n_prime"] - overall[3]) / overall[3])
    assert worst < 1e-7, worst
    rel = full["s2b"] / (full["s2b"] + full["s2w"] / sizes)
    assert np.max(np.abs(rel - prov["reliability"].to_numpy())) < 1e-7
    for _, s in strata.iterrows():
        lo = sizes <= s.cut
        a, b = decompose(sizes[lo], within[lo], measure[lo]), decompose(sizes[~lo], within[~lo], measure[~lo])
        assert lo.sum() == s.n_lo and (~lo).sum() == s.n_hi, s.cut
        assert abs(a["iur"] - s.iur_lo) < 1e-7 and abs(b["iur"] - s.iur_hi) < 1e-7, s.cut

    print(f"IUR {overall[0]:.6f}, between {overall[1]:.6f}, within {overall[2]:.6f}, n' {overall[3]:.4f}")
    print(f"sizes {sizes.min()} to {sizes.max()} patients; reliability {rel.min():.4f} to {rel.max():.4f}")
    for n in (7, 15, 28, 30, 60, 64):
        print(f"  reliability at {n} patients: {full['s2b'] / (full['s2b'] + full['s2w'] / n):.4f}")
    for r_ in (0.5, 0.8, 0.9):
        print(f"  {r_:.1f} needs {r_ / (1 - r_) * full['s2w'] / full['s2b']:.2f} patients")
    print("iur_curve():", ", ".join(f"{s:.2f}: {v:.4f}" for s, v in zip(curve["size"], curve["iur"])))
    for k in (20, 25, 30, 35, 40, 45, 50, 55):
        s = strata[strata.cut == k].iloc[0]
        print(f"  cut {k}: {int(s.n_lo)} at or below, IUR {s.iur_lo:.4f}; {int(s.n_hi)} above, IUR {s.iur_hi:.4f}")

    g = lambda v: f"{v:.9g}"  # noqa: E731
    lines = [
        "/**",
        " * The inter-unit reliability page's first figure: R pprof's sim_kecc(n_providers = 200, seed = 1), its logistic",
        " * fixed-effects fit, each patient's outcomes and expected risks at the median provider effect summed, and",
        ' * iur("bootstrap", ..., seed = 1) on the patients. Written by scripts/data/reliability200.py; do not edit by hand.',
        " */",
        "",
        "/** Each provider's number of patients, in the order of the providers' identifiers. */",
        f"export const SIZES = [{', '.join(str(v) for v in sizes)}];",
        "/** Each provider's ratio O/E. */",
        f"export const MEASURE = [{', '.join(g(v) for v in measure)}];",
        "/** The variance of each provider's 100 resampled ratios. */",
        f"export const WITHIN = [{', '.join(g(v) for v in within)}];",
        "",
    ]
    with open("src/lib/reliability200.ts", "w") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main()
