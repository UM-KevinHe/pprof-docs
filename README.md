# pprof-docs

The documentation site for the pprof ecosystem: [pprof for R](https://github.com/UM-KevinHe/pprof), [pprof_py](https://github.com/UM-KevinHe/pprof_py) and [pprof_spark](https://github.com/UM-KevinHe/pprof_spark). It is a static Next.js site written in MDX, with mathematics rendered at build time and API pages generated from the three source repositories. It deploys to GitHub Pages.

The visual design is the Arrowhead system from the documentation prototype: the stylesheets in `src/styles/` are the prototype's, unchanged, with `scaffold.css` on top.

## What is here

| Page | Path | Where its content comes from |
| --- | --- | --- |
| Home, with the funnel instrument | `/` | `src/app/page.tsx` |
| Model catalog, 20 models and 5 components | `/models/` | `content/capabilities.yaml` |
| Cox proportional hazards, in five depths | `/models/cox/` | `content/models/cox.mdx`, plus parity values generated from pprof_spark's fixtures |
| API reference: `fit_cox()`, `CoxPH`, `CoxPH` | `/packages/<lang>/api/<symbol>/` | generated from the Rd file, the Python docstrings and the Scala source |
| Validation | `/validation/` | generated from pprof_spark's project context and fixtures; its section on R pprof from `src/lib/rConformance.ts` |
| Lessons | `/learn/` | `content/lessons/index.yaml` |
| From a probability to a provider effect | `/learn/probability-to-provider-effect/` | `content/lessons/probability-to-provider-effect.mdx` |
| Standardized ratios and the funnel plot | `/learn/standardized-ratios-and-funnel/` | `content/lessons/standardized-ratios-and-funnel.mdx` |
| Search | `/search/` | a Pagefind index built with the site |
| Algorithms | `/algorithms/` | `content/algorithms/index.yaml` |
| Robust and clustered variances, in seven parts | `/algorithms/robust-variance/` | `content/algorithms/robust-variance.mdx` |
| Score tests at the reference, in seven parts | `/algorithms/score-tests/` | `content/algorithms/score-tests.mdx` |
| Newton–Raphson with step halving, in seven parts | `/algorithms/newton-halving/` | `content/algorithms/newton-halving.mdx`, with pprof_spark's tiny-ties fixture read at build time |
| Block ascent Newton, in seven parts | `/algorithms/ban/` | `content/algorithms/ban.mdx` |
| The risk-set sweep, in seven parts | `/algorithms/risk-set-sweep/` | `content/algorithms/risk-set-sweep.mdx` |
| Exact Poisson-binomial tails, in seven parts | `/algorithms/poisson-binomial/` | `content/algorithms/poisson-binomial.mdx`, with its accuracy table read from pprof_spark's specification |
| SerBIN, in seven parts | `/algorithms/serbin/` | `content/algorithms/serbin.mdx`, with source locations and parity ratios generated from the repositories |

## Working on it

There is no need for a local environment: open the repository in a GitHub Codespace, which installs everything and fetches the source repositories (`.devcontainer/`). Locally you need Node 20 or newer, Python 3.10 or newer and git.

```bash
npm ci              # install the pinned packages
npm run sync        # fetch pprof, pprof_py and pprof_spark at the commits in repos.json
npm run generate    # regenerate generated/ from them
npm run dev         # the site at http://localhost:3000
npm run build       # the static site in out/, with its search index
npm run preview     # serve out/ at http://localhost:3000
```

## How generated content works

`repos.json` pins each source repository to a commit. `npm run sync` fetches those commits into `.repos/` (with `SYNC_LATEST=1`, each branch head instead). `npm run generate` reads them and writes JSON under `generated/`:

- `generated/api/r/*.json` from the roxygen Rd files (`scripts/gen-api-r.mjs`)
- `generated/api/python/*.json` from numpy-style docstrings, read with Python's `ast` (`scripts/gen-api-python.py`)
- `generated/api/spark/*.json` from the Scala signatures and case classes (`scripts/gen-api-scala.mjs`); per-field descriptions live in `content/api-notes/spark/`
- `generated/parity/cox.json` from the hexadecimal doubles in pprof_spark's fixtures (`scripts/gen-parity.mjs`)
- `generated/validation/tolerances.json` from the tolerance table in pprof_spark's `docs/PROJECT_CONTEXT.md`
- `generated/algorithms/*.json`: where each algorithm lives in the three packages, found by the anchors in `scripts/algorithm-sources.json`, and its worst parity ratios from pprof_spark's `docs/parity/matrix.md` (`scripts/gen-algorithms.mjs`). A moved function fails generation, so links cannot go stale.

The validation page's section on R pprof is not generated at build time, since it needs R: `scripts/data/r-conformance.R` runs R pprof, installed from `.repos/pprof`, on pprof_spark's fixtures and writes `src/lib/rConformance.ts`, which is committed. Run it again when the pin of pprof or of pprof_spark moves; it prints how many checks are within tolerance.

`generated/` is committed, so the site builds without fetching anything. CI regenerates it on every build and prints what changed, so a change in a source repository shows up in the pull request that bumps its pin.

## Adding things

- **An API page:** add the symbol to `scripts/api-symbols.json`, run `npm run generate`, and set `ref: <lang>/api/<symbol>` on the model in `content/capabilities.yaml`.
- **A model page:** write `content/models/<id>.mdx` with the five `<Depth>` sections (idea, model, computation, code, evidence) and set `page: true` on the model in `content/capabilities.yaml`.
- **A status:** edit `content/capabilities.yaml`; the catalog, the model page and the API pages all read it.
- **An algorithm page:** write `content/algorithms/<slug>.mdx` in the seven parts (problem, derivation, algorithm, cost, source, failure modes, validation), set `page: true` on its entry in `content/algorithms/index.yaml`, and add its source anchors and parity rows to `scripts/algorithm-sources.json`.
- **A lesson:** write `content/lessons/<slug>.mdx` with numbered `<Section>` headings, and add it to `content/lessons/index.yaml`, whose section ids feed the rail.

The MDX components are `Depth` and `Section`, `Equation`, `Note`, `Figure`, `CodeTabs`, `Quiz`, `ParityDigits` and `PrecisionFromFixtures`, `BlockElimination`, `BacktrackLadder`, `PoissonBinomialExplorer`, `RiskSetSweep`, `NewtonHalving`, `BlockAscentPath`, `ProviderTestTrinity`, `ClusteredFlagRates`, `SourceLinks`, `SourceTable`, `ParityBudget`, and the instruments `RiskSets`, `LogisticLab`, `ProviderMultiples`, `ArrowheadCost`, `ObservedExpected` and `SizeSpread` (`src/mdx-components.tsx`). `CodeTabs` takes `langs="r,python,spark"` when a PySpark block belongs under the Spark tab. Write equations as `$...$` and `$$...$$`; they render to MathML.

## Deploying

1. Create the repository on GitHub and push this folder to `main`.
2. In Settings, Pages, set Source to GitHub Actions.
3. The workflow in `.github/workflows/deploy.yml` builds on every push and pull request, and deploys `main` to `https://<owner>.github.io/<repository>/`.

The existing pkgdown and Sphinx sites stay up during the migration; the footer links to them.

## Layout

```
content/            capabilities.yaml, model pages (MDX), notes merged into generated API pages
generated/          JSON written by the generators; committed
scripts/            sync and the generators
src/app/            routes: home, models, packages, validation, search, placeholders
src/components/     the design system's components, and the instruments ported from the prototype
src/styles/         the prototype's four stylesheets, unchanged, and scaffold.css on top
```

## Known gaps

- Only the Cox model has a page and only three API pages are generated; widen `scripts/api-symbols.json` package by package.
- The Python generator reads numpy-style docstrings; griffe would cover the rest of pprof_py's API.
- Statuses in `capabilities.yaml` are maintained by hand; a CI check against pprof_spark's parity matrix would catch drift.
- The site pins Next.js 15.5. Moving to Next.js 16 means naming the MDX plugins as strings in `next.config.mjs` for Turbopack, or building with webpack.
