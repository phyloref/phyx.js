# Changelog

All notable changes to this library will be documented in this file.

The format is based on [Keep a Changelog] and this project adheres to [Semantic Versioning], except that
1.3.0 removed public methods without a major version bump (see its entry below).

## [Unreleased]

- PR #203: Upgraded all packages, including Biome 2.6, which now formats Markdown too, and overrode mocha's glob and minimatch to patched versions, clearing every open Dependabot alert. phyx.js now requires lodash 4.18.1 or later, since 4.17.23 is affected by GHSA-r5fr-rjxr-66jc and GHSA-f23m-r3pf-42rh. `RELEASE.md` now upgrades all packages at the start of every release, raising the ranges in `dependencies` only when an advisory or a needed feature calls for it.

## [1.3.0] - 2026-12-06

This release removes public `PhylorefWrapper` methods (PR #198) without a major version bump: no known consumer of phyx.js used them, and v2.0.0 is reserved for a major revision of the library.

- PR #199: Added `PhylorefWrapper.deprecated`, a getter and setter backed by `owl:deprecated`, so a phyloreference its curators no longer stand behind can be marked as such and the annotation survives conversion to OWL. The JSON Schema now allows `owl:deprecated` on phylorefs.
- PR #198: Removed `PhylorefWrapper.getCurrentStatus()`, `getStatusChanges()`, `setStatus()` and `getStatusCURIEsInEnglish()`, which tracked a phyloreference's publication status (draft, under review, published, and so on) as `pso:holdsStatusInTime` entries. That was more machinery than the problem needed: curators can keep that information in curator notes or by filing Phyx files in directories per status, and Klados has already dropped its status editor. The `pso`, `tvc` and `timeinterval` prefixes stay in every JSON-LD context so that older Phyx files still expand, and the `moment` dependency is gone.
- PR #196: Fixed `PhylorefWrapper.setSpecifierType()` throwing when making a specifier external on a phyloref without specifier lists, and `getExpectedNodeLabels()` matching a single `expectedPhyloreferenceNamed` as a substring; `setSpecifierType()` also no longer adds an empty specifier list to the phyloref. A single-node phylogeny now exports its node's label, and `PhylogenyWrapper.getTaxonomicUnitsForNodeLabel()` (and so `getNodesAsJSONLD()`) applies the phylogeny's default nomenclatural code to taxonomic units listed in `additionalNodeProperties`.
- PR #195: Documented every method of `PhylogenyWrapper`, `PhylorefWrapper`, `PhyxWrapper` and `TaxonNameWrapper` that jsdoc had been skipping because its description was a `//` or `/* */` comment, so they now appear at <https://www.phyloref.org/phyx.js/>. The test suite fails if a class member has no `/**` comment above it.
- PR #194: Updated all dependencies, including mocha 12 and Biome 2.5, which fixes `phyx2owl` failing on Node 26 (#180). JPhyloRef tests now run on Java 21, and CI tests on Node.js 22.x, 24.x and 26.x.
- PR #192: Added tests that every JSON-LD context and JSON Schema in `context/`, including the published versions, is valid. The v0.1.0 and v0.2.0 contexts cannot be processed by the `jsonld` library, so phyx.js cannot convert Phyx files that use them.
- PR #184: Fixed the documentation site, which had been unavailable since #166, and added a daily check that it is live. `phyx2owl` now reports conversions that fail, and exits with status 1, instead of counting them as converted.
- PR #179: Stopped committing generated documentation. The JSON-LD contexts and JSON Schemas moved from `docs/context/` to `context/` at the repository root, changing their path within the published NPM package; they continue to be served from <https://www.phyloref.org/phyx.js/context/>.
- PR #178: Published version 1.2.0 of the Phyx JSON-LD context and JSON Schema, whose schema allows `owl:deprecated` on phyloreferences (#199) and now rejects unknown keys in a citation's `link` entries, which earlier schemas meant to forbid but accepted. `PHYX_CONTEXT_JSON` now points at v1.2.0; its JSON-LD context is identical to v1.1.0's, so Phyx files expand as before.
- PR #171: Updated `PHYX_CONTEXT_JSON` to point at the Phyx JSON-LD context v1.1.0.
- PR #167: Added `AGENTS.md` and `RELEASE.md` documenting the repository layout and release process.
- PR #166: Replaced esdoc, which has had no release since 2018, with jsdoc and clean-jsdoc-theme. The documentation at <https://www.phyloref.org/phyx.js/> is now served from clean URLs, so links into the old pages need updating, and `PhylogenyWrapper` is published for the first time — esdoc and jsdoc alike had been skipping it as undocumented.
- PR #165: Updated the homepage link to phyx.js's generated documentation.
- PR #161: Upgraded all packages. This required converting `bin/phyx2owl.js` and `bin/resolve.js`
  to ESM (as `bin/phyx2owl.mjs` and `bin/resolve.mjs`) for yargs v18 compatibility, and adding
  `ajv-formats` for Ajv v8 compatibility. The `phyx2owl` and `resolve` command names are unchanged.
- PR #160: Upgraded jsonld to v9.
- PR #158: Updated the link and text for the curation tool.
- PR #156: Replaced ESLint with [Biome] as the linter and formatter.
- PR #155: Upgraded packages and updated the tested Node.js versions to 22.x, 24.x and 25.x.
- PR #168, #169: Upgraded lodash to 4.18.1 and follow-redirects to 1.16.0.

## [1.2.1] - 2025-07-28

- PR #152: Upraded packages using `npm upgrade`.

## [1.2.0] - 2025-03-10

- PR #138: Added normalization methods so that Phyx objects can be normalized.
- PR #139: upgraded NPM packages and minor test fixes
- PR #143: Replaced dwc:basisOfRecord to basisOfRecord
- PR #144: Add links to our npmjs URL
- PR #148: Correct empty occurenceID so that it is blank, not `urn:catalog:::`

## [1.1.1] - 2023-08-01

- PR #133: Add guards to some usages of `phyloref.internalSpecifiers/phyloref.externalSpecifiers`.
- PR #136: Improved GitHub test action, including changing Node versions.
- PR #127: Upgraded Newick.js to ^1.2.1. This means that we no longer
  support Node.js v10.x, which end-of-lifed on April 30, 2021.

## [1.1.0] - 2023-05-11

- PR #129: Added curator notes to phylorefs and phylogenies.
- PR #128: Added citation to README and a CITATION.CFF file.
- PR #125: Added curator information as contributors to Phyx file.

## [1.0.1] - 2021-10-15

- Created a tutorial for using phyx.js, including:
  - PR #99: Add tutorial.
  - PR #103: Improve integration of the tutorial.
  - PR #109: Add resolve.js instructions to Introduction tutorial.
- Improvements to README files, including:
  - PR #108: Added links to published JSON-LD contexts and JSON schemas.
  - PR #110: Added note that Binder cannot be used.
  - PR #111: Changes link to tutorials to directory.
- PR #106: Fixed typo in resolve.js.
- Updated timeout to 60s as 20s was timing out on GitHub Actions.
- Updated NPM packages and resorted packages in package.json.

## [1.0.0] - 2021-03-16

- Many changes across the entire library.
- Two new scripts: `bin/phyx2owl.js` for converting a Phyx file into OWL/JSON-LD
  and `bin/resolve.js` to resolve a Phyx file on the Open Tree of Life.
- Incorporation of JPhyloRef into testing.
- Fixed a bug in which phyloref and phylogeny `@id` values were being overwritten when generating JSON-LD.
- Added scripts to generate every possible topology from n=2 to n=6 with expected resolution and to test them with JPhyloRef.

## [0.2.1] - 2019-08-15

- Updated all NPM packages to their latest version.
- Fixed a bug in which node's types were not being correctly set to obo:CDAO\_0000140.

## [0.2.0] - 2019-07-18

### Changed

- The single index.js has been split into multiple files, one per class, with documentation using ESdocs (#21).
- Added support for generating "model 2.0" ontologies, which can be reasoned over in an OWL 2 EL reasoner such as Elk (#4). As part of this change, specifiers have been changed so that they are taxonomic units, rather than containing taxonomic units and a new Phyx context file has been created (#19).
- Taxonomic units have been cleaned up, are clearly typed, and taxonomic names now include nomenclatural codes (#18) and support trinomial names (#22).

## [0.1.2] - 2019-02-08

### Added

- Moved Phyx context file for JSON-LD into this repository from the Curation Tool and changed URI to point to it.

## [0.1.1] - 2019-02-06

### Added

- A replacement for the Phylotree.js Newick parser.

## [0.1.0] - 2019-01-27

### Added

- Transfered initial code from the [Phyloreference Curation Tool]. The initial
  release of this package was based on [commit 14d2c3d5d1] in that repository.

### Changed

- Replaced references to the [phylotree] library with the [newick-js] library.
- Made other changes to the initial code as needed to work as an independent NPM package.

  [Unreleased]: https://github.com/phyloref/phyx.js/compare/v1.3.0...master

  [1.3.0]: https://github.com/phyloref/phyx.js/compare/v1.2.1...v1.3.0

  [1.2.1]: https://github.com/phyloref/phyx.js/compare/v1.2.0...v1.2.1

  [1.2.0]: https://github.com/phyloref/phyx.js/compare/v1.1.1...v1.2.0

  [1.1.1]: https://github.com/phyloref/phyx.js/compare/v1.1.0...v1.1.1

  [1.1.0]: https://github.com/phyloref/phyx.js/compare/v1.0.1...v1.1.0

  [1.0.1]: https://github.com/phyloref/phyx.js/compare/v1.0.0...v1.0.1

  [1.0.0]: https://github.com/phyloref/phyx.js/compare/v0.2.1...v1.0.0

  [0.2.1]: https://github.com/phyloref/phyx.js/compare/v0.2.0...v0.2.1

  [0.2.0]: https://github.com/phyloref/phyx.js/compare/v0.1.2...v0.2.0

  [0.1.2]: https://github.com/phyloref/phyx.js/compare/v0.1.1...v0.1.2

  [0.1.1]: https://github.com/phyloref/phyx.js/compare/v0.1.0...v0.1.1

  [0.1.0]: https://github.com/phyloref/phyx.js/releases/tag/v0.1.0

  [Biome]: https://biomejs.dev/

  [Keep a Changelog]: https://keepachangelog.com/en/1.0.0/

  [Semantic Versioning]: https://semver.org/spec/v2.0.0.html

  [Phyloreference Curation Tool]: http://github.com/phyloref/curation-tool

  [commit 14d2c3d5d1]: https://github.com/phyloref/curation-tool/commit/14d2c3d5d12ee4e925e29961bd46587aabfb8cd4

  [phylotree]: https://www.npmjs.com/package/phylotree

  [newick-js]: https://www.npmjs.com/package/newick-js
