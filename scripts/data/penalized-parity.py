"""Compare R pprof's var_select() with pprof_py's penalized models, and write src/lib/penalizedParity.ts.

    python3 scripts/data/penalized-parity.py

Run from the repository root, with R (R pprof) on the path and pprof_py importable (`.repos/pprof_py` after
`npm run sync`). pprof_spark has no penalized models, so no fixture covers them; the penalized models page's comparison
is made here. Every case uses sim_kecc(n_providers = 200, n_covariates = 6, beta = c(0.5, -0.4, 0.3, 0, 0, 0),
seed = 1), with the outcome the model needs, and compares the two packages' coefficient paths at R's penalties:

- the logistic lasso, both packages tightened, and the provider effects along it;
- the logistic group lasso, with x1 and x2, x3 and x4, x5 and x6 as groups;
- the logistic lasso with x1 unpenalized, where pprof_py's penalties are R's times 5/6, since pprof_py rescales the
  penalty factors to sum to the number of risk factors (glmnet's convention) and R does not;
- the linear lasso, pprof_py's PenalizedLinear given each provider's indicator as an unpenalized column, so its
  penalties are R's times 6/206 for the same reason;
- the Cox lasso stratified by provider, pprof_py's PenalizedCoxPH with the provider as the strata;
- the logistic lasso at both packages' defaults.

Differences are relative to the largest coefficient on the path (the largest provider effect for the effects).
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
from pprof_py import PenalizedCoxPH, PenalizedLinear, ProviderPenalizedLogistic  # noqa: E402

COLS = [f"x{j}" for j in range(1, 7)]
TIGHT = dict(outer_tol=1e-10, max_outer_iter=5000, provider_max_iter=50)

R_SCRIPT = r"""
suppressMessages(library(pprof))
dir <- commandArgs(TRUE)[1]
num <- function(v) sprintf("%.17g", v)
save_data <- function(d, f) { for (k in names(d)) if (is.double(d[[k]])) d[[k]] <- num(d[[k]])
                              write.csv(d, file.path(dir, f), row.names = FALSE, quote = FALSE) }
save_path <- function(p, f) {
  write.csv(data.frame(lambda = num(p$lambda), t(apply(p$beta, 2, num))), file.path(dir, paste0(f, ".csv")),
            row.names = FALSE, quote = FALSE)
  if (!is.null(p$gamma)) write.csv(data.frame(provider = rownames(p$gamma), apply(p$gamma, 2, num)),
                                   file.path(dir, paste0(f, "_gamma.csv")), row.names = FALSE, quote = FALSE)
}
sim <- function(type) sim_kecc(n_providers = 200, n_covariates = 6, beta = c(0.5, -0.4, 0.3, 0, 0, 0),
                               type = type, seed = 1)
x <- paste0("x", 1:6)
b <- sim("binary"); save_data(b, "data_binary.csv")
pb <- pp_data(b, y = "y", x = x, provider = "provider", patient = "patient", message = FALSE)
save_path(var_select(pb, tol = 1e-10, max_iter = 1e5), "lasso")
save_path(var_select(pb), "lasso_default")
save_path(var_select(pb, penalty = "group_lasso", group = c(1, 1, 2, 2, 3, 3), tol = 1e-10, max_iter = 1e5), "group")
save_path(var_select(pb, penalize = x[-1], tol = 1e-10, max_iter = 1e5), "unpenalized")
l <- sim("continuous"); save_data(l, "data_linear.csv")
pl <- pp_data(l, y = "y", x = x, provider = "provider", patient = "patient", message = FALSE)
save_path(var_select(pl, tol = 1e-12, max_iter = 1e5), "linear")
s <- sim("survival"); save_data(s, "data_survival.csv")
ps <- pp_data(s, time = "stop", start = "start", event = "event", x = x, provider = "provider",
              patient = "patient", message = FALSE)
