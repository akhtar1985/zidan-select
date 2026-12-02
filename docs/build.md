# Build & publish

The repository ships no runtime dependency. The full classic script `zidan-form.js`, the static
ES module `zidan-form.mjs`, every subset and the phone helpers are all bundled from the ESM graph
under `src/`; the CSS is shipped as authored. esbuild is the only build dependency, so run
`npm ci` before `npm run build`.

## Layout

```
zidan-select/
├─ zidan-form.js        # all controls, generated classic script
├─ zidan-form.mjs       # all controls, generated static ES module
├─ plugin-core.css      # structure only
├─ plugin-theme.css     # tokens, presets, layouts, framework adapters
├─ index.html           # tabbed demo + theme showcase
├─ advanced.html        # advanced options + HTML/JS reference
├─ advanced.css/js      # advanced-page-only assets
├─ playground.html      # per-field option builder
├─ playground.css/js    # playground-only assets
├─ nav.css / nav.js     # shared demo header and mobile menu
├─ robots.txt           # Pages crawler directives + sitemap pointer
├─ sitemap.xml          # public Pages URLs
├─ demo.css / demo.js   # demo-only assets
├─ package.json         # npm metadata + scripts
├─ scripts/
│  ├─ serve.mjs         # dependency-free dev server (port 4173)
│  ├─ build.mjs         # bundles the full and subset entries, then assembles dist/
│  ├─ test.mjs          # syntax / split-CSS / API checks
│  ├─ pack-check.mjs    # packs the tarball and proves every export resolves
│  └─ release.mjs       # one-command version bump, changelog roll, commit and tag
├─ docs/                # comparison, options, validation, frameworks, theming, build
├─ .github/workflows/   # pages.yml (demo), package.yml (tarball + types) and release.yml (npm publish)
├─ CHANGELOG.md
├─ README.md
└─ LICENSE
```

### Which files should you load?

**You do not have to load everything.** If the page only needs one control, load only that
build; the complete form bundle is only for pages that mix several control families. A subset
is a standalone build, not an add-on, so never load it together with the full bundle. Every
classic or ESM entry is a self-contained bundle with its own runtime and registries; loading two
entries on one page is additive rather than deduplicated, and the first entry owns the global
`window.ZidanForm` facade. Use one entry per page.

| If the page only needs… | Load |
| --- | --- |
| Custom select dropdowns | `dist/select/zidan-select.js` plus `plugin-select-core.css` and `plugin-select-theme.css`. Every other input stays untouched; the full bundle is not needed. |
| File uploads | `dist/file/zidan-file.js` plus `plugin-file-core.css` and `plugin-file-theme.css`. The rest of the form is untouched. |
| Checkboxes and switches | `dist/checkbox/zidan-checkbox.js` plus `plugin-checkbox-core.css` and `plugin-checkbox-theme.css`. |
| Radio groups | `dist/radio/zidan-radio.js` plus `plugin-radio-core.css` and `plugin-radio-theme.css`. |
| Text, number, phone, date, range and textarea | `dist/text/zidan-text.js` plus `plugin-text-core.css` and `plugin-text-theme.css`. |
| Every input at once | `zidan-form.js` plus `plugin-core.css` and `plugin-theme.css`; one `initZidanForms()` call enhances text fields, selects, file uploads, checkboxes and radios together. |

