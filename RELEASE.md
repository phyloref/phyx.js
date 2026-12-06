# Releasing phyx.js

Steps to release a new version of phyx.js (e.g. `vX.Y.Z`).

## 1. Prepare a release PR

Create a branch named `release-phyx.js-vX.Y.Z` and open a PR against `master`.

In the PR:

1. **Upgrade all packages**, so the release ships without the alerts Dependabot has open against the lockfile.
   Do this first: it can change the documentation build and the code, and those changes belong in the
   changelog.

   ```bash
   npm update                    # every package, in the lockfile only
   npm update --save $(node -p "Object.keys(require('./package.json').devDependencies).join(' ')")
   ```

   The second command also raises the ranges in `devDependencies`. Leave the ranges in `dependencies` alone:
   they are what a project that installs phyx.js must satisfy, so raising one forces it onto a newer version,
   or makes npm install a second copy beside its own, for no reason. Raise one only when an advisory or a
   feature phyx.js needs calls for it, as GHSA-r5fr-rjxr-66jc did for lodash `^4.18.1`. Then raise anything
   pinned exactly (`npm outdated` lists it, as Biome is) and run `npm audit`. A vulnerable package that only
   arrives through another, which won't accept the patched version, needs an `overrides` entry; `AGENTS.md`
   lists the ones in place and when each can go. Then `npm test`, since a new Biome can bring new formatting
   rules. Do this in its own commit, or in a separate PR merged first if it needs code changes, and add an
   `[Unreleased]` line to `CHANGELOG.md` for it. Dependabot closes its own PRs once their packages are up to
   date on `master`.
2. **Update `CHANGELOG.md`** — move items from `[Unreleased]` into a new `[X.Y.Z] - YYYY-MM-DD` section.
3. **Bump the version in `package.json`** to the final release version `X.Y.Z` (not an alpha) before merging.
   The documentation footer takes its version from the release tag, not from here, so the published site
   won't show a missed bump.
4. **Publish a new context version if `context/development` has changed** since the newest published
   version, even if only its `schema.json` did, and point `PHYX_CONTEXT_JSON` in `src/utils/owlterms.js` at
   it. [context/README.md](context/README.md) says how. Both go in this release: the steps below deploy the
   new context before publishing the npm package that names it, so no follow-up release is needed.
5. **Check that the documentation still builds** — run `npm run docs`. Do not commit `site/`: it is generated output, and publishing the release triggers the workflow that regenerates and deploys it (see [section 3](#3-tag-and-release-on-github)).

Get the PR reviewed and approved. Just before merging, check that the release date in `CHANGELOG.md`, and in
[context/README.md](context/README.md)'s table if this release publishes a context, is the day you are
merging: both are written when the PR is opened, and a published context's date can't be corrected later.
Then merge it, and carry on with the steps below straight away: if the PR
moved `PHYX_CONTEXT_JSON`, master names a context the site does not serve until step 3 deploys it, and the
daily site canary fails in the meantime.

## 2. Confirm that Zenodo's GitHub integration is on

Zenodo archives a release only if its webhook is active when the release is published, and never catches
up on one published without it. The hook can drop off without anyone noticing: it did on JPhyloRef, whose
v1.2.0 never reached Zenodo and had to be followed by v1.2.1
([phyloref/jphyloref#119](https://github.com/phyloref/jphyloref/pull/119)). So check it before tagging:

```bash
# must list https://zenodo.org/api/hooks/receivers/github/events/ as true
gh api repos/phyloref/phyx.js/hooks --jq '.[] | "\(.active)\t\((.config.url // "(no URL)") | split("?")[0])"'
```

The `split` drops the access token that the hook's URL carries, so don't print the URL whole. If the hook
is missing or inactive, switch phyloref/phyx.js on at <https://zenodo.org/account/settings/github/> and
check again. If a release has already gone out without it, the fix is the next patch release.

## 3. Tag and release on GitHub

From an up-to-date `master` at the merge commit:

```bash
git tag vX.Y.Z
git push origin vX.Y.Z
```

Then create a GitHub release for the tag (via the GitHub UI or `gh release create vX.Y.Z`).

Publishing the release triggers the `docs.yml` workflow, which regenerates and deploys docs to GitHub Pages.
Check first that the `github-pages` environment still lists a `v*` tag policy — the release run's ref is the
tag, a branch policy cannot match it, and a write to the Pages settings can silently replace the policies
with a branch-only default:

```bash
# must include "tag  v*", or this release will publish nothing
gh api repos/phyloref/phyx.js/environments/github-pages/deployment-branch-policies \
  --jq '.branch_policies[] | "\(.type)\t\(.name)"'
```

Once the release is published, check that the docs actually went out. A failed deploy leaves the previous
version's site up, which the daily site canary will not notice, and the canary only runs at 03:17 UTC, so
run it now rather than waiting for it:

```bash
gh run list --workflow=docs.yml -L 1   # the release's deploy: must be "completed success"
gh workflow run site-canary.yml       # then `gh run watch` and pick it once it appears; must pass
# the footer must read "phyx.js vX.Y.Z" -- anything else is an older build
curl -sL https://www.phyloref.org/phyx.js/ | grep -oE 'phyx\.js v[^ <]+'
# the context this release names must be served; the last status line must be 200
curl -sIL "$(node -p 'require("./src/utils/owlterms.js").PHYX_CONTEXT_JSON')" | grep -E '^HTTP'
```

See [docs/Documentation.md](docs/Documentation.md#publishing) if the docs don't refresh.

## 4. Publish to npm

Only once step 3 has confirmed the site is serving the context that `PHYX_CONTEXT_JSON` names: the published
package emits JSON-LD whose `@context` is that IRI, so publishing first would ship a phyx.js whose output
can't be expanded until the site caught up. That is why npm comes after the GitHub release, and why a new
context version and the constant that points at it can go out in the same release.

Publish from a clean checkout of the tag, not your working copy: `package.json` has no `files` list, so npm
packs every file that `.gitignore` doesn't exclude, untracked scratch directories included. Read the file
list that `--dry-run` prints before publishing for real.

```bash
git worktree add ../phyx.js-vX.Y.Z vX.Y.Z && cd ../phyx.js-vX.Y.Z
npm publish --dry-run          # check the file list and the package size
npm publish --access public
cd - && git worktree remove ../phyx.js-vX.Y.Z
```

Verify the new version appears at https://www.npmjs.com/package/@phyloref/phyx.

## 5. Confirm the Zenodo deposit

The GitHub release triggers an automatic Zenodo deposit. Check that a new versioned DOI has been minted at https://zenodo.org (search for "phyx.js").

## 6. Update `CITATION.cff`

Once the Zenodo DOI is available, update `CITATION.cff`:

- `version`: `vX.Y.Z`
- `date-released`: the release date (YYYY-MM-DD)
- The versioned DOI identifier (`identifiers[1].value`): the new Zenodo DOI
- Leave the concept DOI (`10.5281/zenodo.5576556`) unchanged — it always resolves to the latest version.

Commit and push this change directly to `master` (or as a follow-up PR).
