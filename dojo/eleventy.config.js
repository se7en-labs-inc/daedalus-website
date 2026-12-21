const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const downloads = require('./src/_data/downloads.js')
const { fill, fillHtml } = require('./markup.js')

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

// The download script fetches the manifest from another origin, so the
// content security policy must allow it. Stop the build rather than publish a
// page whose download list the browser would block.
function checkConnectSrc() {
  const origin = new URL(downloads.manifest).origin
  const headers = fs.readFileSync(
    path.join(__dirname, 'static', '_headers'),
    'utf8',
  )
  const policy = headers.match(/Content-Security-Policy:(.*)/)
  const connect = policy && policy[1].match(/connect-src ([^;]*)/)
  if (!connect || !connect[1].trim().split(/\s+/).includes(origin)) {
    throw new Error(`dojo/static/_headers: connect-src must name ${origin}`)
  }
}

// The browser build of markdown-it, which the release notes page uses to
// render the notes. It is copied from the installed package, so the version is
// the one package-lock.json pins and nothing is committed twice.
const VENDORED = {
  '/assets/markdown-it.min.js':
    'node_modules/markdown-it/dist/browser/markdown-it.umd.min.js',
}

// The Daedalus Dojo site, served at dojo.daedaluswallet.io. It shares this
// repository's dependencies with the main site and nothing else: its own
// input, its own output directory and its own Worker (dojo/wrangler.toml).
module.exports = function (eleventyConfig) {
  checkConnectSrc()

  eleventyConfig.addPassthroughCopy({ 'dojo/static': '.' })
  eleventyConfig.addPassthroughCopy(
    Object.fromEntries(
      Object.entries(VENDORED).map(([url, file]) => [file, url.slice(1)]),
    ),
  )

  // Short content hash of a file under dojo/static/, or of a file copied in from
  // an installed package (VENDORED), used as a cache-busting query value so a
  // changed asset always gets a URL no browser has stored.
  eleventyConfig.addFilter('assetHash', (url) =>
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(VENDORED[url] || path.join('dojo/static', url)))
      .digest('hex')
      .slice(0, 10),
  )

  // Fill the {name} placeholders of a catalogue string with plain text. A
  // placeholder with no value stops the build.
  eleventyConfig.addFilter('fmt', (str, values) => fill(str, values))

  // The same for a string that carries markup: the string and every value are
  // escaped, except where a value is one of these, which the template wrote
  // and so is trusted: { href, text } is a link, { code } is code text, and
  // { html } is markup used as it is. Output with `| safe`.
  eleventyConfig.addFilter('fmtHtml', (str, values) => fillHtml(str, values))

  // YYYY-MM-DD as a date written by the language's catalogue entry `date`.
  eleventyConfig.addFilter('longDate', (iso, date) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
    if (!m) throw new Error(`not a YYYY-MM-DD date: ${iso}`)
    return fill(date.format, {
      day: Number(m[3]),
      month: date.months[MONTHS[Number(m[2]) - 1]],
      year: m[1],
    })
  })

  // The host of a URL.
  eleventyConfig.addFilter('hostOf', (url) => new URL(url).host)

  // The names of the networks in dojo/src/_data/networks.js, as a list the
  // language writes.
  eleventyConfig.addFilter('networkNames', (list, lang) =>
    new Intl.ListFormat(lang, { type: 'conjunction' }).format(
      list.map((n) => n.name),
    ),
  )

  // One phrase per network, made from a catalogue pattern with {name} and the
  // network's own text for `field` (global catalogue, `networks.<id>`),
  // written as a list in the language.
  eleventyConfig.addFilter(
    'networkPhrases',
    (list, g, pattern, field, lang, type) =>
      new Intl.ListFormat(lang, { type }).format(
        list.map((n) =>
          fill(pattern, { name: n.name, [field]: g.networks[n.id][field] }),
        ),
      ),
  )

  eleventyConfig.setServerOptions({ port: 8081 })

  return {
    dir: { input: 'dojo/src', output: '_site-dojo', includes: '_includes' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  }
}
