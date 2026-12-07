# Run R pprof on pprof_spark's fixtures and write src/lib/rConformance.ts, the data of the validation page's
# section on R pprof:
#
#     npm run sync                              # .repos/pprof and .repos/pprof_spark at the commits in repos.json
#     R CMD INSTALL .repos/pprof                # the R package at that commit
#     Rscript scripts/data/r-conformance.R
#
# Run from the repository root. It needs R pprof and jsonlite, and nothing else: every reference value is read from
# the fixtures, where pprof_spark's pipeline stored it as a hexadecimal double.
#
# The fixtures hold, for each synthetic case, the records and the outputs of two references: an independent fit in
# base R (stats::glm with one indicator per provider, stats::lm, survival::coxph) and pprof_py. R pprof is run here
# through its public interface only (pp_data(), the fit_*() functions, test(), standardize(), gamma_variance()),
# as a user would call it, on exactly the fixtures' records and on the providers pprof_py fitted (cutoff = 0 after
# removing the providers pprof_py's size rule left out, since R's rule counts differently).
#
#   Logistic fixed effects, seven cases, at three settings: as shipped (tol = 1e-5), tol = 1e-8 (the tolerance
#   pprof_py and pprof_spark ship with), and tol = 1e-8 without the line search (backtrack = FALSE).
#     fit       against glm: coefficients, the effects of the providers with a finite estimate, log-likelihood
#     tests     against pprof_py: the exact and score tests against the median effect, two-sided; statistics and
#               flags (pprof_spark's rule for p-values, T-p, is to compare the statistics)
#     measures  against pprof_py: indirect and direct standardized ratios at the median effect
#     bound     the effects of providers with no events or only events, which have no finite estimate
#   Linear fixed effects, six cases: one closed-form fit.
#     fit       against lm: coefficients, effects, their complete variances, the coefficients' covariance, sigma,
#               log-likelihood
#     tests     against pprof_py: p-values and flags of the test with the complete variance; R's statistic is t
#               and pprof_py's the normal z with the same tail, so the p-values are compared, above 1e-10
#     measures  against pprof_py: indirect differences
#   Cox, eight cases under Breslow's and Efron's ties: R pprof fits with survival::coxph itself, so the fit is
#   compared with pprof_py's own implementation, at both packages' defaults.
#     fit       against pprof_py: coefficients, log partial likelihood
#     measures  against pprof_py: indirect ratios, on the three cases without case weights
#
# A difference is relative to the reference value, element by element, and the largest is kept; quantities that
# scatter around zero (linear effects, statistics) are taken relative to the largest reference value instead. Each
# quantity is held to pprof_spark's tolerance class for it (docs/PROJECT_CONTEXT.md; the validation page lists them).
suppressMessages({library(pprof); library(jsonlite)})

FIXTURES <- file.path(".repos", "pprof_spark", "fixtures")
if (!dir.exists(FIXTURES)) stop("Missing .repos/pprof_spark. Run `npm run sync` first.", call. = FALSE)
X <- c("x1", "x2", "x3")

# ---- reading the fixtures -------------------------------------------------------------------------------------
json <- function(...) fromJSON(file.path(...), simplifyVector = TRUE)
# R reads C99 hexadecimal doubles exactly; the fixtures write non-finite values as words
hex <- function(v) vapply(as.character(unlist(v)), function(s)
  switch(s, nan = NaN, inf = Inf, `-inf` = -Inf, as.numeric(s)), 0, USE.NAMES = FALSE)

# ---- differences and tolerance classes ------------------------------------------------------------------------
# pprof_spark's classes: each is |a - ref| <= atol + rtol * |ref| for the scale the comparison uses
CLASSES <- list(
  `T-fn`   = c(atol = 0,     rtol = 1e-12),
  `T-coef` = c(atol = 1e-10, rtol = 1e-8),
  `T-var`  = c(atol = 0,     rtol = 1e-7),
  `T-meas` = c(atol = 0,     rtol = 1e-8),
  `T-test` = c(atol = 0,     rtol = 1e-8))
