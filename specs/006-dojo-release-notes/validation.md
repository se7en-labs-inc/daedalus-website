# Validation

Validated 2026-12-21 on x86_64-linux with Node 24.22.1. Branch
`ad/dojo-release-notes` starts at `master` commit `bb841e1`.

## Completed checks

- `node --test dojo/test/*.test.js`: passed. The release notes tests cover the
  notes path rule, index validation, ordering by version number, language
  fallback, each page state, the 256 KB limits, raw HTML, links, images and
  attributes in hostile notes, the page's markup and scripts, and the content
  security policy rules.
- `npm run build:dojo`: passed; the built `/releases/` page loads only
  `/assets/markdown-it.min.js` and `/assets/releases.js`, and no other page
  loads them.
- `prettier --check` over the changed files: passed.

## Limits

The page was not run in a browser. No deployment or remote build was tested.
