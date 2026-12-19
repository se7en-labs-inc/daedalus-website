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
`/sw.js` `no-cache`. HTML uses Workers' default browser revalidation policy;
CSS and JS are linked with a content hash in the query string. `static/sw.js`
removes the service worker the retired Gatsby site installed in visitors'
browsers and must stay deployed. Missing
URLs return the nearest `404.html`, including the Japanese page under `/ja/`.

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
The site sets a content security policy in `dojo/static/_headers` that allows
only same-origin images, styles and fonts, so a new kind of asset needs a
matching entry there.

## Nix builds

```sh
nix build .#default .#preview --no-link
```

The preview package uses `/daedalus/site` as its path prefix and the configured
preview download endpoint. Both packages include the Cloudflare headers and
redirects. `PATH_PREFIX` and `DOWNLOAD_ENDPOINT` remain available to npm builds;
Cloudflare Builds environment variables must be configured as build variables,
not Worker runtime bindings.
