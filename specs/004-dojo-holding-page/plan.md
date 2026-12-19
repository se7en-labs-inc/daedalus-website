# Implementation plan

## Context and design

The main site is one Eleventy project: input `src`, output `_site`, served by
the `daedalus-website` Worker. The Dojo site is a second Eleventy project in the
same repository, so both share `package.json`, the lockfile and the flake.

`dojo/eleventy.config.js` reads `dojo/src`, copies `dojo/static` to the output
root and writes `_site-dojo`. `npm run build:dojo` selects it with `--config`;
`npm run build` is unchanged and reads only `src`. `dojo/wrangler.toml` names a
second Worker, `daedalus-dojo-website`, and points its assets at `_site-dojo`.
The path is relative to the configuration file.

The page is one template in a shared layout, with a 404 page in the same
layout. The stylesheet, three subset font files, the mark and the link preview
image are static files. Nothing is fetched from another origin, so the content
security policy can start from `default-src 'none'`.

Do not add npm dependencies or change the lock or the Nix dependency hash. Keep
Cloudflare account, domain and Git configuration outside this change.

## Research and tradeoffs

- One repository can serve several Workers, each with its own build settings
  and build watch paths:
  https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/ and
  https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/
- Static-only Workers support `_headers`, with nearest 404 lookup:
  https://developers.cloudflare.com/workers/static-assets/
- A Custom Domain creates the DNS record and the certificate for the hostname:
  https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- The configuration file sits under `dojo/`, not in the repository root, so
  that every Dojo file is in one directory. That is what a build watch path
  needs.
- Font files carry no content hash in their names, so they get the one-week
  cache the main site gives images, not an immutable one.

## Validation

Run `npm ci`, both builds, the Wrangler deploy dry-run for the Dojo
configuration and local Workers HTTP checks. Check the page, the 404 body and
status for a flat and a nested unknown path, the `/index.html` redirect, every
static file's content type and cache header, and the security headers. Confirm
that `_site` holds no Dojo file. Build the Nix default and preview packages.

## Constitution check

Pass: no new service beyond the second static Worker this feature specifies,
no dependency or runtime upgrade, no deployment and no account or DNS change.
The main site's routes, English and Japanese, and its Nix packages are
unchanged. No data model or API contracts are needed for a static page.