# One compared quantity: the largest difference, how many values it is over, and whether all are within the class.
# basis "relative": each value against its own reference value; "largest": against the largest reference value.
compare <- function(a, ref, class, basis = "relative") {
  keep <- is.finite(a) & is.finite(ref) & (basis == "largest" | ref != 0)
  a <- a[keep]; ref <- ref[keep]
  if (!length(a)) return(NULL)
  scale <- if (basis == "largest") rep(max(abs(ref)), length(ref)) else abs(ref)
  tol <- CLASSES[[class]]
  list(diff = max(abs(a - ref) / scale), n = length(a), within = all(abs(a - ref) <= tol[["atol"]] + tol[["rtol"]] * scale))
}
row <- function(case, quantity, class, basis, n, variant = NULL) {
  list(case = case, variant = variant, quantity = quantity, class = class, basis = basis, n = n,
       r = list(), within = list())
}
# add one setting's comparison to a row
add <- function(rw, setting, cmp) {
  rw$r[[setting]] <- if (is.null(cmp)) NA else cmp$diff
  rw$within[[setting]] <- if (is.null(cmp)) NA else cmp$within
  rw
}
same_flags <- function(mine, theirs) {
  tested <- is.finite(theirs) & is.finite(mine)
  c(sum(mine[tested] == theirs[tested]), sum(tested))
}

# ---- logistic fixed effects -----------------------------------------------------------------------------------
SETTINGS <- list(
  default = list(label = "as shipped", call = "fit_logistic_fe(pd)", args = list()),
  tol8 = list(label = "tol = 1e-8", call = "fit_logistic_fe(pd, tol = 1e-8)", args = list(tol = 1e-8)),
  exact = list(label = "tol = 1e-8, no line search", call = "fit_logistic_fe(pd, tol = 1e-8, backtrack = FALSE)",
               args = list(tol = 1e-8, backtrack = FALSE)))
LOGISTIC <- c("lfe-base", "lfe-shifted", "lfe-binomial", "lfe-many", "lfe-clustered", "lfe-degenerate", "lfe-zero-events")

