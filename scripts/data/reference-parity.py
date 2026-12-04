"""Compare R pprof's null models with pprof_py's, and write src/lib/referenceParity.ts.

    python3 scripts/data/reference-parity.py

Run from the repository root, with R (R pprof) on the path and pprof_py importable (`.repos/pprof_py` after
`npm run sync`). pprof_spark has no empirical null, so no fixture covers it in R pprof's terms; the reference
distributions page's comparison is made here, on R pprof's sim_kecc(n_providers = 200, seed = 1), written by R with
17 significant digits so that pprof_py reads exactly R's data:

- the logistic fixed-effects fit's score tests with the patient-clustered variance (R's `variance = "robust"`,
  pprof_py's `"robust_score"`), and the empirical null fitted to them four ways: R's defaults (four groups by rank,
  Huber's estimate, 20 iterations to 1e-4) against pprof_py with the same settings; pprof_py's defaults (groups by
  quartile, the bisquare to 1e-8) against R with the same settings; MM-estimates; one null for all providers;
- the calibrated statistics and p-values under R's defaults;
- the patient-clustered Wald tests' calibrated limits, under the empirical null and under a fixed N(0.5, 2^2);
- the mid-p tests of a Cox fit to sim_kecc(n_providers = 200, type = "survival", seed = 1), stratified by provider,
  with the empirical null grouped by quartiles of person-time, as both packages document for the survival measures:
  the null and the calibrated limits.

The nulls' centres and spreads are compared relative to the group's spread, the statistics relative to the largest,
the p-values element by element, and the limits relative to the largest finite limit. The report also compares each
package's defaults with the other's.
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
from pprof_py import CoxPH, LogisticFixedEffectModel  # noqa: E402
from pprof_py.inference import HUBER_RLM, MM_RLM, EmpiricalNull, FixedNull  # noqa: E402

COLS = ["x1", "x2", "x3"]

R_SCRIPT = r"""
suppressMessages(library(pprof))
dir <- commandArgs(TRUE)[1]
num <- function(d) { for (k in names(d)) if (is.double(d[[k]])) d[[k]] <- sprintf("%.17g", d[[k]]); d }
save <- function(d, f) write.csv(num(d), file.path(dir, f), row.names = FALSE, quote = FALSE)
d <- sim_kecc(n_providers = 200, seed = 1); save(d, "binary.csv")
pd <- pp_data(d, y = "y", x = c("x1", "x2", "x3"), provider = "provider", patient = "patient", message = FALSE)
fit <- fit_logistic_fe(pd)
tst <- test(fit, statistic = "score", variance = "robust")
nulls <- list(huber_rank = null_model("empirical", tst),
              bisquare_quantile = null_model("empirical", tst, grouping = "quantile", estimator = "bisquare",
                                             maxit = 1000, acc = 1e-8),
              mm = null_model("empirical", tst, estimator = "mm"),
              one = null_model("empirical", tst, n_groups = 1))
for (k in names(nulls)) save(nulls[[k]]$diagnostics[, c("group", "n_providers", "null_mean", "null_sd")],
                             paste0("null_", k, ".csv"))
for (k in names(nulls)) {
  cal <- calibrate(tst, nulls[[k]])
  save(data.frame(provider = cal$provider, z = cal$statistic, group = cal$null_group, null_mean = cal$null_mean,
                  null_sd = cal$null_sd, z_adjusted = cal$z_adjusted, p = cal$p, flag = cal$flag),
       paste0("cal_", k, ".csv"))
}
wald <- test(fit, statistic = "wald", variance = "robust")
for (k in c("empirical", "fixed")) {
  nm <- if (k == "empirical") null_model("empirical", wald) else null_model("fixed", mean = 0.5, sd = 2)
  cal <- calibrate(wald, nm)
  save(data.frame(provider = cal$provider, lower = cal$lower, upper = cal$upper, flag = cal$flag),
       paste0("wald_", k, ".csv"))
}
s <- sim_kecc(n_providers = 200, type = "survival", seed = 1); save(s, "survival.csv")
ps <- pp_data(s, x = c("x1", "x2", "x3"), provider = "provider", patient = "patient", time = "stop",
              start = "start", event = "event", message = FALSE)
cox <- fit_cox(ps, strata = "provider", ties = "breslow")
mid <- test(cox, statistic = "midp",
            null_model = function(t) null_model("empirical", t, size = t$person_time, grouping = "quantile"))
