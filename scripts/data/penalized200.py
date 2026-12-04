"""Write src/lib/penalized200.ts, the data of the penalized models page's first figure.

    python3 scripts/data/penalized200.py

Run from the repository root, with R (R pprof) on the path and pprof_py importable (`.repos/pprof_py` after
`npm run sync`). It takes R pprof's sim_kecc(n_providers = 200, n_covariates = 6, beta = c(0.5, -0.4, 0.3, 0, 0, 0),
seed = 1), written by R with 17 significant digits so that pprof_py reads exactly R's data: three risk factors with
real effects and three without. It records:

- R pprof's lasso path at its defaults, `var_select(pd)`: the penalties and every risk factor's coefficient;
- ten-fold cross-validation of that path in each package's design: R pprof's `cv(path, seed = 1)`, whose folds split
  every provider's patients, and pprof_py's `ProviderPenalizedLogisticCV(random_state=1)` on the same penalties, whose
  folds hold out whole providers. pprof_py sums the deviance over a fold; its curve is divided by the mean fold size,
  so that both are deviances per row;
- in the report only, each design's choices over seeds 1 to 20.

pprof_py's own penalties are R's to 1e-9 (R raises its largest by that factor), so its curve is put on R's.
The 20 seeds take about five minutes.
"""
import os
import subprocess
import sys
import tempfile
import warnings

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.getcwd(), ".repos", "pprof_py"))
from pprof_py import ProviderPenalizedLogisticCV  # noqa: E402

COLS = [f"x{j}" for j in range(1, 7)]
TRUTH = [0.5, -0.4, 0.3, 0, 0, 0]
SEEDS = range(1, 21)

R_SCRIPT = r"""
suppressMessages(library(pprof))
dir <- commandArgs(TRUE)[1]
s <- sim_kecc(n_providers = 200, n_covariates = 6, beta = c(0.5, -0.4, 0.3, 0, 0, 0), seed = 1)
out <- s
for (k in names(out)) if (is.double(out[[k]])) out[[k]] <- sprintf("%.17g", out[[k]])
write.csv(out, file.path(dir, "data.csv"), row.names = FALSE, quote = FALSE)
pd <- pp_data(s, y = "y", x = paste0("x", 1:6), provider = "provider", patient = "patient", message = FALSE)
path <- var_select(pd)
num <- function(v) sprintf("%.17g", v)
write.csv(data.frame(lambda = num(path$lambda), t(apply(path$beta, 2, num))), file.path(dir, "path.csv"),
          row.names = FALSE, quote = FALSE)
cvs <- lapply(1:20, function(k) cv(path, seed = k))
write.csv(data.frame(cve = num(cvs[[1]]$cve), cvse = num(cvs[[1]]$cvse)), file.path(dir, "cv.csv"),
          row.names = FALSE, quote = FALSE)
write.csv(data.frame(seed = 1:20,
                     min = sapply(cvs, function(x) which(path$lambda == x$lambda_min)),
                     se1 = sapply(cvs, function(x) which(path$lambda == x$lambda_1se))),
          file.path(dir, "seeds.csv"), row.names = FALSE, quote = FALSE)
"""


