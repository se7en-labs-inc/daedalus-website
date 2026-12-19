# Tasks: Daedalus Dojo holding page

Dependencies: T001 precedes implementation; T002 to T004 precede T005; T005
precedes T006.

- [x] T001 Specify scope and plan in `spec.md` and `plan.md`.
- [x] T002 [US2] Add `dojo/eleventy.config.js`, `dojo/wrangler.toml`, the
      `build:dojo`, `develop:dojo`, `preview:dojo` and `deploy:dojo` scripts in
      `package.json`, and the `_site-dojo` ignore.
- [x] T003 [US1] Add the layout, the page and the 404 page under `dojo/src`,
      and the stylesheet, fonts, mark, link preview image and icons under
      `dojo/static`.
- [x] T004 [US3] Add `dojo/static/_headers` with the security and cache
      headers.
- [x] T005 [US1] [US2] [US3] Validate clean install, both builds, the Wrangler
      dry-run and local HTTP behavior.
- [x] T006 Document the Dojo site in `README.md`; record results in
      `validation.md`; inspect the final diff.
- [ ] T007 [US2] Validate the Nix default and preview packages.
