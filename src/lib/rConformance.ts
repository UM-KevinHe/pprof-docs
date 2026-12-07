/**
 * R pprof run on pprof_spark's fixtures through its public interface, against the references the fixtures store:
 * for each case and quantity, the largest difference, whether every value is within pprof_spark's tolerance class,
 * and pprof_py's difference from the same reference where the fixtures have it. Written by
 * scripts/data/r-conformance.R, which documents every comparison; do not edit by hand.
 */
export type Setting = { id: string; label: string; call: string };
export type Check = {
  case: string; variant?: string; quantity: string; class: string; basis: 'relative' | 'largest'; n: number;
  /** By setting id: the largest difference, and whether every value is within the class. */
  r: Record<string, number | null>; within: Record<string, boolean | null>;
  /** pprof_py's difference from the same reference. */
  python?: number; iterations?: Record<string, number>;
  /** By setting id: providers with the same flag, and providers both packages tested. */
  flags?: Record<string, [number, number]>;
};
export type Section = { id: string; model: string; part: 'fit' | 'tests' | 'measures'; against: string; checks: Check[] };
type AtBound = { nearest: number; farthest: number; directRatio?: number };
export type Bound = {
  case: string; providers: number; noEvents: number; allEvents: number; rows: number; median: number;
  r: Record<string, AtBound>; python: AtBound;
};
export type RConformance = {
  provenance: {
    pprof: string; pprofCommit: string; fixturesCommit: string; r: string; platform: string; os: string;
    survival: string; poibin: string; references: { base: string; python: string };
  };
  settings: Setting[]; sections: Section[]; bound: Bound[];
};

