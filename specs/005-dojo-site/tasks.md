# Tasks: Daedalus Dojo site

Dependencies: T001 precedes implementation; T002 to T005 precede T006; T006
precedes T007.

- [x] T001 Specify scope and plan in `spec.md` and `plan.md`.
- [x] T002 [US5] Add `dojo/src/_data/downloads.js`, add `script-src` and
      `connect-src` to `dojo/static/_headers`, and stop the Dojo build when the
      policy does not name the manifest's origin.
- [x] T003 [US1] [US2] Add `dojo/static/assets/downloads.js`, the Home and
      Download pages, and unit tests with unsigned and signed fixtures in
      `dojo/test/`.
- [x] T004 [US3] Read Musashi Dojo's facts at their sources, record them with
      the date checked in `dojo/src/_data/networks.js`, and add the Networks
      page.
- [x] T005 [US4] Add the Help page; give every page the shared header and
      footer; extend the stylesheet; replace the link preview image's "Coming
      Soon" line.
- [x] T006 [US1] [US2] [US3] [US4] [US5] Validate clean install, both builds,
      the unit tests, the Wrangler dry-run, local HTTP behavior and the browser
      scenarios; take desktop and phone screenshots.
- [x] T007 Document the Dojo site in `README.md`; record results in
      `validation.md`; inspect the final diff.
- [x] T008 [US1] [US2] [US3] [US4] Move the site's text into per-language
      catalogues under `dojo/content/`, add `dojo/src/_data/languages.js` and
      `dojo/src/_data/i18n.js`, generate each page once per language, give the
      download script its strings and language through `data-*` attributes, and
      add `dojo/test/i18n.test.js`. Document adding a language in `README.md`.
