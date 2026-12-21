// Unit tests for the build-time placeholder filling and markup writing.
// Run with: node --test dojo/test/markup.test.js
const test = require('node:test')
const assert = require('node:assert/strict')

const { escape, fill, markup, fillHtml } = require('../markup.js')

const HOSTILE = `<b class="x">&'</b>`
const ESCAPED = '&lt;b class=&quot;x&quot;&gt;&amp;&#39;&lt;/b&gt;'

test('escape writes the five characters of markup as entities', () => {
  assert.equal(escape(HOSTILE), ESCAPED)
  assert.equal(escape('plain text 1 + 2'), 'plain text 1 + 2')
  assert.equal(escape(5), '5')
})

test('fill puts each value where its placeholder is', () => {
  assert.equal(fill('{a} and {b} and {a}', { a: 'x', b: 2 }), 'x and 2 and x')
})

test('fill throws for a placeholder with no value, naming it', () => {
  assert.throws(() => fill('See {link}.', {}), /\{link\}/)
  assert.throws(() => fill('See {link}.'), /\{link\}/)
  assert.throws(() => fill('See {toString}.', {}), /\{toString\}/)
})

test('fill throws for a value of undefined or null, naming the placeholder', () => {
  assert.throws(() => fill('{a}', { a: undefined }), /\{a\}/)
  assert.throws(() => fill('{a}', { a: null }), /\{a\}/)
})

test('fill does not fill a value again, and writes $ patterns as they are', () => {
  assert.equal(fill('{a} {b}', { a: '{b}', b: '$&' }), '{b} $&')
})

test('fill takes a value that is not a string as its text', () => {
  assert.equal(fill('{a}', { a: 0 }), '0')
  assert.equal(fill('{a}', { a: false }), 'false')
})

test('markup escapes a plain value and writes the three kinds of trusted value', () => {
  assert.equal(markup(HOSTILE), ESCAPED)
  assert.equal(markup({ code: HOSTILE }), `<code>${ESCAPED}</code>`)
  assert.equal(
    markup({ href: '/a?x=1&y="2"', text: HOSTILE }),
    `<a href="/a?x=1&amp;y=&quot;2&quot;">${ESCAPED}</a>`,
  )
  assert.equal(markup({ html: '<b>x</b>' }), '<b>x</b>')
})

test('fillHtml escapes the sentence', () => {
  assert.equal(fillHtml(`${HOSTILE} {a}`, { a: 'x' }), `${ESCAPED} x`)
})

test('fillHtml escapes a plain value and the text of a link', () => {
  assert.equal(fillHtml('{a}', { a: HOSTILE }), ESCAPED)
  assert.equal(
    fillHtml('Go: {link}.', { link: { href: '/x', text: HOSTILE } }),
    `Go: <a href="/x">${ESCAPED}</a>.`,
  )
})

test('fillHtml lets only a value of the template carry markup', () => {
  assert.equal(
    fillHtml('{a} {b}', { a: { html: '<i>y</i>' }, b: '<i>y</i>' }),
    '<i>y</i> &lt;i&gt;y&lt;/i&gt;',
  )
})

test('fillHtml throws for a placeholder with no value', () => {
  assert.throws(() => fillHtml('Nothing here. {link}.', {}), /\{link\}/)
  assert.throws(() => fillHtml('{link}'), /\{link\}/)
})

test('fillHtml throws for a value of undefined or null, naming the placeholder', () => {
  assert.throws(() => fillHtml('{a}', { a: undefined }), /\{a\}/)
  assert.throws(() => fillHtml('{a}', { a: null }), /\{a\}/)
})

test('markup throws for an object that is not a link, code or html', () => {
  assert.throws(() => markup({}), /link/)
  assert.throws(() => markup({ text: 'x' }), /link/)
  assert.throws(() => markup({ href: '/x' }), /link/)
  assert.throws(() => markup({ href: '/x', text: undefined }), /link/)
  assert.throws(() => markup({ href: 5, text: 'x' }), /link/)
})
