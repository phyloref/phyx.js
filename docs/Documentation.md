# Building the documentation site

The site at <https://www.phyloref.org/phyx.js/> is generated with [JSDoc] 4 and
[clean-jsdoc-theme] v5 from the doc comments in `src/`, plus the Markdown pages listed in
`tutorials/build.mjs`.

```bash
npm run docs   # predocs + jsdoc + postdocs
```

## The three steps

1. `predocs` runs `tutorials/build.mjs`, which stages the Markdown pages we publish into
   `tutorials/build/` (gitignored). `tutorials/build/tutorials/` holds tutorials and feeds
   `opts.tutorials`; `tutorials/build/docs/` holds prose pages such as the changelog and feeds
   `opts.docs`, which gives them their own sidebar section.
2. `jsdoc --configure jsdoc.config.js` builds the site into `site/`, emptying it first. The
   config is a CommonJS module rather than JSON so it can work out the footer's version with
   `git describe --tags`, falling back to `version` in `package.json` — see the note on versioning
   under [Publishing](#publishing).
3. `postdocs` copies `context/` into `site/context/` — the published JSON-LD contexts and JSON
   Schemas are served from the documentation site.

There is deliberately no `.nojekyll`. Nothing Jekyll-related runs under the Actions Pages source
(see [Publishing](#publishing)), which serves the uploaded artifact as it is; GitHub's own
static-site starter workflow ships without one too. `postdocs` used to write it into `site/`, which
is gitignored, so it could only ever have mattered to the old workflow that pushed the contents of
`site/` to a branch — under a branch source today Jekyll would build the repository root, where
`site/` does not appear at all. **If the theme's `_assets/` or `_islands/` directories start
404ing after a deploy, this is the assumption that broke**, and writing the file back in `postdocs`
is the fix.

`context/README.md` is published at `/context/` as a prose page, so that URL keeps working: under
the old branch source it was served by `jekyll-readme-index`, which GitHub Pages enabled by
default. `postdocs` copies the context files in beside it, and the README's relative links resolve
to them.

## Publishing

**Never commit the generated site.** `site/` is gitignored and `.github/workflows/docs.yml`
publishes it when a release is published, or on demand:

```bash
gh workflow run docs.yml
```

Note that merging to `master` publishes nothing — **the site only refreshes on a release or a
manual run.** Test docs changes with `npm run docs` locally.

Every page's footer carries the version being documented, derived from `git describe --tags` in
`jsdoc.config.js`. One expression covers both ways the site is published, because a release run
checks out the tag: it reads `v1.2.1` for a release and `v1.2.1-138-g2cbb006` for a manual run from
`master`, so a between-releases build says how far past the release it is rather than claiming to
be it. This is why `docs.yml` checks out with `fetch-depth: 0` — a shallow clone has no tags, and
describe falls back to `package.json` without failing the build.

Both paths run through the `github-pages` environment, whose deployment branch policies decide
which refs may deploy. A run whose ref matches none of them is rejected in seconds, before it
checks out. **Both of these have to exist**:

- `master` (branch) — for `workflow_dispatch`, so a manual refresh runs from `master`.
- `v*` (tag) — for `release: published`, where `github.ref` is `refs/tags/vX.Y.Z`. No _branch_ rule
  can ever match a tag, so without this one the release path is silently dead while manual runs
  keep working. That is the state this repository was in.

They live in repository settings, so they survive no review and no test:

```bash
gh api repos/phyloref/phyx.js/environments/github-pages/deployment-branch-policies \
  --jq '.branch_policies[] | "\(.type)\t\(.name)"'
```

To publish from some other branch — to repair the live site from a PR, say — add a temporary branch
rule for it, run `gh workflow run docs.yml --ref <branch>`, then delete the rule.

**Writing the Pages settings can re-create that policy.** A `PUT` to
`/repos/{owner}/{repo}/pages` that changed only the recorded `source` (see below) re-provisioned the
environment with a fresh default-branch-only rule, replacing whatever was there, so the `v*` rule
disappeared without a word and releases stopped publishing. That is the one write we have
observed; nobody has checked whether changing another setting, such as the custom domain, does the
same, so assume it does. **Re-check the policies after touching anything in the Pages settings**,
and note that the protection rule's `id` changes when it is re-created, which is how you tell a
re-provisioned policy from the one you left there.

**The test suite depends on this site being up.** `test/examples/correct/normalization/brochu_2003_normalization.json`
and `test/examples/incorrect/otl-resolution-errors.json` reference their `@context` by its
published URL rather than a relative path, so a broken deploy fails `npm test` on every Node
version. Publishing is not only a docs concern, and CI cannot catch a regression here before the
deploy has actually run.

The repository's Pages source is **GitHub Actions**, not a branch, so the site is whatever
`actions/deploy-pages` last uploaded. Three consequences worth remembering:

- Pushing to a `gh-pages` branch deploys nothing, and the branch itself — left over from the
  esdoc era — has been deleted.
- GitHub's own `pages-build-deployment` runs are not this workflow. Under a branch source it
  Jekyll-builds the configured folder and reports success even when the result has no
  `index.html` — which is exactly how the site 404'd after the esdoc output was removed from
  `docs/`.
- The Pages settings still record a `source` — it now reads `{branch: master, path: /}` — and
  there is no way to clear it. The REST API documents no null value for it, unlike `cname`, and
  every repository we sampled that deploys through Actions records one too, usually its default
  branch and `/`, which GitHub fills in when "GitHub Actions" is chosen. **It is not inert.** On
  2026-09-16 a `PUT` that changed only the `source` set off one of GitHub's own
  `pages-build-deployment` runs within seconds, which Jekyll-built that `source` and deployed it
  _over_ the artifact while `build_type` stayed `workflow` and the settings still looked correct.
  The site served `README.md` and `/phyx.js/phyxwrapper/` 404'd; `gh workflow run docs.yml` put it
  back. As with the environment policy above, assume any write to the Pages settings can do this.

  To spot it, look for _any_ run in `gh run list --workflow=pages-build-deployment` newer than the
  last `docs.yml` deploy: under the Actions source nothing else starts one. Don't go by the run's
  event — it reads `dynamic` for every `pages-build-deployment` run, including the ones pushes
  used to trigger under the old branch source.

  Since the `source` can't be removed, it is aimed at the least bad landing. A Jekyll build of
  `master:/` serves `README.md` as the index (Pages enables `jekyll-readme-index` by default) and
  still serves `context/` out of the repository, so the published context IRIs — and the tests that
  dereference them — survive. It used to point at `/docs`, which holds prose and no `index.html`,
  and would have 404'd the whole site.

Pages serves the uploaded artifact at the repository sub-path, `/phyx.js`. That is what makes
`postdocs` enough to keep the published context IRIs resolving, such as
`http://www.phyloref.org/phyx.js/context/v1.2.0/phyx.json`, the one `src/utils/owlterms.js` hardcodes. It redirects to the same path over `https://`, which is
the form our own fixtures and tutorials use; the two are distinct IRIs, and both have to keep
dereferencing. Any change to `basePath`, to the uploaded `path`, or to the Pages source has to
preserve that path exactly. The workflow checks `site/index.html` and that context file exist before it deploys,
deriving the context path from `PHYX_CONTEXT_JSON` so that bumping the constant moves the check
with it.

## Adding a page

Add an entry to `TUTORIALS` (a tutorial) or `DOCS` (any other prose page) in `tutorials/build.mjs`,
giving its name, title and source path. The build fails if a listed source file is missing, so a
renamed file can't silently drop a page.

Source files keep their own level-one heading — the theme renders a heading for API pages but not
for tutorials or prose pages, which take theirs from the Markdown. Only the pandoc frontmatter is
stripped, since it exists for the PDF build.

`tutorials/Introduction.md` is generated from `Introduction.ipynb` by `tutorials/Makefile`. **Edit
the notebook, not the Markdown**, or the change will be overwritten.

## Validating the docs

`test/docs.mjs` runs as part of `npm test` and enforces the mechanical half of the gotchas below,
so a regression fails a test instead of waiting to be noticed on the published site. It checks:

- **Prose** — every relative link and heading anchor in our tracked Markdown resolves, and every
  reference-style definition is used. These files cross-link each other (`AGENTS.md` and
  `RELEASE.md` both point into [Publishing](#publishing)), and renaming a heading is the easy way
  to break that silently.
- **Configuration** — `opts.basePath` matches the sub-path in `PHYX_CONTEXT_JSON`. Checked against
  the config rather than the built pages, because a wrong `basePath` makes a link check inspect
  nothing and pass.
- **Doc comments** — every class member in the files jsdoc reads has a `/**` comment directly
  above it, so that it is actually published. Checked against the source, not the built pages,
  because a member that is missing from a page leaves nothing behind to notice. It doesn't parse
  the source itself: it runs `jsdoc --explain` with `jsdoc.config.js` and reads the doclets, so the
  files checked and the comments that count are exactly the ones the build uses. A member whose
  doclet has an empty `comment` is one jsdoc will leave off the page. An earlier version matched
  lines instead, and was fooled by a `}` at the start of a line inside a template literal, by a
  trailing `/* */` after the previous member, and by `/**/`; don't go back to that.
- **The generated site** — no page publishes an element id twice, every internal link and asset
  resolves, and every class in `src/` has a page that the sidebar links to.

The site checks need `site/` to exist. They skip when it doesn't, so a plain `npm test` stays fast;
run `npm run docs` first to include them. When `site/` does exist they check it as it stands, so a
build left over from before your change passes them: rebuild after touching a doc comment, or a
duplicate id that CI will catch sails through locally. In CI they fail rather than skip, so the build step in
`tests.yml` cannot go missing without the test run saying so — which is also why that step now runs
_before_ `npm test` rather than after it.

What this deliberately does not cover is external URLs, and whether the site is actually up.
`.github/workflows/site-canary.yml` handles the second: it fetches the site and the published
context daily and fails if the context is unreachable or differs from the repository's copy, or if the site is
unreachable or isn't our build. For the last it looks for the jsdoc footer and a generated class
page, because a Jekyll build of the repository serves a 200 as well. GitHub emails the failure to
whoever last touched the cron. Nothing in CI can catch that, because the deploy that breaks the site happens long after the
pull request that caused it went green. `gh run list --workflow=site-canary.yml` shows its
history.

**Daily is deliberate.** A site that is down for up to a day is acceptable, as long as it is caught
then rather than weeks later, so a Pages settings write that clobbers the site is left for the next
scheduled run to find. A release is the exception, since it is when the site is expected to change:
[RELEASE.md](../RELEASE.md) runs the canary by hand straight after publishing. Tightening the cron
would only buy hours on an outage nobody depends on hour to hour.

Note that a new workflow cannot be test-fired from the branch that adds it: GitHub resolves
`workflow_dispatch` against the **default branch**, so `gh workflow run <file> --ref <branch>`
answers `404: not found on the default branch` until the file is on `master`. Run its steps
locally to check them, and dispatch it once for real after merging.

## Gotchas

Most of these are silent — the build still succeeds, the page just comes out wrong. The ones marked
_(enforced)_ now fail a test:

- **jsdoc exits 0 when it finds no input.** _(enforced)_ If `source` matches nothing it prints "There are no
  input files to process" and stops — without emptying `site/`, so a stale build sits there looking
  like a fresh one. `source.include` names a directory, which needs `opts.recurse`; drop that and
  the whole site quietly stops being rebuilt. The CI step checks a page exists, not just that the
  command succeeded. **Delete `site/` before checking a docs change**, or you may be reading the
  previous build.
- **Categories sort alphabetically; don't add to the one exception.** `@category Wrappers` needs no
  ordering of its own. `PhyxWrapper` carries `order=1` deliberately, because wrapping a whole
  document is where someone new to the library should start, and that should stay the only one:
  once a second class has a number, every new class needs one, and a forgotten one lands wherever
  the tool decides.
- **A class without `@category` disappears from the sidebar.** _(enforced)_ `sectionOrder` lists our categories
  (Wrappers, Matchers, Utilities) instead of `Classes`, so an uncategorised class is published but
  unreachable from the navigation. `strict` does not catch this.
- **A class's doc comment must sit immediately above the class**, below the imports. _(enforced)_ A file-header
  comment above the imports is close enough for jsdoc to give the class a page but not to treat the
  comment as the class's own, so tags on it (like `@category`) never reach the class. Both
  `CitationWrapper` and `PhylogenyWrapper` were broken this way.
- **A member is published only if a `/**` comment sits directly above it.** _(enforced)_ A `//`
  block inside the method body and a `/* */` block above it both read as documentation and are
  both ignored, and `strict` says nothing: the member is simply absent from the page. So is one
  whose comment opens with `/***` or is the empty `/**/`. jsdoc reads only the block comment
  nearest the member, so a `/* */` between the `/**` and the member hides it too, though a `//`
  line there (a lint directive, say) does not.
  `PhylogenyWrapper` shipped with ten of its twelve members missing this way, and two
  `PhylorefWrapper` methods were one asterisk short. Implementation notes can stay as `//` inside
  the body; it is the description of what the method does and takes that has to move above it.
- **A Markdown list inside a `@param` or `@return` is dropped.** The theme renders the tag's text
  as a single line and the list items after it never appear, so `@return {Object} An object
  with:` followed by a bulleted list publishes as just "An object with:". Lists render fine in
  the description, so put the enumeration there and have the tag refer to it.
- **Don't put `/** */` on a top-level `require`.** jsdoc attaches a doc comment to the next code
  construct, so it documents the import as a global. Use `//` for notes about imports.
- **Document the getter, `@private` the setter.** _(enforced)_ jsdoc has no notion of accessor pairs, so
  documenting both publishes the property twice, with two elements sharing one HTML id. **`@ignore`
  does not work here**, though it reads as if it should: jsdoc 4 and clean-jsdoc-theme v5 accept the
  tag and publish the member regardless. Every setter in the library carried `@ignore`, and eleven
  duplicate ids were live on the published site until this check caught them.
- **`opts.basePath` must match the sub-path the site is deployed under** (`/phyx.js`). _(enforced)_ Pages are
  served from clean URLs and links are root-relative, so a wrong `basePath` 404s every link and
  asset.
- **`plugins/markdown` is required** — jsdoc uses it to render Markdown in doc comments before the
  theme sees them, and the theme refuses to build without it.
- **The build empties its destination, so never put source files in `site/`.** Anything already
  there is deleted at the start of every build. The output directory is deliberately _not_ called
  `docs/`: clean-jsdoc-theme's own documentation uses `"docs": "./docs"` as the example path for
  hand-written prose pages, so pointing `opts.docs` at a directory called `docs/` the conventional
  way would have silently deleted those files on the next build.
- **Theme options live directly under `opts`**, not `opts.theme_opts` as in theme v4. `opts.strict`
  is on, so an unrecognized option fails the build instead of being ignored.

  [JSDoc]: https://jsdoc.app/

  [clean-jsdoc-theme]: https://github.com/ankitskvmdam/clean-jsdoc-theme
