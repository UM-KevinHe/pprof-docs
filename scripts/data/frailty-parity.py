"""Compare pprof_py's FrailtyCoxPH with R's survival::coxph and its frailty() term, and write src/lib/frailtyParity.ts.

    python3 scripts/data/frailty-parity.py

Run from the repository root, with R (R pprof, survival, jsonlite) on the path and pprof_py importable
(`.repos/pprof_py` after `npm run sync`). No fixture covers this model in any package, so the page's comparison is
made here, on eight cases:

- the code section's data, R pprof's sim_kecc(n_providers = 200, type = "survival", seed = 1), and the same data
  stratified by x2;
- the frailty-em page's example, 60 providers simulated with θ = 0.3, and its companion with θ = 0.05;
- the θ = 0.3 example with its times rounded up to the nearest half, under Breslow's ties and under Efron's;
- the θ = 0.3 example with an offset, and with whole-number case weights, which pprof_py and R also fit with each row
  repeated as many times as its weight.

Each case is fitted three ways in each package: at the defaults; with the search for θ tightened (pprof_py to 1e-12;
R with frailty(eps = 1e-12) and coxph.control(outer.max = 200)); and at θ fixed at pprof_py's tightened estimate.
R's fits other than the defaults use the dense computation (sparse = FALSE) and leave times as they are
(timefix = FALSE), so that both packages fit the same model to the same numbers. The θ R reports is the last one
it fitted, as print() shows it; fit$history[[1]]$theta is the next one its search would have tried.
"""
import json
import os
import subprocess
import sys
import tempfile
import warnings

import numpy as np
import pandas as pd
from scipy.special import gammaln

sys.path.insert(0, os.path.join(os.getcwd(), ".repos", "pprof_py"))
from pprof_py import FrailtyCoxPH  # noqa: E402

R_SCRIPT = r"""
suppressMessages({library(pprof); library(survival); library(jsonlite)})
args <- commandArgs(TRUE); dir <- args[1]
if (args[2] == "data") {
  s <- sim_kecc(n_providers = 200, type = "survival", seed = 1)
  for (k in names(s)) if (is.double(s[[k]])) s[[k]] <- sprintf("%.17g", s[[k]])
  write.csv(s, file.path(dir, "kecc200.csv"), row.names = FALSE, quote = FALSE)
  quit(save = "no")
}
cases <- fromJSON(file.path(dir, "cases.json")); py <- fromJSON(file.path(dir, "py.json")); out <- list()
for (name in names(cases)) {
  c <- cases[[name]]; d <- read.csv(file.path(dir, c$file))
  lhs <- if (!is.null(c$time)) sprintf("Surv(%s, %s)", c$time, c$event) else sprintf("Surv(%s, %s, %s)", c$start, c$stop, c$event)
  rhs <- paste(c$x, collapse = " + ")
  if (!is.null(c$strata)) rhs <- paste0(rhs, sprintf(" + strata(%s)", c$strata))
  if (!is.null(c$offset)) rhs <- paste0(rhs, sprintf(" + offset(%s)", c$offset))
  ties <- if (is.null(c$ties)) "breslow" else c$ties
  run <- function(frail, control, data = d) {
    fo <- as.formula(paste(lhs, "~", rhs, "+", frail))
    f <- if (is.null(c$weights)) coxph(fo, data = data, ties = ties, control = control)
         else coxph(fo, data = data, ties = ties, control = control, weights = data[[c$weights]], robust = FALSE)
    h <- f$history[[1]]
    nf <- length(unique(data[[c$group]]))
    fr <- if (is.null(f$frail)) exp(tail(unname(coef(f)), nf)) else exp(f$frail)
    list(theta = if (is.null(h$history)) h$theta else unname(h$history[nrow(h$history), 1]), done = isTRUE(h$done),
         outer = f$iter[1], cloglik = h$c.loglik, events = sum(data[[c$event]]),
         beta = I(unname(coef(f))[seq_along(c$x)]), frailty = as.list(setNames(fr, levels(factor(data[[c$group]])))))
  }
  g <- c$group
  dense <- sprintf("frailty(%s, distribution = 'gamma', sparse = FALSE", g)
  tight <- coxph.control(outer.max = 200, eps = 1e-11, toler.chol = 1e-13, timefix = FALSE)
  res <- list(
    default = run(sprintf("frailty(%s, distribution = 'gamma')", g), coxph.control()),
    tight = run(paste0(dense, ", eps = 1e-12)"), tight),
    fixed = run(sprintf("%s, theta = %.17g)", dense, py[[name]]$tight$theta),
                coxph.control(eps = 1e-12, toler.chol = 1e-13, iter.max = 100, timefix = FALSE)))
  if (!is.null(c$weights)) {
    rep <- d[rep(seq_len(nrow(d)), d[[c$weights]]), ]; rep[[c$weights]] <- 1
    res$replicated <- run(paste0(dense, ", eps = 1e-12)"), tight, rep)
  }
  out[[name]] <- res
}
writeLines(toJSON(out, digits = NA, auto_unbox = TRUE), file.path(dir, "r.json"))
"""