lfe_fit <- list(); lfe_tests <- list(); lfe_measures <- list(); bound <- list()
for (id in LOGISTIC) {
  dir <- file.path(FIXTURES, "logistic", id)
  meta <- json(dir, "case.json"); R <- json(dir, "r_logistic.json"); P <- json(dir, "pprof_py.json")
  d <- read.csv(file.path(dir, "input.csv"))
  d <- d[!(d$provider %in% unlist(P$default$excluded)), ]                    # pprof_py's size rule
  pd <- pp_data(d, y = "y", x = X, provider = "provider", n = if (isTRUE(meta$binomial)) "n",
                cutoff = 0, message = FALSE)
  providers <- as.character(P$default$providers)                              # pprof_py's order
  no_events <- as.character(meta$zero_events); all_events <- as.character(meta$all_events)
  degenerate <- c(no_events, all_events)
  # glm leaves out the providers without a finite effect (its glm_nondegenerate fit); its effects follow the
  # factor levels of the others, sorted as numbers
  glm <- R[["glm"]]                                                           # [[ ]]: $ would match glm_nondegenerate
  ref <- if (is.null(glm)) R[["glm_nondegenerate"]] else glm
  finite <- as.character(sort(as.integer(setdiff(providers, degenerate))))
  py <- function(key) hex(P$default[[key]])
  py_gamma <- setNames(py("gamma"), providers)

  rows <- list(
    beta = row(id, "coefficients", "T-coef", "relative", length(X)),
    gamma = row(id, "provider effects", "T-coef", "relative", length(finite)),
    loglik = if (!is.null(glm)) row(id, "log-likelihood", "T-fn", "relative", 1))
  tests <- list(); measures <- list()
  bernoulli <- !isTRUE(meta$binomial)                                         # the fixtures' tests need Bernoulli rows
  if (bernoulli) {
    for (st in c("exact", "score")) tests[[st]] <- row(id, paste(st, "test"), "T-test", "largest", length(providers))
    measures$indirect <- row(id, "indirect ratio", "T-meas", "relative", length(providers))
    measures$direct <- row(id, "direct ratio", "T-meas", "relative", length(providers))
  }
  at_bound <- list()
  for (s in names(SETTINGS)) {
    fit <- do.call(fit_logistic_fe, c(list(pd), SETTINGS[[s]]$args))
    gamma <- fit$coefficients$gamma
    rows$beta <- add(rows$beta, s, compare(fit$coefficients$beta[X], hex(ref$beta), "T-coef"))
    rows$gamma <- add(rows$gamma, s, compare(gamma[finite], hex(ref$gamma), "T-coef"))
    if (!is.null(glm)) rows$loglik <- add(rows$loglik, s, compare(fit$loglik, hex(glm$loglik), "T-fn"))
    rows$beta$iterations[[s]] <- fit$control$iterations
    if (bernoulli) {
      for (st in c("exact", "score")) {
        mine <- test(fit, statistic = st); mine <- mine[match(providers, mine$provider), ]
        theirs <- P$provider_tests[[paste0(st, "_two_sided_median")]]
        # T-p: a p-value is judged by its statistic
        tests[[st]] <- add(tests[[st]], s, compare(mine$statistic, hex(theirs$z), "T-test", "largest"))
        tests[[st]]$flags[[s]] <- same_flags(mine$flag, hex(theirs$flag))
      }
      theirs <- P$standardization$measures$median
      for (type in c("indirect", "direct")) {
        mine <- standardize(fit, type = type); mine <- mine[match(providers, mine$provider), ]
        measures[[type]] <- add(measures[[type]], s,
                                compare(mine$ratio, hex(theirs[[type]][[paste0(type, "_ratio")]]), "T-meas"))
        if (type == "direct" && length(degenerate)) {
          at_bound[[s]]$direct <- setNames(mine$ratio, providers)[degenerate]
        }
      }
    }
    if (length(degenerate)) at_bound[[s]]$gamma <- gamma[degenerate]
  }
  # pprof_py against the same glm fit, from the fixtures
  rows$beta$python <- compare(py("beta"), hex(ref$beta), "T-coef")$diff
  rows$gamma$python <- compare(py_gamma[finite], hex(ref$gamma), "T-coef")$diff
  if (!is.null(glm)) rows$loglik$python <- compare(py("loglik"), hex(glm$loglik), "T-fn")$diff
  lfe_fit <- c(lfe_fit, unname(Filter(Negate(is.null), rows)))
  lfe_tests <- c(lfe_tests, unname(tests)); lfe_measures <- c(lfe_measures, unname(measures))

  if (length(degenerate)) {
    median_effect <- median(py_gamma)
    py_direct <- setNames(hex(P$standardization$measures$median$direct$direct_ratio), providers)
    bound[[length(bound) + 1]] <- list(
      case = id, providers = length(providers), noEvents = length(no_events), allEvents = length(all_events),
      rows = nrow(d), median = median_effect,
      # where the effects of the providers with no events end, as a distance below the median effect
      r = lapply(at_bound, function(b) {
        g <- b$gamma[no_events]
        list(nearest = max(g) - median_effect, farthest = min(g) - median_effect,
             directRatio = if (is.null(b$direct)) NULL else max(b$direct[no_events]))
      }),
      python = list(nearest = max(py_gamma[no_events]) - median_effect, farthest = min(py_gamma[no_events]) - median_effect,
                    directRatio = max(py_direct[no_events])))
  }
}

