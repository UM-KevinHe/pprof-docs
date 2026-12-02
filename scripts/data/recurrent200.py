"""Simulate the hospitalizations of the lesson "Recurrent events and overdispersion" (src/lib/recurrent200.ts).

    python3 scripts/data/recurrent200.py recurrent200.csv

writes one row per gap between a patient's hospitalizations (provider, patient, start, stop, event, x1, x2, x3) and,
next to it, recurrent200_truth.csv with each facility's true multiplier. The numbers in src/lib/recurrent200.ts come
from R pprof 2.0.12 on that file:

    h   <- read.csv("recurrent200.csv")
    ph  <- pp_data(h, x = c("x1", "x2", "x3"), provider = "provider", patient = "patient",
                   time = "stop", start = "start", event = "event", cutoff = 0)
    fit <- fit_cox(ph)
    standardize(fit)                                        # observed and expected per facility
    attr(test(fit, statistic = "wald", dispersion = "deviance"), "test")$phi
"""
import sys

import numpy as np
import pandas as pd

SEED, PATIENT_SD, RATE, BETA = 9, 0.8, 1.5, np.array([0.5, -0.4, 0.3])


def simulate(seed=SEED, sd=PATIENT_SD, n_facilities=200):
    rng = np.random.default_rng(seed)
    size = rng.integers(15, 61, n_facilities)                # patients per facility, 15 to 60
    mult = np.ones(n_facilities)
    different = rng.choice(n_facilities, 40, replace=False)
    mult[different[:20]] = 1.4
    mult[different[20:]] = 0.6
    rows = []
    for i in range(n_facilities):
        for j in range(size[i]):
            x = np.array([rng.standard_normal(), float(rng.random() < 0.4), rng.standard_normal()])
            years = rng.uniform(0.5, 2.0)
            own = np.exp(sd * rng.standard_normal() - sd * sd / 2)  # the patient's own multiplier, mean 1
            k = rng.poisson(RATE * mult[i] * np.exp(x @ BETA) * own * years)
            cuts = np.concatenate([[0.0], np.sort(rng.uniform(0, years, k)), [years]])
            for r in range(k + 1):
                rows.append((f"P{i + 1:03d}", f"P{i + 1:03d}-{j + 1:03d}", cuts[r], cuts[r + 1], int(r < k), *x))
    h = pd.DataFrame(rows, columns=["provider", "patient", "start", "stop", "event", "x1", "x2", "x3"])
    truth = pd.DataFrame({"provider": [f"P{i + 1:03d}" for i in range(n_facilities)], "multiplier": mult})
    return h, truth


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "recurrent200.csv"
    h, truth = simulate()
    h.to_csv(out, index=False)
    truth.to_csv(out.replace(".csv", "_truth.csv"), index=False)