def simulate(theta, seed, m=60):
    """The frailty-em page's example: m providers of 30 to 80 records, x ~ N(0, 1), β = 0.5, censoring on (0, 15)."""
    r = np.random.default_rng(seed)
    rows = []
    for g in range(m):
        n = int(r.integers(30, 81))
        z = r.gamma(1 / theta, theta)
        x = r.normal(size=n)
        t = r.exponential(1 / (0.1 * z * np.exp(0.5 * x)))
        c = r.uniform(0, 15, n)
        rows.append(pd.DataFrame({"time": np.minimum(t, c), "status": (t <= c).astype(int), "x": x, "group": f"G{g:02d}"}))
    return pd.concat(rows, ignore_index=True)


def marginal_loglik(df, case, model, theta):
    """Equation 2 of the frailty-em page, for an unstratified, unweighted case with (start, stop] rows."""
    eta = df[case["x"]].to_numpy() @ model.coef_
    base = model.baseline_hazard_
    t = base["time"].to_numpy()
    cum = np.concatenate([[0.0], base["hazard"].to_numpy()])
    at = lambda x: cum[np.searchsorted(t, x, side="right")]  # noqa: E731
    exposure = np.exp(eta) * (at(df[case["stop"]].to_numpy()) - at(df[case["start"]].to_numpy()))
    codes, _ = pd.factorize(df[case["group"]])
    lam = np.bincount(codes, weights=exposure)
    d = np.bincount(codes, weights=df[case["event"]].to_numpy())
    ev = df[case["event"]].to_numpy() == 1
    jumps = np.diff(cum)[np.searchsorted(t, df[case["stop"]].to_numpy()[ev])]
    a = 1.0 / theta
    return (np.sum(np.log(jumps)) + np.sum(eta[ev])
            + np.sum(a * np.log(a) - gammaln(a) + gammaln(a + d) - (a + d) * np.log(a + lam)))


def fit_py(df, case, **opt):
    kw = dict(event=df[case["event"]], frailty=df[case["group"]])
    if "time" in case:
        kw["duration"] = df[case["time"]]
    else:
        kw.update(start=df[case["start"]], stop=df[case["stop"]])
    if "strata" in case:
        kw["strata"] = df[case["strata"]]
    if "weights" in case:
        kw["sample_weight"] = df[case["weights"]]
    if "offset" in case:
        kw["offset"] = df[case["offset"]]
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return FrailtyCoxPH(ties=case.get("ties", "breslow"), **opt).fit(df[case["x"]], **kw)


def summary(model):
    return dict(theta=model.theta_, beta=[float(b) for b in np.ravel(model.coef_)], n_iter=int(model.n_iter_),
                converged=bool(model.converged_), mean_frailty=float(np.mean(model.frailty_)),
                frailty=dict(zip(map(str, model.frailty_labels_), map(float, model.frailty_))))


