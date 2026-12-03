# Write src/lib/tests200.ts, the data of the provider tests page's first figure, from R pprof 2.0.12:
#
#     Rscript scripts/data/tests200.R
#
# The 200 providers of sim_kecc(n_providers = 200, seed = 1), fitted by fit_logistic_fe() as in the page's code, and
# for each the limits of its effect that four tests give by inversion: the exact mid-p test (confint()), and the
# score, Wald and patient-clustered (robust) score tests (the lower and upper columns of test()). A provider is
# flagged against a reference exactly when the reference lies outside its limits, so the figure computes its flags
# from these limits alone; at the median and the mean effect they are test()'s flags.
suppressMessages(library(pprof))

d   <- sim_kecc(n_providers = 200, seed = 1)
pd  <- pp_data(d, y = "y", x = c("x1", "x2", "x3"), provider = "provider",
               patient = "patient", message = FALSE)
fit <- fit_logistic_fe(pd)

limits <- list(
  exact = confint(fit),
  score = test(fit, statistic = "score"),
  wald = test(fit, statistic = "wald"),
  clustered = test(fit, statistic = "score", variance = "robust")
)
stopifnot(all(vapply(limits, function(x) identical(as.character(x$provider), fit$sizes$provider), TRUE)))

num <- function(v) {
  s <- ifelse(is.infinite(v), ifelse(v > 0, "Infinity", "-Infinity"), sprintf("%.5f", v))
  s <- sub("^-0\\.00000$", "0", s)
  lines <- split(s, ceiling(seq_along(s) / 10))
  paste0("  ", vapply(lines, paste, "", collapse = ", "), ",", collapse = "\n")
}
int <- function(v) {
  lines <- split(as.character(v), ceiling(seq_along(v) / 20))
  paste0("  ", vapply(lines, paste, "", collapse = ", "), ",", collapse = "\n")
}
arr <- function(name, body, doc) paste0("/** ", doc, " */\nexport const ", name, " = [\n", body, "\n];\n")

out <- c(
  "/**",
  " * The 200 simulated providers of R pprof's sim_kecc(n_providers = 200, seed = 1), in provider order P001 to P200,",
  " * fitted by fit_logistic_fe() at R pprof 2.0.12: each provider's records, its effect, and the limits of its effect",
  " * that four tests give by inversion, to five decimals. Written by scripts/data/tests200.R; do not edit by hand.",
  " */",
  "",
  arr("ROWS", int(fit$sizes$rows), "Records per provider."),
  arr("EVENTS", int(as.numeric(rowsum(fit$data$y, factor(fit$data$provider, levels = fit$sizes$provider)))),
      "Readmissions per provider."),
  arr("ESTIMATE", num(fit$coefficients$gamma), "The fitted effect, on the log-odds scale."),
  "/** Lower and upper 95% limits: the exact mid-p test (confint()), the score test, the Wald test with the case-mix",
  " * variance, and the score test with the patient-clustered (robust) variance. */",
  "export const LIMITS = {",
  unlist(lapply(names(limits), function(k) c(
    paste0("  ", k, ": {"),
    paste0("    lower: [\n", gsub("(^|\n)  ", "\\1      ", num(limits[[k]]$lower)), "\n    ],"),
    paste0("    upper: [\n", gsub("(^|\n)  ", "\\1      ", num(limits[[k]]$upper)), "\n    ],"),
    "  },"))),
  "};"
)
writeLines(out, "src/lib/tests200.ts")
