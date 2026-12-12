# Releasing phyx.js

Steps to release a new version of phyx.js (e.g. `vX.Y.Z`).

## 1. Prepare a release PR

Create a branch named `release-phyx.js-vX.Y.Z` and open a PR against `master`.

In the PR:

1. **Update `CHANGELOG.md`** — move items from `[Unreleased]` into a new `[X.Y.Z] - YYYY-MM-DD` section.
2. **Bump the version in `package.json`** to the final release version `X.Y.Z` (not an alpha) before merging.
   The documentation footer takes its version from the release tag, not from here, so the published site
   won't show a missed bump.
3. **Publish a new context version if `context/development` has changed** since the newest published
   version, even if only its `schema.json` did, and point `PHYX_CONTEXT_JSON` in `src/utils/owlterms.js` at
   it. [context/README.md](context/README.md) says how. Both go in this release: the steps below deploy the
   new context before publishing the npm package that names it, so no follow-up release is needed.
4. **Check that the documentation still builds** — run `npm run docs`. Do not commit `site/`: it is generated output, and publishing the release triggers the workflow that regenerates and deploys it (see step 3 below).

Get the PR reviewed and approved. Just before merging, check that the release date in `CHANGELOG.md`, and in
[context/README.md](context/README.md)'s table if this release publishes a context, is the day you are
merging, in UTC (`date -u +%F`): both are written when the PR is opened, and a published context's date
can't be corrected later. UTC because that is the date GitHub and Zenodo stamp on the release, and in the
evening in the Americas it is already the next day.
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

Then create a GitHub release for the tag, with the version's `CHANGELOG.md` section as its notes. The section
uses reference-style links whose definitions sit at the bottom of the changelog, so copy the ones it uses
too, or they show up as bracketed text:

```bash
V=X.Y.Z; PREV=vW.W.W   # PREV: the previous release's tag
awk -v v="$V" 'index($0, "## [" v "]") == 1 {f=1; next} /^## \[/ {f=0} f' CHANGELOG.md > notes.md
grep -oE '\[[^]]+\]' notes.md | sort -u \
  | while read -r ref; do grep -F "  $ref: " CHANGELOG.md; done | sed 's/^ *//' >> notes.md
printf '\n**Full Changelog**: https://github.com/phyloref/phyx.js/compare/%s...v%s\n' "$PREV" "$V" >> notes.md
gh release create "v$V" --verify-tag --title "phyx.js v$V" --notes-file notes.md
```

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

The npm account needs two-factor authentication to publish. `npm publish` prints a URL to approve the publish
in a browser, so someone has to be at a browser signed in to npm: an agent can run every other step here,
but should hand this one to a person. Run without a terminal, it exits with `EOTP` and the URL instead of
waiting; run it again in a terminal, or pass a code from an authenticator app with `--otp=<code>`.

After approving, npm says the package "is being processed and may take a few minutes to become available".
It means it: v1.3.0 took about three minutes to appear, and until then `npm view` reports the previous
version. Wait rather than publishing again:

```bash
npm view @phyloref/phyx@X.Y.Z version dist.fileCount dist.unpackedSize   # E404 until it's processed
```

## 5. Confirm the Zenodo deposit

The GitHub release triggers an automatic Zenodo deposit, which for v1.3.0 appeared within seconds. The
concept record redirects to the newest version, so this prints the new version and its DOI:

```bash
# must print vX.Y.Z and a DOI other than the one in CITATION.cff
curl -sL https://zenodo.org/api/records/5576556 \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["metadata"]["version"], d["doi"])'
```

If it still prints the previous version after a few minutes, check the hook (step 2) and the release's
entry at <https://zenodo.org/account/settings/github/>.

## 6. Update `CITATION.cff`

Once the Zenodo DOI is available, update `CITATION.cff`:

- `version`: `vX.Y.Z`
- `date-released`: the release date (YYYY-MM-DD)
- The versioned DOI identifier (`identifiers[1].value`): the new Zenodo DOI
- Leave the concept DOI (`10.5281/zenodo.5576556`) unchanged — it always resolves to the latest version.

Make this change in a follow-up PR. It can't go straight to `master`: a ruleset requires every change to
the default branch to come through a pull request, and nobody can bypass it.