save(data.frame(provider = mid$provider, z = mid$statistic, null_mean = mid$null_mean, null_sd = mid$null_sd,
                group = mid$null_group, lower = mid$lower, upper = mid$upper, flag = mid$flag,
                person_time = mid$person_time), "cox_midp.csv")
"""


def quiet(fn):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return fn()


def main():
    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(["Rscript", "-e", R_SCRIPT, tmp], check=True)
        read = lambda f: pd.read_csv(os.path.join(tmp, f), float_precision="round_trip")  # noqa: E731
        df = read("binary.csv")
        model = LogisticFixedEffectModel()
        quiet(lambda: model.fit(df, y_var="y", x_vars=COLS, provider_var="provider", obs_id_var="patient"))
        ids = model.provider_ids_
        patients = df.groupby("provider")["patient"].nunique()[ids].to_numpy()
        raw = quiet(lambda: model.test(test_method="robust_score"))
        estimators = {
            "huber_rank": dict(grouping="rank", estimator=HUBER_RLM),
            "bisquare_quantile": {},                                  # pprof_py's defaults
            "mm": dict(grouping="rank", estimator=MM_RLM),
            "one": dict(n_groups=1, estimator=HUBER_RLM),
        }
        out, report = {}, []
        for key, options in estimators.items():
            null = quiet(lambda: EmpiricalNull.fit(raw["z_raw"], size=patients, **options))
            r = read(f"null_{key}.csv").set_index("group")
            p = null.diagnostics.set_index("group").loc[r.index]
            out[f"null_{key}"] = float(np.max(np.maximum(np.abs(p.null_mean - r.null_mean),
                                                         np.abs(p.null_sd - r.null_sd)) / r.null_sd))
            cal = quiet(lambda: model.test(test_method="robust_score", null_model=null))
            rc = read(f"cal_{key}.csv").set_index("provider")
            c = cal.loc[rc.index]
            same_flags = bool((c.flag.to_numpy(float) == rc.flag.to_numpy(float)).all())
            same_groups = bool((c.null_group.to_numpy(float) == rc.group.to_numpy(float)).all())
            report.append(f"{key}: groups {list(r.n_providers)}, sd {np.round(r.null_sd.to_numpy(), 4)}, "
                          f"flags {int((rc.flag == 1).sum())} above, {int((rc.flag == -1).sum())} below; "
                          f"same groups {same_groups}, same flags {same_flags}")
            if key == "huber_rank":
                out["z_adjusted"] = float(np.max(np.abs(c.z_adjusted - rc.z_adjusted)) / np.max(np.abs(rc.z_adjusted)))
                out["p"] = float(np.max(np.abs(c.p_value - rc.p) / rc.p))
                out["z"] = float(np.max(np.abs(c.z_raw - rc.z)) / np.max(np.abs(rc.z)))
        # each package's defaults against the other's
        r_def = read("cal_huber_rank.csv").set_index("provider")
        py_def = quiet(lambda: model.test(test_method="robust_score",
                                          null_model=EmpiricalNull.fitter(size=patients))).loc[r_def.index]
        r_sd = read("null_huber_rank.csv").set_index("group").null_sd
        py_sd = py_def.groupby("null_group").null_sd.first()
        moved = int((py_def.null_group.to_numpy(float) != r_def.group.to_numpy(float)).sum())
        differ = int((py_def.flag.to_numpy(float) != r_def.flag.to_numpy(float)).sum())
        report.append(f"defaults: pprof_py's group spreads over R's {np.round(py_sd.to_numpy() / r_sd.to_numpy(), 4)}; "
                      f"{moved} providers in another group; flags differ for {differ} providers; pprof_py's groups "
                      f"{py_def.null_group.value_counts().sort_index().tolist()}, "
                      f"{int((py_def.flag == 1).sum())} above and {int((py_def.flag == -1).sum())} below")

        null_w = EmpiricalNull.fitter(size=patients, grouping="rank", estimator=HUBER_RLM)
        for key, nm in (("empirical", null_w), ("fixed", FixedNull(mean=0.5, sd=2.0))):
            w = quiet(lambda: model.test(test_method="robust_wald", null_model=nm))
            rw = read(f"wald_{key}.csv").set_index("provider")
            w = w.loc[rw.index]
            lim_r = np.r_[rw.lower.to_numpy(), rw.upper.to_numpy()]
            lim_p = np.r_[w.ci_lower.to_numpy(), w.ci_upper.to_numpy()]
            fin = np.isfinite(lim_r)
            assert (np.isfinite(lim_p) == fin).all()
            out[f"wald_{key}"] = float(np.max(np.abs(lim_p[fin] - lim_r[fin])) / np.max(np.abs(lim_r[fin])))
            report.append(f"wald {key}: flags {int((rw.flag == 1).sum())} above, {int((rw.flag == -1).sum())} below; "
                          f"same flags {bool((w.flag.to_numpy(float) == rw.flag.to_numpy(float)).all())}")

        sv = read("survival.csv")
        cox = CoxPH(ties="breslow")
        quiet(lambda: cox.fit(sv[COLS], start=sv["start"], stop=sv["stop"], event=sv["event"], strata=sv["provider"]))
        data = dict(start=sv["start"], stop=sv["stop"], event=sv["event"], provider_id=sv["provider"])
        time = quiet(lambda: cox.calculate_standardized_measures(sv[COLS], **data))["indirect"]["person_time"]
        mid = quiet(lambda: cox.test(sv[COLS], **data, null_model=EmpiricalNull.fitter(
            size=time.to_numpy(), estimator=HUBER_RLM)))
        rm = read("cox_midp.csv").set_index("provider")
        m = mid.loc[rm.index]
        out["cox_z"] = float(np.max(np.abs(m.z_raw - rm.z)) / np.max(np.abs(rm.z)))
        out["cox_null"] = float(np.max(np.maximum(np.abs(m.null_mean - rm.null_mean),
                                                  np.abs(m.null_sd - rm.null_sd)) / rm.null_sd))
        lim_r = np.r_[rm.lower.to_numpy(), rm.upper.to_numpy()]
        lim_p = np.r_[m.ci_lower.to_numpy(), m.ci_upper.to_numpy()]
        fin = np.isfinite(lim_r)
        assert (np.isfinite(lim_p) == fin).all()
        out["cox_limits"] = float(np.max(np.abs(lim_p[fin] - lim_r[fin])) / np.max(np.abs(lim_r[fin])))
        groups = rm.groupby("group").agg(n=("null_sd", "size"), sd=("null_sd", "first"), mean=("null_mean", "first"))
        report.append(f"cox: {int(sv['event'].sum())} events; groups {groups.n.tolist()}, sd "
                      f"{np.round(groups.sd.to_numpy(), 4)}; flags {int((rm.flag == 1).sum())} above, "
                      f"{int((rm.flag == -1).sum())} below; same flags "
                      f"{bool((m.flag.to_numpy(float) == rm.flag.to_numpy(float)).all())}; "
                      f"same groups {bool((m.null_group.to_numpy(float) == rm.group.to_numpy(float)).all())}")
    finally:
        shutil.rmtree(tmp)

    rows = [
        ("Null, R’s defaults", out["null_huber_rank"]),
        ("Null, pprof_py’s defaults", out["null_bisquare_quantile"]),
        ("MM-estimates", out["null_mm"]),
        ("One null for all providers", out["null_one"]),
        ("Calibrated statistics", out["z_adjusted"]),
        ("Calibrated p-values", out["p"]),
        ("Wald limits, empirical null", out["wald_empirical"]),
        ("Wald limits, fixed null", out["wald_fixed"]),
        ("Cox: null by person-time", out["cox_null"]),
        ("Cox: mid-p limits", out["cox_limits"]),
    ]
    assert not any("'" in label for label, _ in rows)
    lines = [
        "/**",
        " * The reference distributions page's comparison of R pprof's null models with pprof_py's, on",
        " * sim_kecc(n_providers = 200, seed = 1) and, for the Cox rows, its survival version. Written by",
        " * scripts/data/reference-parity.py; do not edit by hand.",
        " */",
        "",
        "/** Largest difference in each comparison, relative as the script's docstring says. */",
        "export const ROWS = [",
        *[f"  {{ label: '{label}', value: {value:.3g} }}," for label, value in rows],
        "];",
        "",
    ]
    with open("src/lib/referenceParity.ts", "w") as f:
        f.write("\n".join(lines))
    for key, value in out.items():
        print(f"{key:24s} {value:.4g}")
    for line in report:
        print(line)


if __name__ == "__main__":
    main()
