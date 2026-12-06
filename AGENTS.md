# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Commands

```bash
# Run all tests (linting runs automatically as posttest)
npm test

# Run linting only
npm run lint

# Run a specific test file
npx mocha test/phylorefs.js

# Run tests matching a description pattern
npx mocha test/phylorefs.js --grep "PhylorefWrapper"

# Generate API documentation
npm run docs
```

## Architecture

**phyx.js** is a JavaScript library for reading, manipulating, and converting [Phyloreference Exchange (Phyx)](https://doi.org/10.7717/peerj.12618) files — a JSON-LD format for digitized clade definitions (phyloreferences) with annotated phylogenies. This repository also includes the JSON Schema and JSON-LD files for Phyx, providing a definitive source of the format.

### Core concepts

- **Phyloreferences**: Clade definitions specifying which organisms belong to a clade, using internal/external specifiers
- **Specifiers**: Taxonomic units (taxa or specimens) or apomorphies used to define a clade (internal = inside clade, external = outside)
- **Taxonomic Units**: Represent organisms, either as taxon concepts or specimens
- **Phylogenies**: Newick-format trees providing resolution context for phyloreferences

### Module structure (`src/`)

All classes are exported from `src/index.js`. Each wraps a corresponding JSON object from a PHYX file:

| Wrapper                | Purpose                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------- |
| `PhyxWrapper`          | Top-level Phyx document; converts to JSON-LD, N-Quads, or normalized form                           |
| `PhylorefWrapper`      | Individual phyloreference; manages specifiers, status, OWL restrictions                             |
| `PhylogenyWrapper`     | Phylogeny tree; parses Newick strings, extracts taxonomic units from node labels                    |
| `TaxonomicUnitWrapper` | Base for specimens and taxon concepts; extracts units from arbitrary strings                        |
| `TaxonConceptWrapper`  | Taxon concept with nomenclatural code, taxonomic name and name components, and an optional citation |
| `TaxonNameWrapper`     | Parses scientific names (uninomial/binomial/trinomial) by nomenclatural code                        |
| `SpecimenWrapper`      | Specimen with occurrenceID, collection, and catalog number                                          |
| `CitationWrapper`      | Bibliographic citation with authors and publication details                                         |
| `TaxonomicUnitMatcher` | (`src/matchers/`) Provides an algorithm for matching two taxonomic units.                           |
| `PhyxCacheManager`     | (`src/utils/`) Caches computed values across the library                                            |

**Key utility:** `src/utils/owlterms.js` — canonical IRIs for OWL/RDF/CDAO/TDWG ontology terms used throughout.

### Data flow

```
PHYX JSON file
  └─▶ PhyxWrapper.asJSONLD() / toRDF() / PhyxWrapper.normalize(phyxDocument)
        ├─▶ PhylorefWrapper  (per phyloreference)
        │     └─▶ TaxonomicUnitWrapper → TaxonConceptWrapper | SpecimenWrapper
        └─▶ PhylogenyWrapper (per phylogeny)
              └─▶ Newick parser → node TaxonomicUnitWrappers
```

### CLI tools (`bin/`)

- `bin/phyx2owl.mjs` — converts PHYX files to OWL ontologies (N-Quads)
- `bin/resolve.mjs` — resolves phyloreferences against Open Tree of Life

### Testing

- Test files in `test/` mirror source modules (`phylorefs.js`, `phylogenies.js`, etc.)
- `test/examples/correct/` contains fixture PHYX files with expected outputs used by `test/examples.js`
- `test/context.js` validates every JSON-LD context and JSON Schema in `context/`, published versions included. The
  v0.1.0 and v0.2.0 contexts can't be processed by the `jsonld` library, and since published versions never change,
  the test asserts they _keep_ failing rather than skipping them.
- `test/jphyloref.js` downloads the JPhyloRef JAR and runs it with `java`; without a working
  Java, every JPhyloRef test fails rather than being skipped. `.java-version` sets the version
  for both jenv and CI (`actions/setup-java` reads it), so change it there.
- Some tests need network access. `test/examples/incorrect/otl-resolution-errors.json` and
  `test/examples/correct/normalization/brochu_2003_normalization.json` use a remote `@context`
  URL rather than a relative path, so anything converting them fetches it.
- **That remote `@context` is our own published docs site**, so the test suite depends on the
  docs deploy: while <https://www.phyloref.org/phyx.js/> was 404ing, `npm test` failed on every
  Node version. If that test fails, `curl` the URL in the error before looking anywhere else —
  see [docs/Documentation.md](docs/Documentation.md#publishing). A daily canary
  (`.github/workflows/site-canary.yml`) checks the same URLs, so
  `gh run list --workflow=site-canary.yml` answers "is the site down?" before you debug anything
  else.
- **The reverse does not hold: a green `npm test` is no evidence the docs site is up.** If the
  Pages source gets switched back to a branch, Jekyll serves `context/` straight out of the
  repository, so every `@context` still resolves and the suite passes while the documentation
  itself is gone. That is not hypothetical — it is what happened on 2026-09-16. The canary is the
  only signal for this; the test suite is not.
- **If that `curl` returns 200 but the test fails on Node 26**, `jsonld`'s undici has fallen
  behind Node's bundled one again. That breaks _every_ `fetch` with `invalid onError method`, so
  it surfaces as a `jsonld.InvalidUrl` on the remote `@context` and looks exactly like the site
  being down. `@digitalbazaar/http-client` 4.4.0 (undici ^6.28) fixed it, and older versions
  fail — see [issue #180](https://github.com/phyloref/phyx.js/issues/180).

### Working in this repository

- **Check a failing test against an unmodified checkout before assuming you caused it.**
  `git stash -u`, re-run, `git stash pop`. If the dependency sets differ, `npm ci` on each side
  too, or both runs use the same `node_modules`.
- **Don't `git add -A`.** A generated directory ignored on one branch may not be ignored on
  another — `tutorials/build/`, `site/` and the editor files now in `.gitignore` have all been
  swept into a commit this way. Stage explicit paths.
- **Run `npm ci` after switching branches** if their dependency sets differ; a stale
  `node_modules` shows up as confusing lint and build failures rather than as an obvious
  version mismatch.

### Tooling

- **Linter/formatter**: [Biomejs](https://biomejs.dev/) (`biome.json`) — enforces single quotes and other style rules, with overrides that disable formatting/linting for test files. Biome formats Markdown too (from 2.6), so `npm test` fails on an unformatted `.md` file; `npx biome check --write` fixes it. Markdown that nbconvert generates from a notebook (`tutorials/*.md` other than the README) is excluded, since the next `make` would undo any formatting. **`.mjs` is not in `includes` at all**, so every `.mjs` file is silently unlinted and unformatted — including `bin/phyx2owl.mjs`, which we ship as a binary. `npx biome check <file>` reports a path it skipped under "These paths were provided but ignored", which is the way to tell an unlinted file from a clean one.
- **`overrides` in `package.json`** forces mocha onto glob ^14.0.6 and minimatch ^11.0.8, the first
  versions without the advisories Dependabot reports against them. mocha 12.0.3 still asks for glob 13
  and minimatch 10, but its tests pass on the newer ones. Once a mocha release depends on the patched
  versions itself, delete the override and check that `npm audit` stays clean.
- **CI**: GitHub Actions, Node 22/24/26 with Java from `.java-version`, runs `npm test` (includes lint)

## Docs

Generated with JSDoc 4 and clean-jsdoc-theme v5 into `site/`, and published to
<https://www.phyloref.org/phyx.js/> by `.github/workflows/docs.yml`, which uploads `site/` as the
Pages artifact. `npm run docs` builds it. The Pages source is GitHub Actions, not a branch —
pushing to `gh-pages` deploys nothing, and that branch has been deleted.

**Never commit `site/`** — it is generated output, and the build empties it.

Read [docs/Documentation.md](docs/Documentation.md) before changing anything about the
docs build: how the three build steps fit together, how to add a page, what has to stay true for
the published context IRIs to keep resolving, and the ways a page can come out wrong while the
build still reports success.
