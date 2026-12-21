// Reads what a reader of a built page sees: its title and the content of its
// description, Open Graph and Twitter tags, the attributes that are read
// aloud or shown (alt, aria-label, title), and its text. Text inside <code>
// and <pre> is returned apart, because it is commands and their output, not
// prose. Script and style contents are not read.
'use strict'

const VOID = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source'])
const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  hellip: '\u2026',
  middot: '\u00b7',
  nbsp: '\u00a0',
}

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === '#') {
      const code =
        name[1].toLowerCase() === 'x'
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10)
      return String.fromCodePoint(code)
    }
    return Object.hasOwn(NAMED, name) ? NAMED[name] : whole
  })
}

const collapse = (text) => text.replace(/\s+/g, ' ').trim()

function extract(html) {
  const out = { head: [], attrs: [], text: [], code: [], links: [] }
  const open = []
  const tokens =
    /<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g
  let m
  while ((m = tokens.exec(html))) {
    if (m[4] !== undefined) {
      const skipping = open.some((t) => t === 'script' || t === 'style')
      const text = collapse(decode(m[4]))
      if (skipping || !text) continue
      if (open.includes('title')) out.head.push(['title', text])
      else if (open.some((t) => t === 'code' || t === 'pre'))
        out.code.push(text)
      else out.text.push(text)
      continue
    }
    if (!m[2]) continue
    const tag = m[2].toLowerCase()
    if (m[1]) {
      const at = open.lastIndexOf(tag)
      if (at !== -1) open.length = at
      continue
    }
    const attrs = {}
    for (const a of m[3].matchAll(/([\w:-]+)="([^"]*)"/g))
      attrs[a[1].toLowerCase()] = decode(a[2])
    if (tag === 'meta') {
      const key = attrs.name || attrs.property
      if (
        /^(description|og:(title|description|site_name)|twitter:(title|description))$/.test(
          key,
        )
      )
        out.head.push([key, attrs.content])
    }
    for (const name of ['alt', 'aria-label', 'title']) {
      if (attrs[name] !== undefined && tag !== 'html')
        out.attrs.push([`${tag}[${name}]`, attrs[name]])
    }
    if (tag === 'a' && attrs.href !== undefined) out.links.push(attrs.href)
    if (!VOID.has(tag)) open.push(tag)
  }
  return out
}

module.exports = { extract, decode, collapse }
