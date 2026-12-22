# Validation

Validated 2026-12-22 on x86_64-linux with Node 24.22.1, Wrangler 4.62.0 and
Google Chrome headless, on `master` commit `bde6e8e` plus this change.

## Completed checks

- `npm ci` with the unchanged lockfile: passed, with the engine warning for
  Node 24.
- `node --test dojo/test/*.test.js`: 221 tests passed.
- `npm run build:dojo`: passed; 12 pages, six per language.
- `npm run build`: the main site's output is identical to the build of
  `bde6e8e`.
- Wrangler `dev --config dojo/wrangler.toml`: the English home page and the
  Japanese home, Download, Networks, Release notes and Help pages return 200
  with the security headers; `/ja`, `/ja/help` and `/ja/index.html` redirect
  with 307; `/ja/nothing` returns the Japanese 404 page and `/nothing` the
  English one; `/og-ja.png` has the one-week cache header.
- Headless Chrome, with the site and the downloads host answered from local
  files and test data: the six Japanese pages at widths of 1280, 375 and 320
  pixels, and Download and Release notes in the failed state, have no horizontal
  overflow and no content security policy violation. Chrome ran under WSL and
  was given the Windows fonts, so Japanese glyphs were drawn with Yu Gothic.

## Limits

The Nix packages were not built. Japanese fonts of macOS, Linux, Android and iOS
were not tested. No deployment was performed.
