# Validation

Validated 2026-12-20 on x86_64-linux with Node 24.22.1 and npm 11.19.1 from the
host, Wrangler 4.62.0 through `npx`, the version the flake pins, and Google
Chrome 158 headless. Branch `ad/dojo-site` starts at `master` commit `5354b33`.

## Completed checks

- `package.json`, `package-lock.json`, `flake.nix` and `flake.lock` are the same
  as in `5354b33`; the installed packages are the ones the lockfile names.
- `npm run build`: passed; Eleventy 3.1.7 wrote 12 pages and copied 39 files to
  `_site`. All 51 output files have the same SHA-256 as the build of `5354b33`,
  and none contains the word "dojo".
- `npm run build:dojo`: passed; 5 pages and 11 copied files in `_site-dojo`.
  With `connect-src` removed from `dojo/static/_headers`, the build stops with
  `connect-src must name https://daedalus-downloads.se7enlabs.org`.
- `node --test dojo/test/downloads.test.js`: 92 tests passed. They cover page
  order, a signed and an unsigned file, a missing signature field, the entry
  faults that reject a manifest, files outside the manifest directory, the file
  name each kind of file requires, the signature block rule (a complete block
  with LF and with CRLF line ends, and a block with only a header, a missing end
  line, markup, an oversized body or surrounding text), the state for each kind
  of response (404, other statuses, invalid JSON, a network error, a good
  manifest), a manifest request or a size request that takes longer than its
  timeout, a request that stops its timer once answered, a browser without
  `AbortController`, text-only writing into the page, manifests with no usable
  platform, size formatting, a file name of 255 and of 256 characters, and the
  page's state when `Object.hasOwn`, `Intl.ListFormat` or `AbortController` is
  missing or a view function throws (ready in the first three cases, failed in
  the last, and never left on "Reading").
- `npx wrangler@4.62.0 deploy --dry-run --config dojo/wrangler.toml`: passed. No
  upload or deployment was performed. That version warns about the `previews`
  table, as before.
- Wrangler 4.62.0 `dev --config dojo/wrangler.toml` on 127.0.0.1, serving the
  `_site-dojo` that `npm run build:dojo` wrote from this tree: all 25 HTTP
  scenarios on the local Workers runtime passed:
  - `/`, `/download/`, `/networks/` and `/help/` return 200 as `text/html` with
    `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, the referrer
    policy, the content security policy and
    `Cache-Control: public, max-age=0, must-revalidate`. Each body equals its
    file in `_site-dojo`.
  - `/index.html`, `/download/index.html`, `/download`, `/networks` and `/help`
    redirect with HTTP 307 to the page's address with a trailing slash.
  - `/nothing-here`, `/nested/missing/`, `/_headers`, `/assets/missing.js`,
    `/test/fixtures/unsigned.json` and `/dojo/test/fixtures/unsigned.json`
    return HTTP 404 with the Dojo 404 page and frame protection.
  - `/assets/dojo.css` (`text/css`) and `/assets/downloads.js`
    (`text/javascript`) revalidate and carry the security headers.
  - The mark, the three fonts, the font license, the link preview image and both
    icons return their content types with
    `Cache-Control: public, max-age=604800`.
- Browser scenarios: headless Chrome loaded the pages from the same local
  Workers runtime, with `daedalus-downloads.se7enlabs.org` mapped to a local
  HTTPS server that served the fixtures, answered `HEAD` with fixed sizes, and
  sent `Access-Control-Allow-Origin: *`. All 26 scenarios passed, with no
  content security policy violation and no request to any host other than the
  site and the downloads host:
  - Unsigned fixture (Windows and four Linux files): Home shows version 99.0.0
    and five buttons; Download lists the five files under Windows and Linux with
    sizes from `HEAD`, "Not signed" on each and "This build is not signed" with
    the statement that a file's SHA-256 only confirms that a download is
    complete, and no line naming the signing key.
  - Signed fixture (a signed Windows file, an unsigned Apple Silicon file and
    four unsigned Linux files): Home shows six buttons; Download lists six files
    under Windows, macOS and Linux, offers "Download the detached OpenPGP
    signature for this file" for the Windows file and shows the statement for
    files marked Not signed. The link saved
    `daedalus-99.0.0-1-dojo-0000000-x86_64-windows.exe.asc` with the fixture's
    signature text. The page shows the signing key line with the exact
    fingerprint and a link to the public key.
  - Missing manifest (HTTP 404): Home and Download say "No build has been
    published yet." and show no file.
  - HTTP 500, and a manifest with one file on another host: Home and Download
    say the build or the list could not be loaded and show no file.
  - Networks, Help and the 404 page make no request to the downloads host.
  - Home, Download, Networks, Help and the 404 page do not scroll horizontally
    at 390 pixels wide.
  - With `Object.hasOwn`, `Intl.ListFormat` or `AbortController` deleted before
    the page loads, Home and Download show the signed fixture's build with
    `aria-busy` false and no console message.
  - A manifest request that never answers, and a manifest body that never
    arrives, leave Home and Download on "Reading" at 5 seconds and in the failed
    state, with `aria-busy` false and no file, within 25 seconds.
  - A `HEAD` request that never answers leaves the reading text in the six size
    cells at 3 seconds and "Not available" at 17 seconds.
  - A manifest that answers after 20 seconds does not replace the failed state
    on Home.
- The three check commands were run against a sample file: Windows PowerShell
  5.1 prints `True` for a matching SHA-256, in either case, and `False`
  otherwise; `env LC_ALL=C sha256sum --check` and `shasum -a 256 --check` print
  `<file>: OK` or `<file>: FAILED`. The Linux command sets `LC_ALL=C` because
  GNU `sha256sum` prints those two words through gettext, so in a translated
  locale it prints them in that language. `shasum` is a Perl script that prints
  them as literals, and PowerShell writes the Boolean as `True` or `False` in
  every culture, so the Windows and macOS commands need no such setting.
- Every link on the Networks and Help pages returned HTTP 200 on 2026-12-20. The
  bug report form redirects to GitHub's sign-in page when not signed in.
- `git diff --check` passed.

## Text in catalogues

- `node --test dojo/test/i18n.test.js`: 19 tests passed. They compare every
  language's catalogue keys and placeholders with the first language's, build a
  copy of `dojo/` with a second language whose every string is a marker and
  check that its pages and every string the download script writes, in each
  state, are marker strings apart from the untranslated names, and check the
  addresses, `lang`, alternates and language switch with one and two languages.
  A placeholder left unfilled in a page's text fails the marker check, and the
  language switch of the 404 page leads to each language's home page. The status
  lines of Home and Download sit in one live region on a container inside the
  section, each hidden until the script shows it, with the build line once, in
  the ready state, and the Linux check command runs `sha256sum` through `env`.
- `node --test dojo/test/markup.test.js`: 13 tests passed. They cover the
  escaping of a catalogue sentence, of a plain value and of link text, the three
  kinds of value a template may pass as markup, and that a placeholder given no
  value, or a value of `undefined` or `null`, stops the build and names the
  placeholder, and that an object that is not a link, code or markup stops it.
- `--seal` is `#cf3222` and `--seal-text` is `#be2e1f`. Text in `--seal-text` on
  the paper gradient has a contrast ratio of 5.45 to 4.52. Paper-colored text on
  `--seal` has 4.75.
