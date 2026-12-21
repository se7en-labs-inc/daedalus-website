# Implementation plan

## Context and design

The Download page already reads its manifest from the downloads host in the
browser on every view. The release notes follow the same model: `releases.js`
fetches `releases/index.json` in the manifest's directory, with
`cache: no-store` and a timestamp query, and fetches the notes the chosen entry
names. `releases.njk` carries every state's text, so the script writes only
index values, dates and the rendered notes.

The notes are rendered with markdown-it, whose browser build the Dojo build
copies from `node_modules` to `/assets/markdown-it.min.js` (`VENDORED` in
`dojo/eleventy.config.js`). The version is the one `package-lock.json` pins, so
no file is committed twice and no dependency changes. The notes are parsed with
`DOMParser` and appended node by node.

`downloads.js` (data) derives the index address from the manifest's, so there is
one value.

## Research and tradeoffs

- A page per release at build time would need a site change for each release,
  which this feature exists to avoid.
- `script-src 'self'` already allows same-origin scripts, and `connect-src`
  already names the downloads host, so the policy is unchanged.

## Validation

Run `node --test dojo/test/*.test.js` and `npm run build:dojo`, and read the
built `/releases/` page.

## Constitution check

Pass: no dependency, runtime or lockfile change, no deployment and no account or
DNS change. The main site's output and Nix packages are unchanged.