# ---- linear fixed effects -------------------------------------------------------------------------------------
LINEAR <- c("lin-base", "lin-singletons", "lin-shifted", "lin-text", "lin-many", "lin-extreme")
packed <- function(m) unlist(lapply(seq_len(nrow(m)), function(i) m[i, i:ncol(m)]))   # the upper triangle, by rows
lin_fit <- list(); lin_tests <- list(); lin_measures <- list()
for (id in LINEAR) {
  dir <- file.path(FIXTURES, "linear", id)
  R <- json(dir, "r_linear.json"); P <- json(dir, "pprof_py.json")$complete; I <- json(dir, "inference_pprof_py.json")
  d <- read.csv(file.path(dir, "input.csv"))
  fit <- fit_linear_fe(pp_data(d, y = "y", x = X, provider = "provider", cutoff = 0, message = FALSE))
  providers <- as.character(P$providers)                                      # lm's order in the fixtures
  one <- function(quantity, class, mine, ref, theirs, basis = "relative") {
    rw <- add(row(id, quantity, class, basis, length(ref)), "default", compare(mine, hex(ref), class, basis))
    rw$python <- compare(hex(theirs), hex(ref), class, basis)$diff
    rw
  }
  lin_fit <- c(lin_fit, list(
    one("coefficients", "T-coef", fit$coefficients$beta[X], R$beta, P$beta),
    one("provider effects", "T-coef", fit$coefficients$gamma[providers], R$gamma, P$gamma, "largest"),
    one("variances of the effects", "T-var", gamma_variance(fit, "full")[providers], R$var_gamma, P$var_gamma),
    one("covariance of the coefficients", "T-var", packed(fit$vcov_beta[X, X]), R$var_beta, P$var_beta, "largest"),
    one("residual standard deviation", "T-coef", fit$sigma, R$sigma, P$sigma),
    one("log-likelihood", "T-fn", fit$loglik, R$loglik, P$loglik)))

  tested <- as.character(I$providers); theirs <- I$tests$two_sided
  mine <- test(fit, wald_variance = "full"); mine <- mine[match(tested, mine$provider), ]
  pv <- hex(theirs$p_value); pv[pv < 1e-10] <- NA
  rw <- add(row(id, "test: p-values", "T-test", "relative", length(tested)), "default", compare(mine$p, pv, "T-test"))
  rw$flags$default <- same_flags(mine$flag, hex(theirs$flag))
  lin_tests <- c(lin_tests, list(rw))
  mine <- standardize(fit, type = "indirect"); mine <- mine[match(tested, mine$provider), ]
  lin_measures <- c(lin_measures, list(add(row(id, "indirect difference", "T-meas", "largest", length(tested)), "default",
    compare(mine$difference, hex(I$measures$median$indirect$indirect_difference), "T-meas", "largest"))))
}

# ---- Cox ------------------------------------------------------------------------------------------------------
COX <- c("tiny-ties", "rc-unstratified", "rc-stratified", "rc-stratified-weights-offset", "lt-stratified",
         "lt-weights-offset", "lt-heavy-ties", "lt-unstratified")
cox_fit <- list(); cox_measures <- list()
for (id in COX) {
  dir <- file.path(FIXTURES, "cox", id)
  meta <- json(dir, "case.json"); P <- json(dir, "pprof_py.json")
  d <- read.csv(file.path(dir, "input.csv"))
  stratified <- isTRUE(meta$stratified)
  # the fixtures' providers: the stratum of a stratified fit, otherwise the record number modulo 10
  d$provider <- if (stratified) d$stratum else d$id %% 10
  pd <- pp_data(d, x = meta$features, provider = "provider", time = "time", event = "event",
                start = if ("entry" %in% names(d)) "entry", weights = if (isTRUE(meta$weighted)) "weight",
                offset = if (isTRUE(meta$offset)) "offset", cutoff = 0, message = FALSE)
  for (ties in c("breslow", "efron")) {
    fit <- fit_cox(pd, strata = if (stratified) "provider" else "none", ties = ties)
    theirs <- P[[ties]]$default
    cox_fit <- c(cox_fit, list(
      add(row(id, "coefficients", "T-coef", "relative", length(meta$features), ties), "default",
          compare(fit$coefficients$beta, hex(theirs$coef), "T-coef")),
      add(row(id, "log partial likelihood", "T-fn", "relative", 1, ties), "default",
          compare(fit$stage1$loglik[2], hex(theirs$loglik), "T-fn"))))
    if (!isTRUE(meta$weighted) && id != "tiny-ties") {                          # pprof_py's measures take no weights
      m <- P[[ties]]$measures; mp <- as.character(unlist(m$provider))
      mine <- standardize(fit, type = "indirect"); mine <- mine[match(mp, mine$provider), ]
      cox_measures <- c(cox_measures, list(add(row(id, "indirect ratio", "T-meas", "relative", length(mp), ties), "default",
        compare(mine$ratio, hex(m$indirect_ratio), "T-meas"))))
    }
  }
}

# ---- write ----------------------------------------------------------------------------------------------------
head_of <- function(repo) tryCatch(system2("git", c("-C", file.path(".repos", repo), "rev-parse", "HEAD"),
                                           stdout = TRUE, stderr = FALSE), error = function(e) NA_character_)
