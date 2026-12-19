const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

// The Daedalus Dojo site, served at dojo.daedaluswallet.io. It shares this
// repository's dependencies with the main site and nothing else: its own
// input, its own output directory and its own Worker (dojo/wrangler.toml).
module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ 'dojo/static': '.' })

  // Short content hash of a file under dojo/static/, used as a cache-busting
  // query value so a changed asset always gets a URL no browser has stored.
  eleventyConfig.addFilter('assetHash', (url) =>
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join('dojo/static', url)))
      .digest('hex')
      .slice(0, 10)
  )

  eleventyConfig.setServerOptions({ port: 8081 })

  return {
    dir: { input: 'dojo/src', output: '_site-dojo', includes: '_includes' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  }
}
