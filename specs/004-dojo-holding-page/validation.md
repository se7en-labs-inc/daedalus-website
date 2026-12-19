# Validation

Validated 2026-12-19 on x86_64-linux with Node 24.22.1 and npm from the host,
and Wrangler 4.62.0 through `npx`, the version the flake pins. Branch
`ad/dojo-holding-page` starts at `master` commit `d9e22d0`.

## Completed checks

- `npm ci`: passed with the unchanged master lockfile, 124 installed packages.
- `npm run build`: passed; Eleventy 3.1.7 wrote 12 pages and copied 39 files
  to `_site`. No file under `_site` comes from `dojo/`.
- `npm run build:dojo`: passed; Eleventy 3.1.7 wrote 2 pages and copied 10
  files to `_site-dojo`.
- `npx wrangler@4.62.0 deploy --dry-run --config dojo/wrangler.toml`: passed.
  No upload or deployment was performed. That version warns about the
  `previews` table, as it does for the main configuration.
- `npx wrangler@4.62.0 dev --config dojo/wrangler.toml --ip 127.0.0.1 --port
  8792`: all 13 HTTP scenarios on the local Workers runtime passed:
  - `/` returns 200 as `text/html` with `X-Frame-Options: DENY`,
    `X-Content-Type-Options: nosniff`, the referrer policy, the content
    security policy and `Cache-Control: public, max-age=0, must-revalidate`.
    The body equals `_site-dojo/index.html`.
  - `/index.html` redirects to `/` with HTTP 307.
  - `/nothing-here`, `/nested/missing/` and `/download/` return HTTP 404 with
    the Dojo 404 page; the first body equals `_site-dojo/404.html`, and the
    response carries frame protection.
  - `/assets/dojo.css` returns `text/css` and revalidates.
  - The mark, one font file, the license file, the link preview image and
    both icons return their content types with
    `Cache-Control: public, max-age=604800`.
  - `/_headers` is not served and returns 404.
- The page was rendered in headless Chrome at 1440 by 1000 and 390 by 844
  pixels. At the narrow width the two side columns are hidden and nothing
  overflows.
- `nix build .#default .#preview --no-link`: both packages built on
  x86_64-linux. Each output holds the 12 pages and 39 copied files of the
  main site, with `_redirects` equal to `static/_redirects`, and no file from
  `dojo/`.
- `git diff --check` passed. The dependency lockfile, flake inputs and npm
  dependency hash are unchanged.

## Limits

No Cloudflare account configuration, DNS, authenticated deployment or remote
build was tested.