Snippets and ESM variants for each row are under
[Select-only, file-only, checkbox-only, radio-only and text-only builds](#select-only-file-only-checkbox-only-radio-only-and-text-only-builds); the demo shows subset builds
side by side at the [builds section](https://akhtar1985.github.io/zidan-select/#builds).

## Using the npm package

The published package exposes six self-contained entries. Import only the one the page needs;
each subpath resolves CJS through `require` and ESM through `import`, with matching declarations
and CSS subpaths.

| Import | Includes | CSS subpaths |
| --- | --- | --- |
| `zidan-select` | Select, checkbox, radio, file, text and phone helpers | `zidan-select/css/core`, `zidan-select/css/theme` |
| `zidan-select/select` | Select, combobox, tags, multi-select | `zidan-select/select/css/core`, `…/theme` |
| `zidan-select/file` | File upload and previews | `zidan-select/file/css/core`, `…/theme` |
| `zidan-select/checkbox` | Checkbox, switch, card and button variants | `zidan-select/checkbox/css/core`, `…/theme` |
| `zidan-select/radio` | Radio groups as cards, tiles or buttons | `zidan-select/radio/css/core`, `…/theme` |
| `zidan-select/text` | Text, number, phone, date, range and textarea | `zidan-select/text/css/core`, `…/theme` |
| `zidan-select/pure` | Full API without the first auto-init scan | full CSS |
| `zidan-select/phone` | `formatPhone()` and `detectPhoneCountry()` only | none |

```js
// ESM — full build, auto-init enabled
import ZidanForm, { initZidanForms } from 'zidan-select';
import 'zidan-select/css/core';
import 'zidan-select/css/theme';

// SSR or a client boundary: no document scan on import
import { initZidanForms as initPure } from 'zidan-select/pure';

// One control family, with its matching styles
import { ZidanFileUpload, zidanField } from 'zidan-select/file';
import 'zidan-select/file/css/core';
import 'zidan-select/file/css/theme';
```

```js
// CommonJS resolves the same entries
const { ZidanForm } = require('zidan-select');
const { ZidanSelect } = require('zidan-select/select');
```

The static `.mjs` files under `dist/` are real ES modules, not wrappers around the classic
scripts. They are self-contained and can be served directly by a CDN or copied next to the page.
Do not mix the full build with a subset on one page: the first runtime owns
`window.ZidanForm`, and a second copy is ignored but still downloads.

## Scripts

| Command | Effect |
| --- | --- |
| `npm run dev` | Serves the repo at <http://localhost:4173> (`PORT=8080 npm run dev`). No dependency needed. |
| `npm test` | `node --check` on every script (shared with `npm run lint`), asserts `plugin-core.css` has no colour literals, checks all presets/adapters, the exported API and that the documented asset sizes match `dist/`. |
| `npm run lint` | Syntax-checks every first-party `.js`/`.mjs` file (root, `scripts/`, `quality-labs/`) through `scripts/lint.mjs`; `npm test` imports the same list. |
| `npm run build` | Cleans `dist/`, copies the core/theme CSS, generates the full classic/ESM entries, the five subset bundles and the standalone phone module from `src/`, then minifies every JS/CSS output with esbuild. Requires `npm ci` first. |
| `npm install` | Runs `prepare`, so a git install (`npm i user/repo`) builds `dist/` from source and its `./select`, `./file`, `./checkbox`, `./radio` and `./text` subpaths resolve. The published tarball ships those outputs prebuilt. |
| `npm run sizes` | Rewrites the byte sizes quoted in `docs/build.md`, `README.md`, `index.html` and `advanced.html` from the built files. Run it after `npm run build`; `npm test` fails when they drift. |
| `npm run pack:check` | Packs the tarball, unpacks it into a temporary consumer, resolves every `exports` subpath for CJS and ESM, and compiles the shipped declarations under bundler and node16 resolution. `package.yml` runs it on every pull request. |
| `npm run release -- patch` | Bumps every version site, rolls `CHANGELOG.md`, runs the checks, commits and tags `vX.Y.Z`. |

There is no watch task: the JS and CSS are the distributables, so edit and reload. `npm run
dev` sends `Cache-Control: no-store`, which is enough for the demo.

### dist/ output

```
dist/
├─ plugin-core.css
├─ plugin-theme.css
├─ select/
│ ├─ zidan-select.js # select / combobox / tags only
│ ├─ zidan-select.mjs
│ ├─ plugin-select-core.css
│ └─ plugin-select-theme.css
├─ file/
│ ├─ zidan-file.js # file upload only
│ ├─ zidan-file.mjs
│ ├─ plugin-file-core.css
│ └─ plugin-file-theme.css
├─ checkbox/
│ ├─ zidan-checkbox.js # checkboxes / switches only
│ ├─ zidan-checkbox.mjs
│ ├─ plugin-checkbox-core.css
│ └─ plugin-checkbox-theme.css
├─ radio/
│ ├─ zidan-radio.js # radio groups only
│ ├─ zidan-radio.mjs
│ ├─ plugin-radio-core.css
│ └─ plugin-radio-theme.css
├─ text/
│ ├─ zidan-text.js # text / number / phone / date / range / textarea
│ ├─ zidan-text.mjs
│ ├─ plugin-text-core.css
│ └─ plugin-text-theme.css
├─ phone/
│ ├─ zidan-phone.js # standalone phone utilities
│ └─ zidan-phone.mjs
└─ *.min.* # only when esbuild is installed
```

```bash
npm i -D esbuild
npm run build
```

`npm run build` fails with an actionable message when esbuild is missing; it never falls back to a
prebuilt monolith. Add `dist/` to `.gitignore`; it is regenerated at publish time.

### Minified files

`npm run build` emits minified copies next to every bundle with esbuild:

| Build | JavaScript | Core CSS | Theme CSS |
| --- | --- | --- | --- |
| Full | `/dist/zidan-form.min.js` — ≈174 kB | `/dist/plugin-core.min.css` — ≈35 kB | `/dist/plugin-theme.min.css` — ≈45 kB |
| Select-only | `/dist/select/zidan-select.min.js` — ≈77 kB | `/dist/select/plugin-select-core.min.css` — ≈10 kB | `/dist/select/plugin-select-theme.min.css` — ≈29 kB |
| File-only | `/dist/file/zidan-file.min.js` — ≈65 kB | `/dist/file/plugin-file-core.min.css` — ≈8 kB | `/dist/file/plugin-file-theme.min.css` — ≈35 kB |
| Checkbox-only | `/dist/checkbox/zidan-checkbox.min.js` — ≈33 kB | `/dist/checkbox/plugin-checkbox-core.min.css` — ≈10 kB | `/dist/checkbox/plugin-checkbox-theme.min.css` — ≈32 kB |
| Radio-only | `/dist/radio/zidan-radio.min.js` — ≈33 kB | `/dist/radio/plugin-radio-core.min.css` — ≈6 kB | `/dist/radio/plugin-radio-theme.min.css` — ≈32 kB |
| Text-only | `/dist/text/zidan-text.min.js` — ≈65 kB | `/dist/text/plugin-text-core.min.css` — ≈15 kB | `/dist/text/plugin-text-theme.min.css` — ≈32 kB |

Prepend `https://cdn.jsdelivr.net/npm/zidan-select@2.6.2` to each path (or your own origin). These are real entries in the npm tarball, so unpkg and self-hosted CDNs serve the same bytes.
Use these package files rather than relying on a CDN's auto-minification.
Check the three you use with `curl -I` before changing a version, then update the URLs in the
README, the demo build cards and the playground in the same commit.

## Select-only, file-only, checkbox-only, radio-only and text-only builds

`scripts/build.mjs` produces five smaller distributables. All five are bundled from the real ESM
module graph under `src/`; the CSS is assembled from the shared marker sections in
`plugin-core.css` and `plugin-theme.css`. Edit the shared files, never the generated outputs.

| Build | JS | ESM | Core CSS | Theme CSS | Contains |
| --- | --- | --- | --- | --- | --- |
| Select | `dist/select/zidan-select.js` | `.mjs` | `plugin-select-core.css` | `plugin-select-theme.css` | Select, combobox, tags; icons, layouts, scrollbars |
| File | `dist/file/zidan-file.js` | `.mjs` | `plugin-file-core.css` | `plugin-file-theme.css` | File upload variants, previews, progress, validation |
| Checkbox | `dist/checkbox/zidan-checkbox.js` | `.mjs` | `plugin-checkbox-core.css` | `plugin-checkbox-theme.css` | Checkbox and switch variants, validation, field layouts |
| Radio | `dist/radio/zidan-radio.js` | `.mjs` | `plugin-radio-core.css` | `plugin-radio-theme.css` | Radio group variants, validation, field layouts |
| Text | `dist/text/zidan-text.js` | `.mjs` | `plugin-text-core.css` | `plugin-text-theme.css` | Text, number, phone, date, range and textarea, icons, masks, steps |

All five theme stylesheets keep the token set, the five preset themes (`default`, `modern`,
`minimal`, `dark`, `glass`), the field layouts and the Bootstrap, Tailwind, Bulma and Foundation
adapters, so `data-zidan-theme`, `data-zidan-layout` and `data-zidan-framework` behave the same
as in the full build.

### Modular source

Both full entries, all five subset distributions and the standalone phone module are generated
from real modules:

- `src/core/shared.mjs` — DOM, icon, validation and theme helpers
- `src/core/registry.mjs` — the live field registry shared by controls and `ZidanForm`
- `src/core/fields.mjs` — `ZidanFieldBase`, variants and field constants
- `src/core/phone.mjs` — phone formatting and country detection
- `src/controls/select.mjs`, `src/controls/checkbox.mjs`, `src/controls/radio.mjs`,
  `src/controls/text.mjs`, `src/controls/file.mjs` — the controls
- `src/runtime/field-runtime.mjs` — the shared form facade, serialization, validation and lifecycle
- `src/runtime/select-core.mjs` — select factory, auto-init helpers and `ZidanSelect` statics
- `src/runtime/select-runtime.mjs` — the select-only facade
- `src/runtime/full-runtime.mjs` — the full facade, all five controls and combined auto-init
- `src/runtime/checkbox-runtime.mjs`, `src/runtime/radio-runtime.mjs`,
  `src/runtime/text-runtime.mjs`, `src/runtime/file-runtime.mjs` — field control adapters
- `src/entries/*-classic.mjs` — classic/CJS entries
- `src/entries/*-esm.mjs` — static ESM entries (default export stays `ZidanForm`)
- `src/entries/phone-classic.mjs`, `src/entries/phone-esm.mjs` — the standalone phone entries

Each entry imports only its own control; the phone entries import only `src/core/phone.mjs`.
esbuild writes both outputs from that graph: `dist/{select,checkbox,radio,text,file}/*.js` as
classic IIFE bundles, and the matching `.mjs` files as real static ES modules. The `.mjs` files
no longer import or wrap the classic script; they export the API directly and contain no sibling
control constructors. The build requires esbuild; no source fallback exists.

`src/entries/full-classic.mjs` and `src/entries/full-esm.mjs` compose select plus every field
control. They write `zidan-form.js` and `zidan-form.mjs` at the package root. The classic output
is a single self-contained file, so the `<script>` and CommonJS paths still need no module loader.

### Pure and auto-init entries

`zidan-select` keeps the classic drop-in behaviour: importing it scans and enhances matching
controls. `zidan-select/pure` exports the same API but suppresses that first scan, for SSR,
tests and apps that call `initZidanForms()` themselves. Both entries use the same runtime and
the same TypeScript declarations; only the initial DOM scan differs.

### Standalone phone utilities

`dist/phone/` is a separate ES module and CommonJS module, exposed as `zidan-select/phone`. It
is bundled from `src/core/phone.mjs` and contains `formatPhone()` and `detectPhoneCountry()` only,
imports no form runtime, and needs no stylesheet. Importing it does not register `window.ZidanForm`
or scan the document.

Measured 2.6.2 source sizes (1 kB = 1,024 bytes; readable → minified).
Regenerate them with `npm run build` followed by `npm run sizes`; `npm test` fails when they drift:

| Build | JavaScript | Core CSS | Theme CSS |
| --- | --- | --- | --- |
| Full | 299,781 B (≈293 kB) → 178,483 B (≈174 kB) | 47,054 B (≈46 kB) → 35,412 B (≈35 kB) | 54,550 B (≈53 kB) → 45,910 B (≈45 kB) |
| Select-only | 128,112 B (≈125 kB) → 78,918 B (≈77 kB) | 13,441 B (≈13 kB) → 10,199 B (≈10 kB) | 35,034 B (≈34 kB) → 29,603 B (≈29 kB) |
| File-only | 111,552 B (≈109 kB) → 66,759 B (≈65 kB) | 12,420 B (≈12 kB) → 8,512 B (≈8 kB) | 41,717 B (≈41 kB) → 35,826 B (≈35 kB) |
| Checkbox-only | 55,541 B (≈54 kB) → 33,592 B (≈33 kB) | 13,671 B (≈13 kB) → 9,848 B (≈10 kB) | 38,460 B (≈38 kB) → 32,938 B (≈32 kB) |
| Radio-only | 56,606 B (≈55 kB) → 34,187 B (≈33 kB) | 9,563 B (≈9 kB) → 6,264 B (≈6 kB) | 38,448 B (≈38 kB) → 32,926 B (≈32 kB) |
| Text-only | 114,577 B (≈112 kB) → 66,697 B (≈65 kB) | 21,200 B (≈21 kB) → 15,035 B (≈15 kB) | 38,444 B (≈38 kB) → 32,922 B (≈32 kB) |

A page should load **one** flavour: a subset **or** the full build. The `__zidanFormGuard`
check keeps the first initialised copy, so loading two flavours together does not merge their
APIs — use the full build when a page needs controls from more than one subset.

Declarative init comes along in every build. `src/runtime/select-core.mjs` keeps the select scan,
explicit targets and form-scope behavior for select-only; `src/runtime/full-runtime.mjs` combines
that with field init; the field variants get the same behavior from
`src/runtime/field-runtime.mjs`. `class="zidan-select"`, `data-zidan-options` JSON and
`window.ZIDAN_FORM_CONFIG` targets all work without a JS call; a `zidan-form` scope enhances every
supported control in its subset. The select-only bundle
also contains the complete AJAX/pagination implementation — `fetchUrl`, `fetchOptions`,
`fetchPageSize`, `loadMore()`, `refreshOptions()`, `getAsyncState()` and cache clearing — because
those sections are part of its build. The file, checkbox, radio and text bundles intentionally exclude
select APIs; they keep the shared validation, theming, declarative-init and field features.

Build-time safety: every generated JS file is passed through `node --check`, and missing sections
abort the build instead of producing a partial bundle.

## Local verification

1. `npm test` — structural checks.
2. `npm run dev` — open the demo and walk the six tabs.
3. Manual browser matrix: Chrome/Edge, Firefox, Safari (or Playwright WebKit). The demo
   includes the theme showcase and an iframe/width preview for responsive checks.
4. Validation pass: submit the empty "All inputs" form, confirm `aria-invalid`, fix fields,
   confirm the FormData summary, then reset.

## Versioning

Semantic versioning, with the history in [`CHANGELOG.md`](../CHANGELOG.md):

- **patch** — bug fixes, no token/API changes.
- **minor** — new themes, layouts, adapters, options (backwards compatible).
- **major** — renamed tokens, removed attributes, changed defaults.

The runtime guard (`__zidanFormGuard`) compares `VERSION` in `zidan-form.js`, so the version
constant, the `package.json` field, the lockfile and the CSS banners must always agree —
`npm test` fails when they drift.

## Releasing

```bash
npm run release -- patch --note "Fix the thing that broke"   # or: minor | major | 2.3.2
git push origin main --follow-tags
```

`scripts/release.mjs` is the whole release:

1. writes the new version into `package.json`, `package-lock.json`, the banner and `VERSION` in
   `zidan-form.js`, the runtime `VERSION` in `src/core/shared.mjs`, both CSS banners, the
 README CDN URLs, `index.html`, `advanced.html`,
   `docs/build.md` and `docs/html-and-wordpress.md`;
2. moves `## [Unreleased]` in `CHANGELOG.md` under `## [X.Y.Z] - YYYY-MM-DD` — write your notes
   there, or pass `--note "…"`; it refuses to cut a release with no notes;
3. runs `npm run types && npm test`;
4. commits `Release X.Y.Z` and creates the annotated tag `vX.Y.Z`.

Flags: `--dry-run` (print the plan, write nothing), `--no-commit` (edit files and the changelog
only), `--skip-checks`. It requires a clean tracked working tree, so the release commit holds only
the bump, and it refuses a version that is already tagged.

Pushing the tag starts `.github/workflows/release.yml`. Nothing else to run: it publishes to npm and
creates the matching GitHub Release, so the Releases panel and the changelog stay in step.

## Publishing to npm

Publishing happens in CI:

| Trigger | What happens |
| --- | --- |
| Tag `vX.Y.Z` pushed | Verifies the tag against `package.json`, refuses an existing version, runs `prepublishOnly` (types → build → test), publishes with `--provenance`, then creates the GitHub Release for the tag with that version's `CHANGELOG.md` section as the body (`scripts/changelog-section.mjs`), falling back to `--generate-notes` when the section is missing. |
| **Actions → Publish to npm → Run workflow** | The same job without a tag, for publishing the version already committed. |

Authentication is **npm trusted publishing** over OIDC: the job requests `id-token: write` and
needs no token secret. One-time setup on npmjs.com — **zidan-select → Settings → Trusted
publishing → GitHub Actions**, owner `akhtar1985`, repository `zidan-select`, workflow
`release.yml`, environment left empty. Requires npm 11.5.1+; the workflow runs `node-version: 24`.

Without trusted publishing, create a granular access token with read+write on `zidan-select`,
store it as the `NPM_TOKEN` repository secret, and uncomment the `NODE_AUTH_TOKEN` env block at
the bottom of the workflow. Remove it once OIDC works.

### Publish fails with `E404` (trusted publishing not configured)

```text
npm error code E404
npm error 404 Not Found - PUT https://registry.npmjs.org/zidan-select - Not found
npm error 404  The requested resource 'zidan-select@X.Y.Z' could not be found or you do not have permission to access it.
```

npm answers `404` instead of `403` when a publish cannot be authorised, so this is an auth
problem, not a missing package. The tag and commit are fine — the npm side has no trusted
publisher for this repository yet. Register it once (**zidan-select → Settings → Trusted
publishing → GitHub Actions**, owner `akhtar1985`, repository `zidan-select`, workflow
`release.yml`, environment empty), then publish the tag that already exists. Do not re-tag or
move the tag: the run reads the version from `package.json` at that ref, which is what keeps the
artefact in step with `vX.Y.Z`.

```bash
gh workflow run release.yml --ref v2.6.2   # any existing tag
gh run watch
npm view zidan-select dist-tags            # latest should be 2.6.2
npm view zidan-select@2.6.2 version
```

A `workflow_dispatch` run skips the push-only guards and the "Create the GitHub release" step, so
create the Release yourself when the panel is empty — the body comes from the same changelog
section the workflow uses:

```bash
node scripts/changelog-section.mjs 2.6.2 --output .build/notes-2.6.2.md
gh release create v2.6.2 --title v2.6.2 --notes-file .build/notes-2.6.2.md --verify-tag
```

Use `--output`, not a shell redirect. Windows PowerShell turns `>` into UTF-16LE, which
`gh --notes-file` then reads as UTF-8, so the release body publishes as garbage like `### Added`.

jsDelivr only serves published tarballs, so a version that is not on npm has no CDN files: its
`zidan-select@X.Y.Z` URLs return 404. If that happens, pin the README, demo build cards and docs
to the **last published** version until the publish succeeds; `scripts/release.mjs` re-pins every
`zidan-select@X.Y.Z` URL and `…@X.Y.Z` shorthand to the new version on the next release, so a
delayed pin never sticks. `npm test` allows a pin behind `package.json` but rejects one ahead of
it or a mix of versions.

Manual publishing remains a last resort:

```bash
npm login
npm test
npm publish        # tarball limited by package.json "files"
```

First publish: `npm publish --access public`. Scoped forks need `--access public` on every
publish.

`package.json` exposes both entries plus the subset builds, so all of these work:

```js
import ZidanForm from 'zidan-select';
const { ZidanForm } = require('zidan-select');
import 'zidan-select/css/core';
import 'zidan-select/css/theme';

import { ZidanSelect } from 'zidan-select/select';
import 'zidan-select/select/css/core';
import 'zidan-select/select/css/theme';

import { zidanField, ZidanFileUpload } from 'zidan-select/file';
import 'zidan-select/file/css/core';
import 'zidan-select/file/css/theme';
```

### Pre-publish checklist

- [ ] `npm test` passes.
- [ ] Demo loads with zero console errors in Chromium, Firefox and WebKit.
- [ ] Both stylesheets present; core contains no colours.
- [ ] `README.md` links point to files that exist in the tarball.
- [ ] `npm pack --dry-run` lists JS, CSS, dist, docs, README and LICENSE only.
- [ ] Subset bundles regenerate and load without console errors.
- [ ] Version bumped in `package.json` and the JS/CSS headers.

## GitHub Pages

The demo is static, but Pages builds the subsets so the testing lab can load any of the three
bundles. `.github/workflows/pages.yml` runs `npm ci` (whose `prepare` hook builds `dist/`), then
assembles `_site/` on every push to `main` — the seven demo pages (`index.html`, `advanced.html`,
`playground.html`, `api.html`, `ajax.html`, `shopify.html`, `lab.html`), their CSS/JS including
`lab.css`, `lab-app.js` and `lab-inventory.js`, `dist/`, `demo-data/`, `robots.txt`, `sitemap.xml`,
the library files and `docs/` — then uploads it with `actions/upload-pages-artifact` and publishes
it with `actions/deploy-pages`.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

| URL | Serves |
| --- | --- |
| `https://akhtar1985.github.io/zidan-select/` | The tabbed demo |
| `https://akhtar1985.github.io/zidan-select/advanced.html` | Advanced options and API reference |
| `https://akhtar1985.github.io/zidan-select/playground.html` | Per-field option playground |
| `https://akhtar1985.github.io/zidan-select/shopify.html` | Shopify product-page demo |
| `https://akhtar1985.github.io/zidan-select/lab.html` | Testing lab: coverage board and self-tests per build |
| `https://akhtar1985.github.io/zidan-select/docs/` | Documentation index |
| `/#select`, `/#check`, `/#file`, `/#inputs`, `/#themes` | Deep links to a demo tab |
| `/playground.html#select`, `#file`, `#checkbox`, `#radio`, `#text` | Deep links to a playground control |
| `/robots.txt`, `/sitemap.xml` | Crawler directives and the public page URLs |

The workflow only copies demo assets, so `scripts/`, `dist/`, `package.json` and local scratch
files are never published.

## Release automation

[`.github/workflows/release.yml`](../.github/workflows/release.yml) is the complete workflow:
tag-triggered, provenance-enabled, dist-tag aware (`latest`, or `next` for prereleases), with
guards against a mismatched tag and a duplicate version. It installs the dev tooling with
`npm ci` only to build and test — the published package still has no runtime dependencies.
