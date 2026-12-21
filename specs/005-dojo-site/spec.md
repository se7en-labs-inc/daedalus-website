# Feature specification: Daedalus Dojo site

Branch: `ad/dojo-site`. Created: 2026-12-20. Status: Approved for implementation
by maintainer request. Base: `master` at `5354b33`.

## User scenarios and acceptance

### US1: Download the current build (P1)

As a tester I can download every file of the current Daedalus Dojo build and
check it. Given a published manifest, when the Download page opens, then each
file appears under its operating system with its name, size, SHA-256 and
signature state, a download link and the command that checks the file on that
operating system. Given a file whose signature is null, then the page says the
file is not signed and that its SHA-256 confirms only that a download is
complete. Given a file with a valid signature block, then the page offers it as
a download of the file's detached OpenPGP signature. Given a missing manifest,
when the page opens, then it says that no build has been published yet and shows
no file. Given a manifest that cannot be fetched or read, then it says the list
could not be loaded and shows no file.

### US2: See the build and its network from the home page (P1)

As a visitor to `dojo.daedaluswallet.io` I see what Daedalus Dojo is, the
version of the current build, the network it is for and one download button per
file. The page says "Test ada only". The three manifest states behave as in US1.

### US3: Find a network's facts (P2)

As a tester I can read, for each network the build carries, what it tests, its
network magic, the date its current chain started, and links to its faucet, its
explorer and its operations page, with the date those facts were last checked.

### US4: Know where to report and ask (P2)

As a tester I can find where to report a defect and where to ask anything else.

### US5: Make no request the policy does not name (P1)

Given any page, when it loads, then it requests only its own origin, and the
download pages also the downloads host. No analytics, cookies or third-party
fonts.

## Requirements

- FR-001: Home, Download, Networks and Help pages and the 404 page share one
  layout with a header that links the four pages and a footer that says
  "Maintained by Se7en Labs".
- FR-002: The manifest address is set in one data file. The download script
  fetches it on every view with a cache-busting query, and treats HTTP 404 as
  "no build published" and any other failure as "could not be loaded".
- FR-003: The script reads the manifest format the release tool writes
  (`platforms.windows.exe`, `platforms.macos.{aarch64,x86_64}`,
  `platforms.linux.{deb,rpm,arch,bin}`). It writes every manifest value as text,
  never as markup. It rejects the whole manifest if any entry has a URL that is
  not HTTPS under the manifest's own directory on the downloads host, a file
  name outside letters, digits, `.`, `_`, `+` and `-`, a file name whose ending
  does not match its kind of file (`.exe`, `.pkg` with `aarch64-darwin` or
  `x86_64-darwin`, `.deb`, `.rpm`, `.pkg.tar.zst`, `.bin`), a SHA-256 that is
  not 64 hexadecimal digits, or a signature that is neither null nor one
  complete ASCII-armored OpenPGP signature block: the begin line, optional
  `Key: value` header lines, a blank line, base64 lines of at most 76
  characters, an optional checksum line and the end line, with LF or CRLF line
  ends, nothing before or after, and at most 8,192 characters.
- FR-004: Each file's size is read from a `HEAD` request to its URL. When the
  size cannot be read, the page says so.
- FR-005: Every page that offers a download says "Test ada only".
- FR-006: Network facts live in one data file under `dojo/`, with the date they
  were last checked, which the Networks page prints.
- FR-007: The content security policy starts from `default-src 'none'` and adds
  `script-src 'self'` and `connect-src` for the downloads host only. No inline
  script or style. The Dojo build fails if the policy does not name the
  manifest's origin.
- FR-008: The main site's build output is unchanged and contains no Dojo file.
  Dependencies and the lockfile are unchanged.
- FR-009: Every string a reader sees is in a catalogue, one file per language
  for what every page shares and one per page, under `dojo/content/`. This
  covers page text, titles, descriptions, Open Graph text, `alt` and
  `aria-label` text, and every string the download script writes. A catalogue
  string is a whole sentence; a value inserted into it (a version, a file name,
  a network name, a size, a date) is a named placeholder such as `{version}`,
  and one helper fills it, so a translation can reorder words. A sentence that
  contains a link holds a placeholder for the link and has a separate entry for
  the link's text. Names (Daedalus, Daedalus Dojo, Musashi Dojo, Cardano, Leios,
  Se7en Labs), file names, hashes, URLs, versions and technical tokens such as
  SHA-256 and OpenPGP are not translated.
- FR-010: The languages are a list in `dojo/src/_data/languages.js`: a code, the
  URL prefix (empty for the language served at the root) and the Open Graph
  locale. Each page has one template, generated once per language from that
  list, so English keeps its addresses and another language appears under its
  prefix, including its own `404.html`.
- FR-011: `<html lang>` and `og:locale` follow the page's language. The
  `hreflang` alternates and the language switch in the header are written only
  when the list has more than one language. The download script takes its
  language and strings from `data-*` attributes on its root element, and writes
  sizes and lists as that language writes them. Manifest values are still
  written as text.
- FR-012: Adding a language is one set of catalogue files and one entry in the
  list, with no change to a template, the script or the stylesheet. Every
  language has the keys of the first one and, per key, the same placeholders.
  Text must not clip or overflow when a string is half again as long.

## Edge cases and assumptions

A manifest may hold any subset of the seven files; the page lists the ones it
holds, grouped by operating system. Platform keys outside the release tool's
format are ignored. When files carry different versions, each file shows its
own. A file with a signature offers it, built from the manifest's text, as a
download described as a detached OpenPGP signature for that file. The page does
not verify the signature. When any file is signed, it names the OpenPGP key by
its fingerprint and links the address the public key is published at; both are
set in `dojo/src/_data/downloads.js` and the page does not fetch the key. Where
a file has no signature the page says so, and says that a SHA-256 only lets the
reader confirm that a download is complete, not who built the file. Without
JavaScript the download pages say that the list needs it. The link preview image
is one file shared by every language. Test fixtures live under `dojo/test/` and
are not part of the built site.

## Success criteria

Clean installation passes with the unchanged lockfile. Both builds pass; the
main site's output is byte-identical to `master`'s. The Wrangler dry-run accepts
the Dojo configuration. Local HTTP checks on a Workers runtime cover every page,
the 404 page, content types and the cache and security headers. In a browser,
the download pages render the expected state for an unsigned manifest, a
manifest with a signed file, and a missing manifest, with no content security
policy violation.
