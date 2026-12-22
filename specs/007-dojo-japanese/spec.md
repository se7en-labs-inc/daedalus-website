# Feature specification: Japanese edition of the Daedalus Dojo site

Branch: `ad/dojo-site-ja`. Created: 2026-12-22. Status: Approved for
implementation by maintainer request. Base: `master` at `bde6e8e`.

## User scenarios and acceptance

### US1: Read the site in Japanese (P1)

As a Japanese reader I can read every page under `/ja/` in Japanese. Given any
Dojo page, when its `/ja/` address is requested, then the page text, title,
description and link preview picture are Japanese, apart from names, file names,
hashes, addresses and titles or notes that exist only in English. What the page
scripts write (the build line, file labels, sizes and dates) follows the page's
language.

### US2: Change language (P1)

As a reader I can switch between English and Japanese from any page and stay on
the same page. The switch on a 404 page leads to each language's home page.

## Requirements

- FR-001: Every page and the 404 page exist at their English addresses and under
  `/ja/`. English addresses do not change.
- FR-002: Each page sets `lang` and `og:locale` to its language, names itself as
  canonical and names both languages and `x-default` (English) as alternates.
  The 404 pages have no canonical or alternate links.
- FR-003: Every catalogue key has a Japanese string with the same placeholders.
  The tests fail when a key is missing.
- FR-004: Release titles and notes are shown in the language the index gives
  them in. Where the index has English only, they are shown in English and
  marked `lang="en"`.
- FR-005: Japanese text is drawn by named system fonts, since the bundled Noto
  Sans files are Latin subsets. No font is fetched from another origin.
- FR-006: The Japanese pages name `/og-ja.png`, a 1200 by 630 picture with the
  art of `/og.png` and Japanese text.
- FR-007: No page scrolls sideways at 320 pixels of width.

## Success criteria

The Dojo tests and build pass, the main site's build output is unchanged, and
headless Chrome shows the Japanese pages at desktop and phone widths.
