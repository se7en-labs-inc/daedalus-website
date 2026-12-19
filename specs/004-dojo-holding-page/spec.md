# Feature specification: Daedalus Dojo holding page

Branch: `ad/dojo-holding-page`. Created: 2026-12-19. Status: Approved for
implementation by maintainer request. Base: `master` at `d9e22d0`.

## User scenarios and acceptance

### US1: Serve a holding page for Daedalus Dojo (P1)

As a visitor to `dojo.daedaluswallet.io` I see a page that names Daedalus Dojo,
says it is coming soon and states that it is a developer preview for test ada
only. Given the built site, when the root is requested, then the page returns
HTTP 200 and its stylesheet, fonts and images come from the same origin. Given
an unknown path, when requested, then the Dojo 404 page returns with HTTP 404.

### US2: Build and deploy independently of the main site (P1)

As a maintainer I can build and deploy the Dojo site without building or
changing the main site. Given a clean checkout, when `npm run build:dojo` runs,
then `_site-dojo` holds the Dojo site and `_site` is not written. Given
`npm run build`, when it runs, then `_site` holds the main site and no Dojo
file. Given the Dojo Wrangler configuration, when Wrangler packages the output,
then it is accepted without application server code.

### US3: Make no third-party request (P2)

Given the page, when it loads, then every request goes to its own origin. Given
any response, when its headers are read, then framing is forbidden and content
is restricted to same-origin images, styles and fonts.

## Requirements

- FR-001: Add a second Eleventy project under `dojo/` with its own
  configuration file, its own input and the output directory `_site-dojo`.
- FR-002: Add `dojo/wrangler.toml` for a separate static-assets Worker named
  `daedalus-dojo-website`, with the main Worker's trailing-slash and 404
  handling. No DNS or account change.
- FR-003: The page carries the product name, "Coming Soon", one paragraph
  saying what Daedalus Dojo is, "Developer preview. Test ada only." and
  "Maintained by Se7en Labs" with a link to the main site. English only.
- FR-004: Self-host three Noto Sans weights as Latin subsets, with their
  license. No analytics, no cookies and no script.
- FR-005: Send frame protection, `nosniff`, a referrer policy and a content
  security policy. Fonts and images cache for one week. HTML and the
  stylesheet revalidate, and the stylesheet's URL carries a content hash.
- FR-006: Preserve npm dependencies, the lockfile, the Nix dependency hash and
  the main site's build output.
- FR-007: Document the Dojo build, preview and deploy commands and the Workers
  Builds settings for the second Worker.

## Edge cases and assumptions

A maintainer creates the Worker, its Git connection and the
`dojo.daedaluswallet.io` custom domain in the Cloudflare dashboard, as for the
main site. Paths that exist only on the main site, such as `/download/`, return
the Dojo 404 page. The mark is a raster image with a text alternative on the
page and an empty one on the 404 page, where it is decoration. The link preview
image is referenced by its absolute production URL.

## Success criteria

Clean installation passes with the unchanged lockfile. Both builds pass and
neither writes into the other's output. The Wrangler dry-run accepts the Dojo
configuration. Local HTTP checks on a Workers runtime cover the page, the 404
page, the redirect from `/index.html`, and the cache and security headers. The
Nix default and preview packages build.
