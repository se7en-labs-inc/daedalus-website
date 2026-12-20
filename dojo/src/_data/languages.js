// The languages the site is built in. Each entry makes every page exist once
// under its URL prefix: `prefix` is empty for the language served at the root
// and `/<code>` for the others, and `locale` is the Open Graph locale. The
// first entry is the default, the one the `x-default` alternate names.
//
// Adding a language is one entry here and one catalogue set under
// dojo/content/, global/global-<code>.md and pages/<page>/<page>-<code>.md for
// each page. The language switch and the hreflang alternates appear in every
// page's markup once this list has more than one entry.
module.exports = [{ code: 'en', prefix: '', locale: 'en_US' }]
