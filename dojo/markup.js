// Fills the {name} placeholders of catalogue strings at build time, and writes
// the strings that carry markup. Used by the build (eleventy.config.js) and
// tested by dojo/test/markup.test.js.
//
// A catalogue string is text, never markup. Markup comes only from the values
// a template passes, and a template passes only what it wrote itself. A
// placeholder given no value stops the build, so a literal {name} cannot reach
// a page.
'use strict'

const has = Object.prototype.hasOwnProperty

const escape = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// Fill the placeholders of a string in one pass, so a value that holds a
// placeholder is not filled again. Throws for a placeholder with no value,
// which includes a value of undefined or null.
function fill(template, values) {
  const given = values || {}
  return String(template).replace(/\{(\w+)\}/g, (whole, name) => {
    if (!has.call(given, name) || given[name] == null)
      throw new Error(`no value for {${name}} in "${template}"`)
    return String(given[name])
  })
}

// One value as markup. { href, text } is a link, { code } is code text and
// { html } is markup used as it is. Anything else is escaped text. An object
// that is none of the three, or a link without a string href and a string
// text, is an error.
function markup(value) {
  if (value && typeof value === 'object') {
    if ('html' in value) return value.html
    if ('code' in value) return `<code>${escape(value.code)}</code>`
    if (typeof value.href !== 'string' || typeof value.text !== 'string')
      throw new Error('a link needs a string href and a string text')
    return `<a href="${escape(value.href)}">${escape(value.text)}</a>`
  }
  return escape(value)
}

// A string that carries markup: the string is escaped and each value is
// written by `markup`. The result is for `| safe`.
function fillHtml(template, values) {
  return fill(
    escape(template),
    Object.fromEntries(
      Object.entries(values || {}).map(([key, value]) => [
        key,
        value == null ? value : markup(value),
      ]),
    ),
  )
}

module.exports = { escape, fill, markup, fillHtml }