save_path(var_select(ps, tol = 1e-12, max_iter = 1e5), "cox")
"""


def quiet(fn):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return fn()


def main():
    tmp = tempfile.mkdtemp()
    subprocess.run(["Rscript", "-e", R_SCRIPT, tmp], check=True)
    read = lambda f: pd.read_csv(os.path.join(tmp, f), float_precision="round_trip")  # noqa: E731

    def path(name):
        p = read(f"{name}.csv")
        return p["lambda"].to_numpy(), p.iloc[:, 1:].to_numpy()

    rel = lambda a, b: float(np.max(np.abs(a - b)) / np.max(np.abs(b)))  # noqa: E731
    out = {}

    b = read("data_binary.csv")
    X, y, prov = b[COLS], b["y"], b["provider"]
    lam, rb = path("lasso")
    m = quiet(lambda: ProviderPenalizedLogistic(lambda_path=lam, **TIGHT).fit(X, y, provider_id=prov))
    out["lasso"] = rel(m.coef_path_, rb)
    rg = read("lasso_gamma.csv").set_index("provider").loc[list(m.provider_labels_)].to_numpy().T
    effects = m.gamma_path_ + m.intercept_path_[:, None]
    # Unlike grplasso, whose first penalty's provider effects are one Newton step from the pooled logit (pprof_py's
    # own test compares them from the second penalty on), R pprof starts the path at the providers-only fit, so the
    # effects are compared along the whole path.
    out["effects"] = rel(effects, rg)

    lam_g, rb_g = path("group")
    m = quiet(lambda: ProviderPenalizedLogistic(penalty_type="group_lasso", groups=np.array([1, 1, 2, 2, 3, 3]),
                                                lambda_path=lam_g, **TIGHT).fit(X, y, provider_id=prov))
    out["group"] = rel(m.coef_path_, rb_g)

    lam_u, rb_u = path("unpenalized")
    m = quiet(lambda: ProviderPenalizedLogistic(penalty_factor=np.array([0, 1, 1, 1, 1, 1.0]),
                                                lambda_path=lam_u * 5 / 6, **TIGHT).fit(X, y, provider_id=prov))
    out["unpenalized"] = rel(m.coef_path_, rb_u)

    lam_d, rb_d = path("lasso_default")
    m = quiet(lambda: ProviderPenalizedLogistic(lambda_path=lam_d).fit(X, y, provider_id=prov))
    out["defaults"] = rel(m.coef_path_, rb_d)

    lin = read("data_linear.csv")
    dummies = pd.get_dummies(lin["provider"], dtype=float)
    Xl = pd.concat([lin[COLS], dummies], axis=1)
    pf = np.r_[np.ones(len(COLS)), np.zeros(dummies.shape[1])]
    lam_l, rb_l = path("linear")
    m = quiet(lambda: PenalizedLinear(penalty_factor=pf, fit_intercept=False, lambda_path=lam_l * 6 / Xl.shape[1],
                                      outer_tol=1e-14, inner_tol=1e-14, max_inner_iter=100000).fit(Xl, lin["y"]))
    out["linear"] = rel(m.coef_path_[:, :len(COLS)], rb_l)

    s = read("data_survival.csv")
    lam_c, rb_c = path("cox")
    m = quiet(lambda: PenalizedCoxPH(lambda_path=lam_c, outer_tol=1e-12, inner_tol=1e-14, max_inner_iter=100000,
                                     max_outer_iter=1000).fit(s[COLS], start=s["start"], stop=s["stop"],
                                                              event=s["event"], strata=s["provider"]))
    out["cox"] = rel(m.coef_path_, rb_c)

    rows = [
        ("Logistic lasso path", out["lasso"]),
        ("Provider effects along it", out["effects"]),
        ("Logistic group lasso path", out["group"]),
        ("One risk factor unpenalized", out["unpenalized"]),
        ("Linear lasso path", out["linear"]),
        ("Cox lasso path, stratified", out["cox"]),
    ]
    lines = [
        "/**",
        " * The penalized models page's comparison of R pprof's var_select() with pprof_py, on the paths of",
        " * sim_kecc(n_providers = 200, n_covariates = 6, beta = c(0.5, -0.4, 0.3, 0, 0, 0), seed = 1), both packages",
        " * tightened. Written by scripts/data/penalized-parity.py; do not edit by hand.",
        " */",
        "",
        "/** Largest difference along each path, relative to its largest coefficient (or provider effect). */",
        "export const ROWS = [",
        *[f"  {{ label: '{label}', value: {value:.3g} }}," for label, value in rows],
        "];",
        "",
    ]
    assert not any("'" in label for label, _ in rows)
    with open("src/lib/penalizedParity.ts", "w") as f:
        f.write("\n".join(lines))
    for key, value in out.items():
        print(f"{key:12s} {value:.4g}")
    shutil.rmtree(tmp)


if __name__ == "__main__":
    main()
