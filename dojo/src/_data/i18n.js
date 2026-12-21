// The site's text, one catalogue per language and page. A file's `content:`
// key, in its YAML front matter, holds the strings; `{name}` in a string marks
// a value that is filled in where the string is used.
const fs = require('fs')
const path = require('path')
const matter = require('gray-matter')

const languages = require('./languages.js')

const ROOT = path.join(__dirname, '../../content')

function read(relPath) {
  return matter(fs.readFileSync(path.join(ROOT, relPath), 'utf8')).data.content
}

const pages = ['index', 'download', 'networks', 'releases', 'help', '404']

module.exports = Object.fromEntries(
  languages.map(({ code }) => [
    code,
    {
      global: read(`global/global-${code}.md`),
      pages: Object.fromEntries(
        pages.map((p) => [p, read(`pages/${p}/${p}-${code}.md`)]),
      ),
    },
  ]),
)