def rel(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return float(np.max(np.abs(a - b) / np.abs(b)))


def main():
    tmp = tempfile.mkdtemp()
    subprocess.run(["Rscript", "-e", R_SCRIPT, tmp, "data"], check=True)
    em = simulate(0.3, 11)
    em.to_csv(os.path.join(tmp, "em60.csv"), index=False)
    simulate(0.05, 12).to_csv(os.path.join(tmp, "weak60.csv"), index=False)
    tied = em.assign(time=np.ceil(em["time"] * 2) / 2)
    tied.to_csv(os.path.join(tmp, "tied60.csv"), index=False)
    extra = em.assign(w=np.random.default_rng(5).integers(1, 4, len(em)).astype(float),
                      off=0.3 * np.random.default_rng(21).normal(size=len(em)))
    extra.to_csv(os.path.join(tmp, "extra60.csv"), index=False)
    right = dict(x=["x"], group="group", time="time", event="status")
    counting = dict(file="kecc200.csv", group="provider", start="start", stop="stop", event="event")
    cases = {
        "kecc200": dict(counting, x=["x1", "x2", "x3"], label="200 facilities, (start, stop] records"),
        "strata": dict(counting, x=["x1", "x3"], strata="x2", label="The same, stratified by x2"),
        "em60": dict(right, file="em60.csv", label="60 providers simulated with θ = 0.3"),
        "weak60": dict(right, file="weak60.csv", label="60 providers simulated with θ = 0.05"),
        "tied": dict(right, file="tied60.csv", label="Times rounded up to halves, Breslow's ties"),
        "offset": dict(right, file="extra60.csv", offset="off", label="With an offset"),
        "weights": dict(right, file="extra60.csv", weights="w", label="With case weights of 1 to 3"),
        "efron": dict(right, file="tied60.csv", ties="efron", label="Times rounded up to halves, Efron's ties"),
    }
    with open(os.path.join(tmp, "cases.json"), "w") as f:
        json.dump(cases, f)

    py = {}
    for name, case in cases.items():
        df = pd.read_csv(os.path.join(tmp, case["file"]), float_precision="round_trip")
        res = dict(default=summary(fit_py(df, case)), tight=summary(fit_py(df, case, max_iter=20000, tol=1e-12)))
        res["fixed"] = summary(fit_py(df, case, theta=res["tight"]["theta"], theta_fixed=True, max_iter=20000, tol=1e-12))
        if name == "kecc200":
            fixed = fit_py(df, case, theta=res["tight"]["theta"], theta_fixed=True, max_iter=20000, tol=1e-12)
            res["marginal"] = float(marginal_loglik(df, case, fixed, res["tight"]["theta"]))
        if "weights" in case:
            rep = df.loc[df.index.repeat(df[case["weights"]].astype(int))].reset_index(drop=True)
            rep[case["weights"]] = 1.0
            res["replicated"] = summary(fit_py(rep, case, max_iter=20000, tol=1e-12))
        if name == "efron":
            res["long"] = summary(fit_py(df, case, max_iter=1000, tol=1e-12))
        py[name] = res
        print(f"{name}: pprof_py θ {res['default']['theta']:.6f} at its defaults, {res['tight']['theta']:.8f} tightened",
              flush=True)
    with open(os.path.join(tmp, "py.json"), "w") as f:
        json.dump(py, f)
    subprocess.run(["Rscript", "-e", R_SCRIPT, tmp, "fit"], check=True)
    with open(os.path.join(tmp, "r.json")) as f:
        r = json.load(f)

    report = {}
    for name, case in cases.items():
        P, R = py[name], r[name]
        labels = sorted(P["fixed"]["frailty"])
        report[name] = dict(
            label=case["label"],
            beta=rel(R["fixed"]["beta"], P["fixed"]["beta"]),
            frailty=rel([R["fixed"]["frailty"][k] for k in labels], [P["fixed"]["frailty"][k] for k in labels]),
            theta_tight=rel(R["tight"]["theta"], P["tight"]["theta"]),
            theta_default=rel(R["default"]["theta"], P["default"]["theta"]),
            py=P, r=R)
    k = report["kecc200"]
    loglik = rel(r["kecc200"]["fixed"]["cloglik"] - r["kecc200"]["fixed"]["events"], py["kecc200"]["marginal"])
    rows = [
        ("Coefficients, at the same θ", k["beta"]),
        ("Posterior means, at the same θ", k["frailty"]),
        ("Log-likelihood, at the same θ", loglik),
        ("θ, both searches tightened", k["theta_tight"]),
    ]
    assert not any("'" in label for label, _ in rows)
    lines = [
        "/**",
        " * The shared frailty Cox page's comparison of pprof_py's FrailtyCoxPH with R's survival::coxph, on the code",
        " * section's data. Written by scripts/data/frailty-parity.py; do not edit by hand.",
        " */",
        "",
        "/** Relative differences between the two packages. */",
        "export const ROWS = [",
        *[f"  {{ label: '{label}', value: {value:.3g} }}," for label, value in rows],
        "];",
        "",
    ]
    with open("src/lib/frailtyParity.ts", "w") as out:
        out.write("\n".join(lines))

    print("\nrelative differences, R against pprof_py")
    print(f"{'case':<46} {'β, same θ':>10} {'w, same θ':>10} {'θ tight':>10} {'θ default':>10}  R θ default (done) / pprof_py θ default (converged)")
    for name, v in report.items():
        print(f"{v['label']:<46} {v['beta']:>10.2e} {v['frailty']:>10.2e} {v['theta_tight']:>10.2e} {v['theta_default']:>10.2e}  "
              f"{v['r']['default']['theta']:.6f} ({v['r']['default']['done']}, {v['r']['default']['outer']} outer) / "
              f"{v['py']['default']['theta']:.6f} ({v['py']['default']['converged']}, {v['py']['default']['n_iter']} EM)")
        print(f"{'':<46} θ tightened: R {v['r']['tight']['theta']:.8f} ({v['r']['tight']['outer']} outer), "
              f"pprof_py {v['py']['tight']['theta']:.8f} ({v['py']['tight']['n_iter']} EM); "
              f"mean posterior frailty {v['py']['tight']['mean_frailty']:.4f}")
    print(f"marginal log-likelihood at the same θ: R's I-likelihood less the events against equation 2: {loglik:.2e}")
    w = report["weights"]
    print(f"weights: pprof_py weighted θ {w['py']['tight']['theta']:.8f}, replicated {w['py']['replicated']['theta']:.8f}; "
          f"R weighted {w['r']['tight']['theta']:.8f}, replicated {w['r']['replicated']['theta']:.8f}")
    e = report["efron"]
    print(f"efron: pprof_py θ {e['py']['default']['theta']:.4f} after {e['py']['default']['n_iter']} EM iterations "
          f"(mean frailty {e['py']['default']['mean_frailty']:.4f}), {e['py']['long']['theta']:.4f} after "
          f"{e['py']['long']['n_iter']} ({e['py']['long']['mean_frailty']:.2e}), {e['py']['tight']['theta']:.1f} after "
          f"{e['py']['tight']['n_iter']}; R {e['r']['tight']['theta']:.8f}")
    with open(os.path.join(tmp, "report.json"), "w") as f:
        json.dump(report, f)
    print(f"\nfull results in {tmp}")


if __name__ == "__main__":
    main()