export const R_CONFORMANCE: RConformance = {
  "provenance": {
    "pprof": "2.0.12",
    "pprofCommit": "d780cf50e11e4e5ff9008f14732e35cf632762f0",
    "fixturesCommit": "2c3cdcb6bd376007b795b0bf34877354020f686c",
    "r": "4.5.0",
    "platform": "aarch64-apple-darwin24.2.0",
    "os": "macOS 27.3",
    "survival": "3.8.3",
    "poibin": "1.6",
    "references": {
      "base": "R 4.3.3: stats::glm, stats::lm",
      "python": "pprof_py 0.7.0"
    }
  },
  "settings": [
    {
      "id": "default",
      "label": "as shipped",
      "call": "fit_logistic_fe(pd)"
    },
    {
      "id": "tol8",
      "label": "tol = 1e-8",
      "call": "fit_logistic_fe(pd, tol = 1e-8)"
    },
    {
      "id": "exact",
      "label": "tol = 1e-8, no line search",
      "call": "fit_logistic_fe(pd, tol = 1e-8, backtrack = FALSE)"
    }
  ],
  "sections": [
    {
      "id": "logistic-fe-fit",
      "model": "logistic-fe",
      "part": "fit",
      "against": "glm",
      "checks": [
        {
          "case": "lfe-base",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 3.531e-11,
            "tol8": 1.401e-15,
            "exact": 1.401e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 4,
            "tol8": 5,
            "exact": 5
          },
          "python": 1.634e-15
        },
        {
          "case": "lfe-base",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 2.73e-10,
            "tol8": 1.751e-14,
            "exact": 1.751e-14
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 1.555e-14
        },
        {
          "case": "lfe-base",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 6.846e-16,
            "tol8": 1.712e-16,
            "exact": 1.712e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 0
        },
        {
          "case": "lfe-shifted",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 3.531e-11,
            "tol8": 6.885e-15,
            "exact": 6.885e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 4,
            "tol8": 5,
            "exact": 5
          },
          "python": 7.587e-15
        },
        {
          "case": "lfe-shifted",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 3.47e-11,
            "tol8": 7.247e-15,
            "exact": 7.247e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 2.118e-15
        },
        {
          "case": "lfe-shifted",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.027e-15,
            "tol8": 3.423e-16,
            "exact": 3.423e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 0
        },
        {
          "case": "lfe-binomial",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.243e-15,
            "tol8": 1.243e-15,
            "exact": 1.243e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 5,
            "tol8": 5,
            "exact": 5
          },
          "python": 1.243e-15
        },
        {
          "case": "lfe-binomial",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 3.97e-14,
            "tol8": 3.97e-14,
            "exact": 3.97e-14
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 4.231e-14
        },
        {
          "case": "lfe-binomial",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 3.874e-16,
            "tol8": 3.874e-16,
            "exact": 3.874e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 0
        },
        {
          "case": "lfe-many",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.521e-09,
            "tol8": 1.521e-09,
            "exact": 1.071e-14
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 5,
            "tol8": 5,
            "exact": 5
          },
          "python": 1.071e-14
        },
        {
          "case": "lfe-many",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 500,
          "r": {
            "default": 5.756e-07,
            "tol8": 5.756e-07,
            "exact": 4.166e-13
          },
          "within": {
            "default": false,
            "tol8": false,
            "exact": true
          },
          "python": 4.166e-13
        },
        {
          "case": "lfe-many",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.825e-15,
            "tol8": 1.825e-15,
            "exact": 4.056e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 0
        },
        {
          "case": "lfe-clustered",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 7.529e-16,
            "tol8": 7.529e-16,
            "exact": 7.529e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 5,
            "tol8": 5,
            "exact": 5
          },
          "python": 5.647e-16
        },
        {
          "case": "lfe-clustered",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 2.308e-13,
            "tol8": 2.308e-13,
            "exact": 2.308e-13
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 2.097e-13
        },
        {
          "case": "lfe-clustered",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.029e-15,
            "tol8": 1.029e-15,
            "exact": 1.029e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "python": 1.715e-16
        },
        {
          "case": "lfe-degenerate",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.819e-06,
            "tol8": 1.202e-09,
            "exact": 1.202e-09
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 6,
            "tol8": 10,
            "exact": 10
          },
          "python": 1.202e-09
        },
        {
          "case": "lfe-degenerate",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 20,
          "r": {
            "default": 1.415e-05,
            "tol8": 9.187e-09,
            "exact": 9.187e-09
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "python": 9.187e-09
        },
        {
          "case": "lfe-zero-events",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 3.168e-07,
            "tol8": 7.84e-10,
            "exact": 7.84e-10
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "iterations": {
            "default": 6,
            "tol8": 9,
            "exact": 9
          },
          "python": 7.84e-10
        },
        {
          "case": "lfe-zero-events",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "relative",
          "n": 578,
          "r": {
            "default": 1.37e-07,
            "tol8": 3.39e-10,
            "exact": 3.39e-10
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "python": 3.39e-10
        }
      ]
    },
    {
      "id": "logistic-fe-tests",
      "model": "logistic-fe",
      "part": "tests",
      "against": "pprof_py",
      "checks": [
        {
          "case": "lfe-base",
          "quantity": "exact test",
          "class": "T-test",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 7.935e-12,
            "tol8": 1.005e-13,
            "exact": 1.005e-13
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [30, 30],
            "tol8": [30, 30],
            "exact": [30, 30]
          }
        },
        {
          "case": "lfe-base",
          "quantity": "score test",
          "class": "T-test",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 8.061e-12,
            "tol8": 1.436e-15,
            "exact": 1.436e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [30, 30],
            "tol8": [30, 30],
            "exact": [30, 30]
          }
        },
        {
          "case": "lfe-shifted",
          "quantity": "exact test",
          "class": "T-test",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 7.938e-12,
            "tol8": 5.598e-14,
            "exact": 5.598e-14
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [30, 30],
            "tol8": [30, 30],
            "exact": [30, 30]
          }
        },
        {
          "case": "lfe-shifted",
          "quantity": "score test",
          "class": "T-test",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 8.063e-12,
            "tol8": 1.867e-15,
            "exact": 1.867e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [30, 30],
            "tol8": [30, 30],
            "exact": [30, 30]
          }
        },
        {
          "case": "lfe-many",
          "quantity": "exact test",
          "class": "T-test",
          "basis": "largest",
          "n": 500,
          "r": {
            "default": 4.432e-10,
            "tol8": 4.432e-10,
            "exact": 1.396e-12
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [500, 500],
            "tol8": [500, 500],
            "exact": [500, 500]
          }
        },
        {
          "case": "lfe-many",
          "quantity": "score test",
          "class": "T-test",
          "basis": "largest",
          "n": 500,
          "r": {
            "default": 5.095e-10,
            "tol8": 5.095e-10,
            "exact": 7.149e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [500, 500],
            "tol8": [500, 500],
            "exact": [500, 500]
          }
        },
        {
          "case": "lfe-clustered",
          "quantity": "exact test",
          "class": "T-test",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 1.374e-12,
            "tol8": 1.374e-12,
            "exact": 1.374e-12
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [30, 30],
            "tol8": [30, 30],
            "exact": [30, 30]
          }
        },
        {
          "case": "lfe-clustered",
          "quantity": "score test",
          "class": "T-test",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 6.489e-16,
            "tol8": 6.489e-16,
            "exact": 6.489e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [30, 30],
            "tol8": [30, 30],
            "exact": [30, 30]
          }
        },
        {
          "case": "lfe-degenerate",
          "quantity": "exact test",
          "class": "T-test",
          "basis": "largest",
          "n": 22,
          "r": {
            "default": 3.359e-07,
            "tol8": 2.792e-13,
            "exact": 2.792e-13
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [22, 22],
            "tol8": [22, 22],
            "exact": [22, 22]
          }
        },
        {
          "case": "lfe-degenerate",
          "quantity": "score test",
          "class": "T-test",
          "basis": "largest",
          "n": 22,
          "r": {
            "default": 3.578e-07,
            "tol8": 5.331e-16,
            "exact": 5.331e-16
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [22, 22],
            "tol8": [22, 22],
            "exact": [22, 22]
          }
        },
        {
          "case": "lfe-zero-events",
          "quantity": "exact test",
          "class": "T-test",
          "basis": "largest",
          "n": 600,
          "r": {
            "default": 5.015e-08,
            "tol8": 8.164e-10,
            "exact": 8.164e-10
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [600, 600],
            "tol8": [600, 600],
            "exact": [600, 600]
          }
        },
        {
          "case": "lfe-zero-events",
          "quantity": "score test",
          "class": "T-test",
          "basis": "largest",
          "n": 600,
          "r": {
            "default": 6.185e-08,
            "tol8": 3.469e-16,
            "exact": 3.469e-16
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          },
          "flags": {
            "default": [600, 600],
            "tol8": [600, 600],
            "exact": [600, 600]
          }
        }
      ]
    },
    {
      "id": "logistic-fe-measures",
      "model": "logistic-fe",
      "part": "measures",
      "against": "pprof_py",
      "checks": [
        {
          "case": "lfe-base",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 3.89e-12,
            "tol8": 4.35e-16,
            "exact": 4.35e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-base",
          "quantity": "direct ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 6.011e-11,
            "tol8": 2.172e-15,
            "exact": 2.172e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-shifted",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 3.892e-12,
            "tol8": 1.094e-15,
            "exact": 1.094e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-shifted",
          "quantity": "direct ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 6.011e-11,
            "tol8": 3.6e-15,
            "exact": 3.6e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-many",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 500,
          "r": {
            "default": 3.458e-10,
            "tol8": 3.458e-10,
            "exact": 5.053e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-many",
          "quantity": "direct ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 500,
          "r": {
            "default": 1.011e-06,
            "tol8": 1.011e-06,
            "exact": 9.528e-15
          },
          "within": {
            "default": false,
            "tol8": false,
            "exact": true
          }
        },
        {
          "case": "lfe-clustered",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 5.545e-16,
            "tol8": 5.545e-16,
            "exact": 5.545e-16
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-clustered",
          "quantity": "direct ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 1.478e-15,
            "tol8": 1.478e-15,
            "exact": 1.478e-15
          },
          "within": {
            "default": true,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-degenerate",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 22,
          "r": {
            "default": 2.284e-07,
            "tol8": 3.593e-16,
            "exact": 3.593e-16
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-degenerate",
          "quantity": "direct ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 22,
          "r": {
            "default": 13.56,
            "tol8": 1.266e-15,
            "exact": 1.266e-15
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-zero-events",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 600,
          "r": {
            "default": 1.786e-07,
            "tol8": 7.97e-16,
            "exact": 7.97e-16
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          }
        },
        {
          "case": "lfe-zero-events",
          "quantity": "direct ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 600,
          "r": {
            "default": 19.09,
            "tol8": 1.284e-14,
            "exact": 1.284e-14
          },
          "within": {
            "default": false,
            "tol8": true,
            "exact": true
          }
        }
      ]
    },
    {
      "id": "linear-fe-fit",
      "model": "linear-fe",
      "part": "fit",
      "against": "lm",
      "checks": [
        {
          "case": "lin-base",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.115e-15
          },
          "within": {
            "default": true
          },
          "python": 1.37e-15
        },
        {
          "case": "lin-base",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "largest",
          "n": 40,
          "r": {
            "default": 4.612e-16
          },
          "within": {
            "default": true
          },
          "python": 7.174e-16
        },
        {
          "case": "lin-base",
          "quantity": "variances of the effects",
          "class": "T-var",
          "basis": "relative",
          "n": 40,
          "r": {
            "default": 1.493e-15
          },
          "within": {
            "default": true
          },
          "python": 6.4e-16
        },
        {
          "case": "lin-base",
          "quantity": "covariance of the coefficients",
          "class": "T-var",
          "basis": "largest",
          "n": 6,
          "r": {
            "default": 1.035e-15
          },
          "within": {
            "default": true
          },
          "python": 1.862e-15
        },
        {
          "case": "lin-base",
          "quantity": "residual standard deviation",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 4.353e-16
          },
          "within": {
            "default": true
          },
          "python": 0
        },
        {
          "case": "lin-base",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 2.999e-16
          },
          "within": {
            "default": true
          },
          "python": 0
        },
        {
          "case": "lin-singletons",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 5.617e-16
          },
          "within": {
            "default": true
          },
          "python": 2.389e-15
        },
        {
          "case": "lin-singletons",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "largest",
          "n": 60,
          "r": {
            "default": 2.444e-16
          },
          "within": {
            "default": true
          },
          "python": 1.385e-15
        },
        {
          "case": "lin-singletons",
          "quantity": "variances of the effects",
          "class": "T-var",
          "basis": "relative",
          "n": 60,
          "r": {
            "default": 8.023e-16
          },
          "within": {
            "default": true
          },
          "python": 4.568e-16
        },
        {
          "case": "lin-singletons",
          "quantity": "covariance of the coefficients",
          "class": "T-var",
          "basis": "largest",
          "n": 6,
          "r": {
            "default": 4.904e-16
          },
          "within": {
            "default": true
          },
          "python": 1.533e-16
        },
        {
          "case": "lin-singletons",
          "quantity": "residual standard deviation",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 3.386e-16
          },
          "within": {
            "default": true
          },
          "python": 0
        },
        {
          "case": "lin-singletons",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 5.868e-16
          },
          "within": {
            "default": true
          },
          "python": 2.347e-16
        },
        {
          "case": "lin-shifted",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 6.388e-13
          },
          "within": {
            "default": true
          },
          "python": 6.374e-13
        },
        {
          "case": "lin-shifted",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "largest",
          "n": 40,
          "r": {
            "default": 5.636e-14
          },
          "within": {
            "default": true
          },
          "python": 5.537e-14
        },
        {
          "case": "lin-shifted",
          "quantity": "variances of the effects",
          "class": "T-var",
          "basis": "relative",
          "n": 40,
          "r": {
            "default": 4.397e-14
          },
          "within": {
            "default": true
          },
          "python": 3.798e-14
        },
        {
          "case": "lin-shifted",
          "quantity": "covariance of the coefficients",
          "class": "T-var",
          "basis": "largest",
          "n": 6,
          "r": {
            "default": 1.113e-13
          },
          "within": {
            "default": true
          },
          "python": 1.018e-13
        },
        {
          "case": "lin-shifted",
          "quantity": "residual standard deviation",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 5.855e-14
          },
          "within": {
            "default": true
          },
          "python": 5.464e-14
        },
        {
          "case": "lin-shifted",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 4.078e-14
          },
          "within": {
            "default": true
          },
          "python": 3.823e-14
        },
        {
          "case": "lin-text",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.675e-15
          },
          "within": {
            "default": true
          },
          "python": 2.513e-15
        },
        {
          "case": "lin-text",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 5.786e-16
          },
          "within": {
            "default": true
          },
          "python": 6.612e-16
        },
        {
          "case": "lin-text",
          "quantity": "variances of the effects",
          "class": "T-var",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 1.877e-15
          },
          "within": {
            "default": true
          },
          "python": 3.084e-15
        },
        {
          "case": "lin-text",
          "quantity": "covariance of the coefficients",
          "class": "T-var",
          "basis": "largest",
          "n": 6,
          "r": {
            "default": 1.033e-15
          },
          "within": {
            "default": true
          },
          "python": 1.476e-16
        },
        {
          "case": "lin-text",
          "quantity": "residual standard deviation",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 5.655e-16
          },
          "within": {
            "default": true
          },
          "python": 0
        },
        {
          "case": "lin-text",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 6.929e-16
          },
          "within": {
            "default": true
          },
          "python": 2.31e-16
        },
        {
          "case": "lin-many",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.537e-15
          },
          "within": {
            "default": true
          },
          "python": 1.258e-15
        },
        {
          "case": "lin-many",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "largest",
          "n": 2000,
          "r": {
            "default": 1.378e-15
          },
          "within": {
            "default": true
          },
          "python": 1.083e-15
        },
        {
          "case": "lin-many",
          "quantity": "variances of the effects",
          "class": "T-var",
          "basis": "relative",
          "n": 2000,
          "r": {
            "default": 3.836e-15
          },
          "within": {
            "default": true
          },
          "python": 5.004e-16
        },
        {
          "case": "lin-many",
          "quantity": "covariance of the coefficients",
          "class": "T-var",
          "basis": "largest",
          "n": 6,
          "r": {
            "default": 1.284e-15
          },
          "within": {
            "default": true
          },
          "python": 1.401e-15
        },
        {
          "case": "lin-many",
          "quantity": "residual standard deviation",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.667e-15
          },
          "within": {
            "default": true
          },
          "python": 0
        },
        {
          "case": "lin-many",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.004e-15
          },
          "within": {
            "default": true
          },
          "python": 3.766e-16
        },
        {
          "case": "lin-extreme",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.115e-15
          },
          "within": {
            "default": true
          },
          "python": 1.37e-15
        },
        {
          "case": "lin-extreme",
          "quantity": "provider effects",
          "class": "T-coef",
          "basis": "largest",
          "n": 40,
          "r": {
            "default": 1.192e-16
          },
          "within": {
            "default": true
          },
          "python": 1.192e-16
        },
        {
          "case": "lin-extreme",
          "quantity": "variances of the effects",
          "class": "T-var",
          "basis": "relative",
          "n": 40,
          "r": {
            "default": 1.493e-15
          },
          "within": {
            "default": true
          },
          "python": 6.4e-16
        },
        {
          "case": "lin-extreme",
          "quantity": "covariance of the coefficients",
          "class": "T-var",
          "basis": "largest",
          "n": 6,
          "r": {
            "default": 1.035e-15
          },
          "within": {
            "default": true
          },
          "python": 1.862e-15
        },
        {
          "case": "lin-extreme",
          "quantity": "residual standard deviation",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 4.353e-16
          },
          "within": {
            "default": true
          },
          "python": 0
        },
        {
          "case": "lin-extreme",
          "quantity": "log-likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 2.999e-16
          },
          "within": {
            "default": true
          },
          "python": 0
        }
      ]
    },
    {
      "id": "linear-fe-tests",
      "model": "linear-fe",
      "part": "tests",
      "against": "pprof_py",
      "checks": [
        {
          "case": "lin-base",
          "quantity": "test: p-values",
          "class": "T-test",
          "basis": "relative",
          "n": 40,
          "r": {
            "default": 8.617e-14
          },
          "within": {
            "default": true
          },
          "flags": {
            "default": [40, 40]
          }
        },
        {
          "case": "lin-singletons",
          "quantity": "test: p-values",
          "class": "T-test",
          "basis": "relative",
          "n": 60,
          "r": {
            "default": 1.734e-14
          },
          "within": {
            "default": true
          },
          "flags": {
            "default": [60, 60]
          }
        },
        {
          "case": "lin-shifted",
          "quantity": "test: p-values",
          "class": "T-test",
          "basis": "relative",
          "n": 40,
          "r": {
            "default": 4.891e-15
          },
          "within": {
            "default": true
          },
          "flags": {
            "default": [40, 40]
          }
        },
        {
          "case": "lin-text",
          "quantity": "test: p-values",
          "class": "T-test",
          "basis": "relative",
          "n": 30,
          "r": {
            "default": 3.218e-13
          },
          "within": {
            "default": true
          },
          "flags": {
            "default": [30, 30]
          }
        },
        {
          "case": "lin-many",
          "quantity": "test: p-values",
          "class": "T-test",
          "basis": "relative",
          "n": 2000,
          "r": {
            "default": 2.24e-10
          },
          "within": {
            "default": true
          },
          "flags": {
            "default": [2000, 2000]
          }
        },
        {
          "case": "lin-extreme",
          "quantity": "test: p-values",
          "class": "T-test",
          "basis": "relative",
          "n": 40,
          "r": {
            "default": 2.861e-12
          },
          "within": {
            "default": true
          },
          "flags": {
            "default": [39, 39]
          }
        }
      ]
    },
    {
      "id": "linear-fe-measures",
      "model": "linear-fe",
      "part": "measures",
      "against": "pprof_py",
      "checks": [
        {
          "case": "lin-base",
          "quantity": "indirect difference",
          "class": "T-meas",
          "basis": "largest",
          "n": 40,
          "r": {
            "default": 7.768e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lin-singletons",
          "quantity": "indirect difference",
          "class": "T-meas",
          "basis": "largest",
          "n": 60,
          "r": {
            "default": 1.435e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lin-shifted",
          "quantity": "indirect difference",
          "class": "T-meas",
          "basis": "largest",
          "n": 40,
          "r": {
            "default": 1.131e-12
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lin-text",
          "quantity": "indirect difference",
          "class": "T-meas",
          "basis": "largest",
          "n": 30,
          "r": {
            "default": 3.626e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lin-many",
          "quantity": "indirect difference",
          "class": "T-meas",
          "basis": "largest",
          "n": 2000,
          "r": {
            "default": 2.902e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lin-extreme",
          "quantity": "indirect difference",
          "class": "T-meas",
          "basis": "largest",
          "n": 40,
          "r": {
            "default": 1.346e-17
          },
          "within": {
            "default": true
          }
        }
      ]
    },
    {
      "id": "cox-fit",
      "model": "cox",
      "part": "fit",
      "against": "pprof_py",
      "checks": [
        {
          "case": "tiny-ties",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.053e-08
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "tiny-ties",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 0
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "tiny-ties",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 6.297e-09
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "tiny-ties",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 3.965e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-unstratified",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 4.691e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-unstratified",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.198e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-unstratified",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 9.361e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-unstratified",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 7.556e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 4.702e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 0
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 8.296e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.072e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified-weights-offset",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 3.602e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified-weights-offset",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.648e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified-weights-offset",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 2.648e-14
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified-weights-offset",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.509e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-stratified",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.262e-14
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-stratified",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 0
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-stratified",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 7.818e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-stratified",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 0
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-weights-offset",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 2.21e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-weights-offset",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 4.162e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-weights-offset",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 3.791e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-weights-offset",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 1.41e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-heavy-ties",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 1.627e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-heavy-ties",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 0
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-heavy-ties",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 2.989e-15
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-heavy-ties",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 8.847e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-unstratified",
          "variant": "breslow",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 2.399e-14
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-unstratified",
          "variant": "breslow",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 8.506e-16
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-unstratified",
          "variant": "efron",
          "quantity": "coefficients",
          "class": "T-coef",
          "basis": "relative",
          "n": 3,
          "r": {
            "default": 3.185e-13
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-unstratified",
          "variant": "efron",
          "quantity": "log partial likelihood",
          "class": "T-fn",
          "basis": "relative",
          "n": 1,
          "r": {
            "default": 5.792e-15
          },
          "within": {
            "default": true
          }
        }
      ]
    },
    {
      "id": "cox-measures",
      "model": "cox",
      "part": "measures",
      "against": "pprof_py",
      "checks": [
        {
          "case": "rc-unstratified",
          "variant": "breslow",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 10,
          "r": {
            "default": 2.457e-13
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-unstratified",
          "variant": "efron",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 10,
          "r": {
            "default": 5.569e-11
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified",
          "variant": "breslow",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 25,
          "r": {
            "default": 2.696e-11
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "rc-stratified",
          "variant": "efron",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 25,
          "r": {
            "default": 7.482e-11
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-stratified",
          "variant": "breslow",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 10,
          "r": {
            "default": 2.885e-12
          },
          "within": {
            "default": true
          }
        },
        {
          "case": "lt-stratified",
          "variant": "efron",
          "quantity": "indirect ratio",
          "class": "T-meas",
          "basis": "relative",
          "n": 10,
          "r": {
            "default": 9.956e-16
          },
          "within": {
            "default": true
          }
        }
      ]
    }
  ],
  "bound": [
    {
      "case": "lfe-degenerate",
      "providers": 22,
      "noEvents": 1,
      "allEvents": 1,
      "rows": 557,
      "median": -0.4231,
      "r": {
        "default": {
          "nearest": -7.321,
          "farthest": -7.321,
          "directRatio": 0.00166
        },
        "tol8": {
          "nearest": -10,
          "farthest": -10,
          "directRatio": 0.0001141
        },
        "exact": {
          "nearest": -10,
          "farthest": -10,
          "directRatio": 0.0001141
        }
      },
      "python": {
        "nearest": -10,
        "farthest": -10,
        "directRatio": 0.0001141
      }
    },
    {
      "case": "lfe-zero-events",
      "providers": 600,
      "noEvents": 22,
      "allEvents": 0,
      "rows": 30000,
      "median": -3.561,
      "r": {
        "default": {
          "nearest": -5.601,
          "farthest": -6.391,
          "directRatio": 0.003951
        },
        "tol8": {
          "nearest": -8.601,
          "farthest": -9.392,
          "directRatio": 0.0001967
        },
        "exact": {
          "nearest": -8.601,
          "farthest": -9.392,
          "directRatio": 0.0001967
        }
      },
      "python": {
        "nearest": -8.601,
        "farthest": -9.392,
        "directRatio": 0.0001967
      }
    }
  ]
};