def main():
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["Rscript", "-e", R_SCRIPT, tmp], check=True)
        df = pd.read_csv(os.path.join(tmp, "data.csv"), float_precision="round_trip")
        path = pd.read_csv(os.path.join(tmp, "path.csv"), float_precision="round_trip")
        rcv = pd.read_csv(os.path.join(tmp, "cv.csv"), float_precision="round_trip")
        rseeds = pd.read_csv(os.path.join(tmp, "seeds.csv"))
    lam = path["lambda"].to_numpy()
    beta = path.iloc[:, 1:].to_numpy().T  # one row per risk factor
    selected = lambda i: [c for c, b in zip(COLS, beta[:, i]) if b != 0]  # noqa: E731
    n = len(df)

    def py_cv(seed):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            m = ProviderPenalizedLogisticCV(lambda_path=lam, random_state=seed).fit(
                df[COLS], df["y"], provider_id=df["provider"])
        at = lambda v: int(np.argmin(np.abs(lam - v)))  # noqa: E731
        k = int(m.fold_assignment_.max()) + 1
        return m, at(m.lambda_min_), at(m.lambda_1se_), k

    py1, py_min, py_se1, folds = py_cv(1)
    scale = folds / n  # pprof_py's mean fold total, per row
    r_min, r_se1 = int(rseeds["min"][0]) - 1, int(rseeds["se1"][0]) - 1
    py_seeds = [py_cv(seed)[1:3] for seed in SEEDS]

    f5 = lambda v: f"{v:.5f}"  # noqa: E731
    arr = lambda vs, f=f5: "[" + ", ".join(f(v) for v in vs) + "]"  # noqa: E731
    lines = [
        "/**",
        " * The penalized models page's first figure: R pprof's sim_kecc(n_providers = 200, n_covariates = 6,",
        f" * beta = c(0.5, -0.4, 0.3, 0, 0, 0), seed = 1), {n:,} rows of {df['patient'].nunique():,} patients at"
        f" {df['provider'].nunique()} providers, with {int(df['y'].sum()):,} events.",
        " * Written by scripts/data/penalized200.py; do not edit by hand.",
        " */",
        "",
        f"export const NAMES = [{', '.join(repr(c) for c in COLS)}];",
        "/** The coefficients the simulation used. */",
        f"export const TRUTH = [{', '.join(str(b) for b in TRUTH)}];",
        "/** R pprof's var_select(pd) at its defaults: the penalties, largest first, and each risk factor's coefficients. */",
        f"export const LAMBDA = {arr(lam, lambda v: f'{v:.6g}')};",
        "export const BETA = [",
        *[f"  {arr(row)}," for row in beta],
        "];",
        "/**",
        " * Ten-fold cross-validated deviance per row, its standard error, and the indices (from 0) of the minimum and of the",
        " * largest penalty within one standard error of it. `within`: R pprof's cv(path, seed = 1), folds within providers.",
        " * `whole`: pprof_py's ProviderPenalizedLogisticCV(random_state=1) on the same penalties, folds of whole providers.",
        " */",
        "export const CV = {",
        f"  within: {{ mean: {arr(rcv['cve'])}, se: {arr(rcv['cvse'])}, min: {r_min}, se1: {r_se1} }},",
        f"  whole: {{ mean: {arr(py1.cv_mean_deviance_ * scale)}, se: {arr(py1.cv_se_deviance_ * scale)}, min: {py_min}, se1: {py_se1} }},",
        "};",
        "",
    ]
    with open("src/lib/penalized200.ts", "w") as out:
        out.write("\n".join(lines))

    entry = [int(np.argmax(beta[j] != 0)) for j in range(6)]
    print(f"{n} rows, {df['patient'].nunique()} patients, {int(df['y'].sum())} events; lambda {lam[0]:.6g} to {lam[-1]:.6g}")
    print("entry (from 1):", {c: e + 1 for c, e in zip(COLS, entry)}, "end of path:", np.round(beta[:, -1], 4))
    for name, i_min, i_se1, curve in (("R, within providers", r_min, r_se1, rcv["cve"].to_numpy()),
                                      ("pprof_py, whole providers", py_min, py_se1, py1.cv_mean_deviance_ * scale)):
        print(f"{name}: min #{i_min + 1} lambda {lam[i_min]:.6g} {selected(i_min)}; 1se #{i_se1 + 1} lambda "
              f"{lam[i_se1]:.6g} {selected(i_se1)}; deviance per row {curve.min():.5f} at the minimum, "
              f"{curve[0]:.5f} at the largest penalty")
    print(f"pprof_py's own 1se and min: {py1.lambda_1se_:.6g}, {py1.lambda_min_:.6g}")
    r1 = [int(v) - 1 for v in rseeds["se1"]]
    rm = [int(v) - 1 for v in rseeds["min"]]
    p1 = [v[1] for v in py_seeds]
    pm = [v[0] for v in py_seeds]
    count = lambda idx: sum(selected(i) == COLS[:3] for i in idx)  # noqa: E731
    print(f"seeds 1-20, exactly x1-x3 at 1se: R {count(r1)}, pprof_py {count(p1)}; at min: R {count(rm)}, pprof_py {count(pm)}")
    print("  R 1se indices", [i + 1 for i in r1], "min", [i + 1 for i in rm])
    print("  pprof_py 1se indices", [i + 1 for i in p1], "min", [i + 1 for i in pm])
    print("  pprof_py 1se selections", sorted({",".join(selected(i)) for i in p1}),
          "R min selections", sorted({",".join(selected(i)) for i in rm}))


if __name__ == "__main__":
    main()
