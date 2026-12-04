"""Write src/lib/reference200.ts, the data of the reference distributions page's first figure.

    python3 scripts/data/reference200.py

Run from the repository root, with R (R pprof) on the path. It takes R pprof's sim_kecc(n_providers = 200, seed = 1),
fits logistic fixed effects with fit_logistic_fe(), and tests every provider with the score test and the
patient-clustered variance, test(fit, statistic = "score", variance = "robust"), as the page's code does. It records:

- each provider's statistic and number of patients, and its group among four of 50 by patients, as R pprof's
  null_model() forms them by default (by rank);
- the empirical null of each group, null_model("empirical", tst) at R pprof's defaults (Huber's estimate, 20
  iterations to 1e-4), and one empirical null for all 200, null_model("empirical", tst, n_groups = 1).

The figure flags a provider when its calibrated statistic is beyond 1.959964 (the 97.5% normal quantile) in either
direction. The script checks that this rule, applied to the rounded values written, gives R's own flags under N(0, 1),
under both empirical nulls and under a fixed N(0, 2^2), and prints the counts the page quotes.
"""
import os
import shutil
import subprocess
import tempfile

import numpy as np
import pandas as pd

C = 1.959963984540054

R_SCRIPT = r"""
suppressMessages(library(pprof))
dir <- commandArgs(TRUE)[1]
num <- function(d) { for (k in names(d)) if (is.double(d[[k]])) d[[k]] <- sprintf("%.17g", d[[k]]); d }
d <- sim_kecc(n_providers = 200, seed = 1)
pd <- pp_data(d, y = "y", x = c("x1", "x2", "x3"), provider = "provider", patient = "patient", message = FALSE)
fit <- fit_logistic_fe(pd)
tst <- test(fit, statistic = "score", variance = "robust")
four <- null_model("empirical", tst)
one <- null_model("empirical", tst, n_groups = 1)
sizes <- attr(tst, "sizes")
out <- data.frame(provider = tst$provider, z = tst$statistic, patients = sizes$patients[match(tst$provider, sizes$provider)],
                  group = four$group[tst$provider], theoretical = tst$flag, four = calibrate(tst, four)$flag,
                  one = calibrate(tst, one)$flag, fixed2 = calibrate(tst, null_model("fixed", sd = 2))$flag)
write.csv(num(out), file.path(dir, "providers.csv"), row.names = FALSE, quote = FALSE)
write.csv(num(rbind(four$diagnostics, one$diagnostics)[, c("group", "n_providers", "min_size", "max_size",
                                                          "null_mean", "null_sd")]),
          file.path(dir, "nulls.csv"), row.names = FALSE, quote = FALSE)
cat(nrow(d), "records,", length(unique(d$patient)), "patients,", sum(d$y), "events\n")
"""


def main():
    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(["Rscript", "-e", R_SCRIPT, tmp], check=True)
        p = pd.read_csv(os.path.join(tmp, "providers.csv"), float_precision="round_trip")
        nulls = pd.read_csv(os.path.join(tmp, "nulls.csv"), float_precision="round_trip")
    finally:
        shutil.rmtree(tmp)
    four, one = nulls.iloc[:4], nulls.iloc[4]
    z = np.round(p.z.to_numpy(), 6)
    group = p.group.to_numpy()
    mean4 = np.round(four.null_mean.to_numpy(), 6)
    sd4 = np.round(four.null_sd.to_numpy(), 6)
    mean1, sd1 = round(float(one.null_mean), 6), round(float(one.null_sd), 6)

    def flags(mu, sigma):
        zc = (z - mu) / sigma
        return np.where(zc > C, 1, np.where(zc < -C, -1, 0))

    checks = {
        "theoretical": flags(0.0, 1.0),
        "four": flags(mean4[group - 1], sd4[group - 1]),
        "one": flags(mean1, sd1),
        "fixed2": flags(0.0, 2.0),
    }
    for key, f in checks.items():
        assert (f == p[key].to_numpy()).all(), key
        print(f"{key}: {int((f == 1).sum())} above, {int((f == -1).sum())} below, {int((f == 0).sum())} not flagged")
    for g, row in four.iterrows():
        print(f"group {int(row.group)}: {int(row.n_providers)} providers, {int(row.min_size)} to {int(row.max_size)} "
              f"patients, N({row.null_mean:.4f}, {row.null_sd:.4f}^2)")
    print(f"one null: N({mean1:.6f}, {sd1:.6f}^2); statistics {z.min():.3f} to {z.max():.3f}")

    f6 = lambda v: f"{v:.6f}"  # noqa: E731
    lines = [
        "/**",
        " * The reference distributions page's first figure: R pprof's sim_kecc(n_providers = 200, seed = 1), its",
        " * logistic fixed-effects fit and the score tests with the patient-clustered variance,",
        ' * test(fit, statistic = "score", variance = "robust"). Written by scripts/data/reference200.py; do not edit by hand.',
        " */",
        "",
        "/** Each provider's statistic, in the order of the providers' identifiers. */",
        f"export const Z = [{', '.join(f6(v) for v in z)}];",
        "/** Each provider's number of patients. */",
        f"export const PATIENTS = [{', '.join(str(int(v)) for v in p.patients)}];",
        "/** Each provider's size group, 1 to 4, as R pprof's null_model() forms them by default. */",
        f"export const GROUP = [{', '.join(str(int(v)) for v in group)}];",
        "/** The empirical null of each group at R pprof's defaults, with the group's smallest and largest size. */",
        "export const NULL4 = [",
        *[f"  {{ mean: {f6(m)}, sd: {f6(s)}, lo: {int(r.min_size)}, hi: {int(r.max_size)} }},"
          for m, s, (_, r) in zip(mean4, sd4, four.iterrows())],
        "];",
        "/** One empirical null for all 200 providers. */",
        f"export const NULL1 = {{ mean: {f6(mean1)}, sd: {f6(sd1)} }};",
        "",
    ]
    with open("src/lib/reference200.ts", "w") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main()