os <- utils::sessionInfo()$running
out <- list(
  provenance = list(
    pprof = as.character(packageVersion("pprof")), pprofCommit = head_of("pprof"), fixturesCommit = head_of("pprof_spark"),
    r = paste(R.version$major, R.version$minor, sep = "."), platform = R.version$platform,
    os = if (is.null(os)) NA_character_ else os,
    survival = as.character(packageVersion("survival")), poibin = as.character(packageVersion("poibin")),
    references = list(base = "R 4.3.3: stats::glm, stats::lm", python = "pprof_py 0.7.0")),
  settings = lapply(names(SETTINGS), function(s) list(id = s, label = SETTINGS[[s]]$label, call = SETTINGS[[s]]$call)),
  sections = list(
    list(id = "logistic-fe-fit", model = "logistic-fe", part = "fit", against = "glm", checks = lfe_fit),
    list(id = "logistic-fe-tests", model = "logistic-fe", part = "tests", against = "pprof_py", checks = lfe_tests),
    list(id = "logistic-fe-measures", model = "logistic-fe", part = "measures", against = "pprof_py", checks = lfe_measures),
    list(id = "linear-fe-fit", model = "linear-fe", part = "fit", against = "lm", checks = lin_fit),
    list(id = "linear-fe-tests", model = "linear-fe", part = "tests", against = "pprof_py", checks = lin_tests),
    list(id = "linear-fe-measures", model = "linear-fe", part = "measures", against = "pprof_py", checks = lin_measures),
    list(id = "cox-fit", model = "cox", part = "fit", against = "pprof_py", checks = cox_fit),
    list(id = "cox-measures", model = "cox", part = "measures", against = "pprof_py", checks = cox_measures)),
  bound = bound)

header <- c(
  "/**",
  " * R pprof run on pprof_spark's fixtures through its public interface, against the references the fixtures store:",
  " * for each case and quantity, the largest difference, whether every value is within pprof_spark's tolerance class,",
  " * and pprof_py's difference from the same reference where the fixtures have it. Written by",
  " * scripts/data/r-conformance.R, which documents every comparison; do not edit by hand.",
  " */",
  "export type Setting = { id: string; label: string; call: string };",
  "export type Check = {",
  "  case: string; variant?: string; quantity: string; class: string; basis: 'relative' | 'largest'; n: number;",
  "  /** By setting id: the largest difference, and whether every value is within the class. */",
  "  r: Record<string, number | null>; within: Record<string, boolean | null>;",
  "  /** pprof_py's difference from the same reference. */",
  "  python?: number; iterations?: Record<string, number>;",
  "  /** By setting id: providers with the same flag, and providers both packages tested. */",
  "  flags?: Record<string, [number, number]>;",
  "};",
  "export type Section = { id: string; model: string; part: 'fit' | 'tests' | 'measures'; against: string; checks: Check[] };",
  "type AtBound = { nearest: number; farthest: number; directRatio?: number };",
  "export type Bound = {",
  "  case: string; providers: number; noEvents: number; allEvents: number; rows: number; median: number;",
  "  r: Record<string, AtBound>; python: AtBound;",
  "};",
  "export type RConformance = {",
  "  provenance: {",
  "    pprof: string; pprofCommit: string; fixturesCommit: string; r: string; platform: string; os: string;",
  "    survival: string; poibin: string; references: { base: string; python: string };",
  "  };",
  "  settings: Setting[]; sections: Section[]; bound: Bound[];",
  "};",
  "")
# absent values are left out of the file, so the optional fields are simply missing
prune <- function(x) if (is.list(x)) lapply(Filter(Negate(is.null), x), prune) else x
body <- toJSON(prune(out), auto_unbox = TRUE, digits = I(4), na = "null", pretty = 2)
writeLines(c(header, paste0("export const R_CONFORMANCE: RConformance = ", body, ";")), "src/lib/rConformance.ts")

# ---- report ---------------------------------------------------------------------------------------------------
cat(sprintf("R pprof %s on %s\n", out$provenance$pprof, out$provenance$platform))
for (sec in out$sections) {
  for (s in names(sec$checks[[1]]$r)) {
    ok <- vapply(sec$checks, function(k) isTRUE(k$within[[s]]), TRUE)
    worst <- max(vapply(sec$checks, function(k) if (is.na(k$r[[s]])) 0 else k$r[[s]], 0))
    cat(sprintf("  %-22s %-8s %3d of %3d within tolerance, largest difference %.1e\n", sec$id, s, sum(ok), length(ok), worst))
  }
}
cat("wrote src/lib/rConformance.ts\n")
