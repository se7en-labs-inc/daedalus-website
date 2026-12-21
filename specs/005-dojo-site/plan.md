# Implementation plan

## Context and design

The Dojo site is the second Eleventy project in `dojo/` (feature 004). This
feature replaces its single page with four pages in one layout and adds a
download script, two data files and unit tests. Everything stays under `dojo/`,
which is the Dojo Worker's build watch path; nothing outside it changes except
`README.md`, one exclude in `perSystem/formatter.nix` that keeps the formatter
off the catalogues under `dojo/content/`, as it is kept off the main site's
under `resources/`, and these documents.

Data. `dojo/src/_data/downloads.js` names the manifest,
`https://daedalus-downloads.se7enlabs.org/dojo/daedalus-latest-version.json`.
The release tool writes it, so publishing a build needs no site deploy.
`dojo/src/_data/networks.js` holds the facts that change when a network is
respun, and the date they were checked; it is the only data file edited at a
respin. The sentences about what a network tests and how often it is respun are
in the catalogues.

Script. `dojo/static/assets/downloads.js` is one classic script, loaded with
`defer` on Home and Download. It fetches the manifest, validates every entry
(FR-003), and fills the page through `textContent` and DOM nodes. Page text
lives in the catalogues: the script shows the element for the current state
(`loading`, `none`, `failed`, `ready`) and fills `<template>` elements with file
values. Each request has a 15 second timeout, after which the page shows the
failed state or, for a file's size, the catalogue's "Not available" text. Where
`AbortController` does not exist the request has no timeout. Any error while the
page is written also shows the failed state, so the page never stays on
"Reading". The script needs neither `Object.hasOwn` nor `Intl.ListFormat`. The
same file exports its pure functions to Node for the unit tests in `dojo/test/`,
which run with `node --test dojo/test/downloads.test.js` and need no dependency.

Sizes. The manifest has no size field, so the Download page sends one `HEAD`
request per file. The downloads host answers CORS for `GET` and `HEAD` from any
origin, and `Content-Length` is a CORS-safelisted response header.

Languages. The site's text is in catalogues,
`dojo/content/global/global-<code>.md` and
`dojo/content/pages/<page>/<page>-<code>.md`, read by `dojo/src/_data/i18n.js`
in the shape of the main site's. Each page template is paginated over
`dojo/src/_data/languages.js`, with the permalink built from the language's URL
prefix. Strings are whole sentences with named placeholders, filled by `format`
in the script and, in the build, by `dojo/markup.js`, which escapes the sentence
and stops the build for a placeholder given no value; a sentence with a link
carries a `{link}` placeholder and the link's text is its own entry. The
download script reads its strings and language from `data-*` attributes on its
root element and builds what it writes in view functions that tests call.
`dojo/test/i18n.test.js` checks that languages have the same keys and
placeholders, and builds a copy of `dojo/` with a marker language to show that
every string a page or the script writes comes from a catalogue.
`dojo/test/markup.test.js` checks the escaping and the placeholder rule of
`dojo/markup.js`.

Look. The layout keeps the holding page's paper ground, ink and seal colors and
self-hosted Noto Sans. The home page keeps the large mark and its side columns;
the other pages use the mark small in the header. "Test ada only" is set as a
red stamp. The network magic is shown as a red seal.

Security. `_headers` adds `script-src 'self'` and
`connect-src https://daedalus-downloads.se7enlabs.org` to the holding page's
policy. `dojo/eleventy.config.js` stops the build if that policy does not name
the manifest's origin, so the two settings cannot drift apart. Signature files
are offered through a `blob:` URL on a link, which the policy does not govern.
When at least one file is signed, the Download page names the signing key by
fingerprint and links the public key; the page never fetches it.

## Research and tradeoffs

- The release tool writes `platforms.<os>.<format>` entries with `version`,
  `URL`, `hash`, `SHA256` and `signature`, and `signature` is null when no
  `.asc` file exists (`release-cli/src/version_json.rs` in the Daedalus
  repository).
- The main site's download script reads the same format. The Dojo script is a
  separate renderer under `dojo/`: it writes every value as text, accepts only
  HTTPS URLs under the manifest's directory, reads sizes, states when a file is
  unsigned, and leaves the main site's output unchanged.
- Rejecting the whole manifest when one entry fails validation keeps the page
  from presenting part of a build as the build.
- `Content-Length` is readable from a cross-origin response without
  `Access-Control-Expose-Headers`:
  https://fetch.spec.whatwg.org/#cors-safelisted-response-header-name
- Musashi Dojo's facts were read on 2026-12-20 from the network's page in the
  Cardano Operations Book (https://book.play.dev.cardano.org/adv-musashi.html),
  the `testnet/` directory of `input-output-hk/ouroboros-leios` on `main` at
  `27df61a`, the Leios testnet guide
  (https://leios.cardano-scaling.org/docs/testnet/getting-started/) and
  https://www.musashi.network/.

## Validation

Run `npm ci`, both builds, the three unit test files in `dojo/test/` and the
Wrangler deploy dry-run. Compare the main site's output with `master`'s file by
file. On the local Workers runtime, check every page, the 404 page, the
redirects from `/index.html` and from paths without a trailing slash, content
types, and the cache and security headers. In headless Chrome, with the
downloads hostname mapped to a local HTTPS server, load Home and Download
against an unsigned fixture, a fixture with a signed file, and no manifest, and
record the rendered state and any console or policy error. Take desktop and
phone screenshots of every page.

## Constitution check

Pass: no new service, dependency or runtime upgrade, no deployment and no
account or DNS change. The main site's routes, English and Japanese, and its
output are unchanged.
