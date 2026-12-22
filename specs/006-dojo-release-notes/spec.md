# Feature specification: Daedalus Dojo release notes

Branch: `ad/dojo-release-notes`. Created: 2026-12-21. Status: Approved for
implementation by maintainer request. Base: `master` at `bb841e1`.

## User scenarios and acceptance

### US1: Read what a build contains (P1)

As a tester I can read the notes of a Daedalus Dojo build. Given a published
index, when `/releases/` opens, then the page lists the releases newest first by
version number with version, date and network, and shows the notes of the
newest. Given `/releases/?v=<version>` for a listed version, then the page shows
that release's title, version, date, network, tag and notes. Given a version the
index does not list, then the page says there are no notes for it and still
lists the releases. Given a language the entry has no title or notes for, then
the English entry is shown and marked `lang="en"`.

### US2: Publish notes without changing the site (P1)

As a maintainer I publish a build's notes by writing two files to the downloads
host, and the site needs no change or deploy. Given a new index, when the page
loads, then it reads the index and the notes afresh.

### US3: Know why nothing is shown (P2)

Given no index (HTTP 404) or an index that lists no release, the page says no
release notes have been published yet. Given an index or notes that cannot be
reached, or that are over 256 KB or not UTF-8, it says they could not be loaded.
Given an index with any invalid entry, it says the list could not be read.

### US4: Reach the notes from the Download page (P2)

Given the Download page, then a link leads to `/releases/`, and to
`/releases/?v=<version>` once the manifest reports one version of three numbers.

## Requirements

- FR-001: Add the static page `/releases/` with a header link, built once per
  language, whose script reads `releases/index.json` in the manifest's directory
  and the notes files it names. The format is described in `README.md`.
- FR-002: Refuse a notes path outside the manifest's directory on the downloads
  host, an index or notes file over 256 KB, and an index with any invalid entry.
- FR-003: Render the notes with markdown-it's browser build, copied from the
  installed package. Raw HTML appears as text, no image is made, only `https`
  links are made with `rel="noopener noreferrer"`, and headings are set one
  level lower than written. Write index values as text.
- FR-004: Keep the content security policy unchanged. No script from another
  origin and no inline script or style.
- FR-005: Keep the page's strings in the language catalogues, English only.

## Edge cases and assumptions

Release notes never carry the signing key's fingerprint, which the Download page
takes from the build. The notes and the index are written by the release
process; this feature adds no publishing step to the repository.

## Success criteria

The unit and page tests pass, the Dojo build passes, and the formatter reports
no change. The built page loads only its own scripts.
