# Daedalus Wallet website

The English and Japanese website uses Eleventy and Nunjucks. Page templates live
in `src/`, content in `resources/content/`, and public files in `static/`.
`npm run build` writes the deployable site to `_site/`.

## Local development

Use the pinned Nix environment, which includes Node.js and Wrangler:

```sh
nix develop
npm ci
npm run develop
```

Open http://localhost:8080. To test Cloudflare routing, redirects and headers:

```sh
npm run build
npm run preview
```

Wrangler serves the built site at http://localhost:8787. Rebuild after editing
source files when using this preview. No Cloudflare login is needed for local
preview or `npm run deploy -- --dry-run`.

## Cloudflare Workers

The site uses Workers Static Assets, configured in `wrangler.toml`, targeting
the existing `daedalus-website` Worker. The account, custom domain and Git
integration are managed in the Cloudflare dashboard.

For the existing Workers Builds integration, use the repository root with:

- Build command: `npm run build`
- Deploy command: `npx wrangler@4.62.0 deploy`
- Non-production branch command configured in the existing CI:
  `npx wrangler preview`

The CI preview command uses a newer Wrangler than the local Nix shell. It
requires the empty `[previews]` table in `wrangler.toml`; assets and
compatibility settings remain at the top level. `npm run preview` runs the local
development server with `wrangler dev`.

Wrangler 4.62.0 matches the version supplied by this flake's pinned nixpkgs.
Cloudflare installs npm dependencies automatically. `_site/` is declared in
`wrangler.toml`; this is a Worker with static assets, not a Pages project, and
requires no Worker entrypoint or separate publish-directory setting.

For a manual deployment from the Nix shell, after building and authenticating
with the intended Cloudflare account, use `npm run deploy`.

`static/_redirects` preserves the legacy native-tokens and d0 redirects.
`static/_headers` adds frame protection and one-week image caching, and marks
`/sw.js` `no-cache`. HTML uses Workers' default browser revalidation policy; CSS
and JS are linked with a content hash in the query string. `static/sw.js`
removes the service worker the retired Gatsby site installed in visitors'
browsers and must stay deployed. Missing URLs return the nearest `404.html`,
including the Japanese page under `/ja/`.

Content changes are made in Git. The obsolete Netlify CMS and Identity admin
page have been removed.

### Dependency branch runtime

This hosting migration starts from `master` and does not upgrade Node or npm
dependencies. The separate `001-update-dependencies` branch requires Node
26.13.0 or newer within major 26. When merging that work, also select that
runtime in Cloudflare Builds using `.node-version` or the `NODE_VERSION` build
variable. A package `engines` field and a Netlify build variable do not select
Cloudflare's build runtime. The supplied CI excerpt shows an engine warning
followed by successful Eleventy output; it contains no fatal error.

## Daedalus Dojo site

`dojo/` holds a second Eleventy site, served at `dojo.daedaluswallet.io` by its
own Worker, `daedalus-dojo-website`. It shares this repository's dependencies
with the main site and nothing else: `dojo/eleventy.config.js` reads `dojo/src`
and `dojo/static` and writes `_site-dojo`, and `dojo/wrangler.toml` serves that
directory.

```sh
npm run develop:dojo   # http://localhost:8081
npm run build:dojo
npm run preview:dojo   # local Workers runtime, after building
```

For Workers Builds, connect the second Worker to this repository with the
repository root as its root directory and:

- Build command: `npm run build:dojo`
- Deploy command: `npx wrangler@4.62.0 deploy --config dojo/wrangler.toml`
- Non-production branch command:
  `npx wrangler preview --config dojo/wrangler.toml`
- Build watch paths: include `dojo/*`, `package.json` and `package-lock.json`.
  The main Worker can exclude `dojo/*`.

The custom domain is added in the Cloudflare dashboard, as for the main site.

The site has five pages, Home, Download, Networks, Release notes and Help, and a
404 page. These hold what changes:

- `dojo/src/_data/downloads.js` names the manifest of the current build,
  `https://daedalus-downloads.se7enlabs.org/dojo/daedalus-latest-version.json`.
  The release tool writes it, and Home and Download read it in the browser on
  every view, so publishing a build needs no site deploy. HTTP 404 shows "No
  build has been published yet"; any other failure shows that the list could not
  be loaded. The file also holds the fingerprint of the OpenPGP key that signs
  the build's files and the address of its public key. When any file is signed,
  the Download page shows both and does not fetch the key.
