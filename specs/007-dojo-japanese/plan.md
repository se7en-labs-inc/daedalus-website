# Implementation plan

## Context and design

The Dojo site already generates every page once per entry of
`dojo/src/_data/languages.js`, so Japanese is one entry there and one catalogue
set under `dojo/content/`. The language switch and alternates follow from the
list. The scripts already take their language and strings from the page.

Three things go beyond the catalogues:

- The link preview picture holds text, so each language entry names its own
  (`image`), and `_headers` gives `/og-ja.png` the cache rule of `/og.png`.
- A `:lang(ja)` rule in `dojo.css` names Japanese system fonts and breaks
  headings between phrases where the browser can.
- At narrow widths the language switch takes its own row without the rule that
  sets it off beside the page links.

## Validation

Run `node --test dojo/test/*.test.js`, `npm run build:dojo` and `npm run build`,
and view the built pages in headless Chrome.

## Constitution check

Pass: the main site and its Nix packages are unchanged, with no dependency,
runtime or lockfile change, no deployment and no account or DNS change.