- The release notes are published beside the manifest, so a release needs no
  site deploy either. `dojo/static/assets/releases.js` reads the index,
  `releases/index.json` in the manifest's directory, and the notes it names, and
  the Release notes page (`/releases/`) lists the releases newest first by
  version number and shows the notes of one. `/releases/?v=<version>` names the
  release; with no `v` the newest is shown, and a version the index does not
  list gets a plain "not found" line and the list. The index is:

  ```json
  {
    "releases": [
      {
        "version": "12.0.1",
        "date": "2026-12-21",
        "network": "Musashi",
        "tag": "dojo-12.0.1",
        "title": { "en": "Daedalus Dojo 12.0.1 for Musashi" },
        "notes": { "en": "releases/12.0.1/notes-en.md" }
      }
    ]
  }
  ```

  `version` is three numbers, `date` is a real UTC `YYYY-MM-DD` date, `network`
  is text of at most 64 characters, `tag` is the git tag (letters, digits, `.`,
  `_` and `-`, at most 64). `title` and `notes` map a language code to a value.
  `en` is required and the other languages are optional; the page uses the entry
  for its own language and otherwise the `en` entry, marked `lang="en"`. A title
  is text of at most 200 characters (UTF-16 code units, as JavaScript counts
  them). A `notes` value is a path relative to the manifest's directory, of at
  most 200 characters from letters, digits, `.`, `_`, `+`, `-` and `/`. That
  character set already refuses a scheme, a backslash, a query, a fragment, a
  percent-encoded segment and a space. The page also refuses a leading slash, an
  empty, `.` or `..` segment, and anything that does not resolve under that
  directory on that host. A notes file is UTF-8 Markdown (CommonMark, tables and
  strikethrough). Raw HTML in it appears as text, images are not made, only
  `https` links are made (each with `rel="noopener noreferrer"`) and headings
  are set one level lower than written. The page refuses an index or a notes
  file over 256 KB, uses an index only if every entry is valid, and asks for
  fresh copies on every view. HTTP 404 on the index, or an index that lists no
  release, shows "No release notes have been published yet"; any other failure
  to get the index or the notes, a notes file that is not UTF-8 included, shows
  that it could not be loaded, and an index that is not valid shows that the
  list could not be read. The page renders the notes with markdown-it's browser
  build, which the Dojo build copies from the installed package (the version
  `package-lock.json` pins) to `/assets/markdown-it.min.js`; only the Release
  notes page loads it. Notes never carry the signing key's fingerprint. The
  notes come from the downloads host, while the Download page takes the
  fingerprint from this repository's build, so a fingerprint in the notes would
  be a second source for it.

- The Download page links `/releases/?v=<version>`, with the version the
  manifest reports when all its files have one version of three numbers, and
  `/releases/` otherwise.
- `dojo/src/_data/networks.js` holds each network's facts and the date they were
  last checked. At a respin, read the facts again at the sources listed in the
  file, change what moved and set `checked`. The sentences about what a network
  tests and how often it is respun are in the catalogues, under `networks.<id>`
  in `dojo/content/global/`.

The site's text is in catalogues, one per language for what every page shares,
`dojo/content/global/global-<code>.md`, and one per page,
`dojo/content/pages/<page>/<page>-<code>.md`, for `index`, `download`,
`networks`, `releases`, `help` and `404`. A catalogue string is a whole
sentence, and a value filled in later is a named placeholder such as
`{version}`. To add a language, write that language's global catalogue and its
six page catalogues with the keys and placeholders of the English ones, and add
one entry to `dojo/src/_data/languages.js`: its code, its URL prefix
(`/<code>`), its Open Graph locale and its link preview picture, a file under
`dojo/static/`. Every page is then built under the prefix, and the language
switch and the `hreflang` links appear. No template or script changes. The
bundled fonts are Latin subsets, so a language in another script also needs a
`:lang()` rule in `dojo/static/assets/dojo.css` that names system fonts. The
site is built in English and Japanese; Japanese is served under `/ja/`.
`node --test dojo/test/i18n.test.js` checks that the keys and placeholders
match, and the build stops if a template leaves a placeholder without a value
(`dojo/markup.js`).

`dojo/static/assets/releases.js` writes the index's values as text and the notes
as the HTML markdown-it renders from them, which holds no raw HTML, image,
style, event handler or non-`https` link.

`dojo/static/assets/downloads.js` writes every manifest value as text and uses a
manifest only if every entry's URL is HTTPS under the manifest's directory, its
file name uses letters, digits, `.`, `_`, `+` and `-`, its SHA-256 is 64
hexadecimal digits, its name ends as its kind of file does, and its signature is
null or one complete armored signature block. It reads each file's size with a
`HEAD` request. Its unit tests and their fixtures are in `dojo/test/`, outside
the built site:

```sh
node --test dojo/test/downloads.test.js
node --test dojo/test/i18n.test.js
node --test dojo/test/markup.test.js
node --test dojo/test/releases.test.js
```

The site sets a content security policy in `dojo/static/_headers` that allows
same-origin scripts, images, styles and fonts, and connections to the downloads
host only, so a new kind of asset or host needs a matching entry there.
`npm run build:dojo` stops if `connect-src` does not name the manifest's origin.

## Nix builds

```sh
nix build .#default .#preview --no-link
```

The preview package uses `/daedalus/site` as its path prefix and the configured
preview download endpoint. Both packages include the Cloudflare headers and
redirects. `PATH_PREFIX` and `DOWNLOAD_ENDPOINT` remain available to npm builds;
Cloudflare Builds environment variables must be configured as build variables,
not Worker runtime bindings.
