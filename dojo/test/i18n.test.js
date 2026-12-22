// Tests that the site's text is all in the catalogues and that a language can
// be added without touching a template, the script or the stylesheet.
// Run with: node --test dojo/test/i18n.test.js
//
// The build tests copy dojo/ into a temporary directory, add a second language
// whose every catalogue string is a marker, and build that copy with Eleventy.
// The repository's own files are only read.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const languages = require('../src/_data/languages.js')
const i18n = require('../src/_data/i18n.js')
const networks = require('../src/_data/networks.js')
const downloads = require('../src/_data/downloads.js')
const {
  readManifest,
  homeView,
  filesView,
  sizeText,
} = require('../static/assets/downloads.js')
const { extract, collapse, decode } = require('./visible-text.js')
const unsigned = require('./fixtures/unsigned.json')
const signed = require('./fixtures/signed.json')

const ROOT = path.join(__dirname, '..', '..')
const PAGES = [
  ['index.html', ''],
  ['download/index.html', 'download/'],
  ['networks/index.html', 'networks/'],
  ['releases/index.html', 'releases/'],
  ['help/index.html', 'help/'],
  ['404.html', '404.html'],
]

// Catalogues: keys and placeholders.

// Every string of a catalogue by its dotted key.
function flatten(value, prefix = '', out = {}) {
  if (typeof value === 'string') out[prefix] = value
  else if (value && typeof value === 'object')
    for (const [key, inner] of Object.entries(value))
      flatten(inner, prefix ? `${prefix}.${key}` : key, out)
  else throw new Error(`${prefix}: a catalogue holds strings and groups only`)
  return out
}

const placeholdersOf = (text) =>
  [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()

// What differs between a catalogue and the reference one: a key one has and
// the other lacks, and a key whose placeholders differ.
function differences(reference, other) {
  const problems = []
  const a = flatten(reference)
  const b = flatten(other)
  for (const key of Object.keys(a))
    if (!(key in b)) problems.push(`missing ${key}`)
  for (const key of Object.keys(b))
    if (!(key in a)) problems.push(`extra ${key}`)
  for (const key of Object.keys(a)) {
    if (!(key in b)) continue
    const want = placeholdersOf(a[key]).join(',')
    const have = placeholdersOf(b[key]).join(',')
    if (want !== have)
      problems.push(`placeholders of ${key}: ${have} for ${want}`)
  }
  return problems
}

const catalogueOf = (code) => ({
  global: i18n[code].global,
  ...i18n[code].pages,
})

test('every language has the keys and placeholders of the first language', () => {
  const [first, ...rest] = languages.map((l) => l.code)
  for (const code of rest)
    assert.deepEqual(
      differences(catalogueOf(first), catalogueOf(code)),
      [],
      code,
    )
})

test('differences reports a missing key, an extra key and a changed placeholder', () => {
  const reference = { a: 'one {x}', b: { c: 'two {y} {x}' } }
  assert.deepEqual(
    differences(reference, { a: 'one {x}', b: { c: 'two {x} {y}' } }),
    [],
  )
  assert.deepEqual(differences(reference, { a: 'one', b: {} }), [
    'missing b.c',
    'placeholders of a: ' + ' for x',
  ])
  assert.deepEqual(
    differences(reference, { a: 'one {x}', b: { c: 'two {x}' }, d: 'x' }),
    ['extra d', 'placeholders of b.c: x for x,y'],
  )
})

test('every catalogue string holds only whole {name} placeholders', () => {
  for (const { code } of languages)
    for (const [key, text] of Object.entries(flatten(catalogueOf(code)))) {
      assert.equal(
        text.replace(/\{\w+\}/g, '').match(/[{}]/),
        null,
        `${code} ${key}`,
      )
      assert.notEqual(text.trim(), '', `${code} ${key} is empty`)
    }
})

test('every language has a catalogue for every page and an own name', () => {
  for (const { code } of languages) {
    assert.deepEqual(Object.keys(i18n[code].pages).sort(), [
      '404',
      'download',
      'help',
      'index',
      'networks',
      'releases',
    ])
    assert.ok(i18n[code].global.language_name)
  }
})

// Japanese.

// The keys whose Japanese is the English text: names, file name endings and
// the version line, which has no word to translate.
const SAME_IN_JAPANESE = [
  'global.site_name',
  'global.script.build_line_download',
  'global.script.os.windows',
  'global.script.os.macos',
  'global.script.os.linux',
  'global.script.files.windows_exe.short',
  'global.script.files.macos_aarch64.short',
  'global.script.files.macos_x86_64.short',
  'global.script.files.linux_deb.short',
  'global.script.files.linux_rpm.short',
  'global.script.files.linux_arch.short',
  'global.script.files.linux_bin.short',
  'index.meta.title',
]

test('the site is built in English and Japanese', () => {
  assert.deepEqual(
    languages.map((l) => [l.code, l.prefix, l.locale]),
    [
      ['en', '', 'en_US'],
      ['ja', '/ja', 'ja_JP'],
    ],
  )
})

test('the Japanese catalogues lack no key of the English ones', () => {
  assert.deepEqual(differences(catalogueOf('en'), catalogueOf('ja')), [])
})

test('a Japanese string repeats the English one only for names and tokens', () => {
  const en = flatten(catalogueOf('en'))
  const same = Object.entries(flatten(catalogueOf('ja')))
    .filter(([key, text]) => en[key] === text)
    .map(([key]) => key)
  assert.deepEqual(same.sort(), [...SAME_IN_JAPANESE].sort())
})

// Marker language.

// A marker names its key and keeps the string's placeholders after it, so the
// values filled in stay visible beside it.
const MARK = (key, text) =>
  `\u27e6xx:${key}\u27e7${placeholdersOf(text)
    .map((n) => ` {${n}}`)
    .join('')}`

function marked(value, prefix = '') {
  if (typeof value === 'string') return MARK(prefix, value)
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [
      key,
      marked(inner, prefix ? `${prefix}.${key}` : key),
    ]),
  )
}

// A copy of dojo/ in a temporary directory, built with Eleventy for the
// languages in `list`, the repository's own by default. With `withMarkers`,
// the list gets one more entry, xx, and every catalogue string of it is a
// marker.
function build(withMarkers, list = languages) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dojo-i18n-'))
  fs.cpSync(path.join(ROOT, 'dojo'), path.join(tmp, 'dojo'), {
    recursive: true,
    filter: (src) => !src.startsWith(path.join(ROOT, 'dojo', 'test')),
  })
  fs.symlinkSync(
    path.join(ROOT, 'node_modules'),
    path.join(tmp, 'node_modules'),
  )
  const built = withMarkers
    ? [
        ...list,
        { code: 'xx', prefix: '/xx', locale: 'xx_XX', image: '/og.png' },
      ]
    : list
  fs.writeFileSync(
    path.join(tmp, 'dojo/src/_data/languages.js'),
    `module.exports = ${JSON.stringify(built)}\n`,
  )
  if (withMarkers) {
    const write = (rel, content) =>
      fs.writeFileSync(
        path.join(tmp, 'dojo/content', rel),
        `---\ncontent: ${JSON.stringify(content)}\n---\n`,
      )
    write('global/global-xx.md', marked(i18n.en.global))
    for (const page of Object.keys(i18n.en.pages))
      write(`pages/${page}/${page}-xx.md`, marked(i18n.en.pages[page]))
  }
  execFileSync(
    process.execPath,
    [
      path.join(ROOT, 'node_modules/@11ty/eleventy/cmd.cjs'),
      '--config=dojo/eleventy.config.js',
      '--quiet',
    ],
    { cwd: tmp, stdio: 'pipe' },
  )
  return { dir: path.join(tmp, '_site-dojo'), tmp }
}

function filesUnder(dir, base = dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? filesUnder(path.join(dir, e.name), base)
        : [path.relative(base, path.join(dir, e.name))],
    )
    .sort()
}

const page = (site, rel) => fs.readFileSync(path.join(site.dir, rel), 'utf8')

const english = build(false, [languages[0]])
const repository = build(false)
const both = build(true)
test.after(() => {
  for (const site of [english, repository, both])
    fs.rmSync(site.tmp, { recursive: true, force: true })
})

test('the English-only build writes the pages at their addresses', () => {
  const html = filesUnder(english.dir).filter((f) => f.endsWith('.html'))
  assert.deepEqual(html, [
    '404.html',
    'download/index.html',
    'help/index.html',
    'index.html',
    'networks/index.html',
    'releases/index.html',
  ])
})

test('the English-only build has neither alternates nor a language switch', () => {
  for (const [rel] of PAGES) {
    const html = page(english, rel)
    assert.match(html, /<html lang="en">/, rel)
    assert.match(html, /<meta property="og:locale" content="en_US">/, rel)
    assert.doesNotMatch(html, /hreflang|lang-switch|og:locale:alternate/, rel)
  }
})

test('a further language gets every page under its prefix, with its own lang', () => {
  const html = filesUnder(both.dir).filter((f) => f.endsWith('.html'))
  assert.deepEqual(html, [
    '404.html',
    'download/index.html',
    'help/index.html',
    'index.html',
    'ja/404.html',
    'ja/download/index.html',
    'ja/help/index.html',
    'ja/index.html',
    'ja/networks/index.html',
    'ja/releases/index.html',
    'networks/index.html',
    'releases/index.html',
    'xx/404.html',
    'xx/download/index.html',
    'xx/help/index.html',
    'xx/index.html',
    'xx/networks/index.html',
    'xx/releases/index.html',
  ])
  for (const [rel] of PAGES) {
    assert.match(page(both, path.join('xx', rel)), /<html lang="xx">/, rel)
    assert.match(page(both, rel), /<html lang="en">/, rel)
  }
})

test('with two languages every page but the 404 names its alternates and has the switch', () => {
  for (const [rel, route] of PAGES) {
    for (const prefix of ['', 'xx/']) {
      const html = page(both, prefix + rel)
      assert.match(html, /class="lang-switch"/, prefix + rel)
      assert.match(
        html,
        /<a href="[^"]*" lang="xx" hreflang="xx"/,
        prefix + rel,
      )
      if (rel === '404.html') {
        assert.doesNotMatch(html, /rel="alternate"/)
        continue
      }
      const at = (p) => `https://dojo.daedaluswallet.io/${p}${route}`
      assert.ok(
        html.includes(`<link rel="alternate" hreflang="en" href="${at('')}">`),
        prefix + rel,
      )
      assert.ok(
        html.includes(
          `<link rel="alternate" hreflang="xx" href="${at('xx/')}">`,
        ),
        prefix + rel,
      )
      assert.ok(
        html.includes(
          `<link rel="alternate" hreflang="x-default" href="${at('')}">`,
        ),
        prefix + rel,
      )
    }
  }
})

test("the language switch of the 404 page leads to each language's home page", () => {
  for (const prefix of ['', 'xx/']) {
    const html = page(both, `${prefix}404.html`)
    const hrefs = html
      .match(/<a [^>]*hreflang="[^"]*"[^>]*>/g)
      .map((a) => a.match(/href="([^"]*)"/)[1])
    assert.deepEqual(hrefs, ['/', '/ja/', '/xx/'], `${prefix}404.html`)
  }
})

test("the second language's own links stay inside its prefix", () => {
  for (const [rel] of PAGES) {
    const anchors = page(both, path.join('xx', rel)).match(/<a [^>]*>/g)
    for (const a of anchors.filter((a) => !a.includes('hreflang='))) {
      const href = (a.match(/href="([^"]*)"/) || [])[1]
      if (!href || !href.startsWith('/')) continue
      assert.match(href, /^\/xx\//, `${rel} links to ${href}`)
    }
  }
})

// Everything a reader sees is a marker, apart from names and tokens.

// Names and tokens that no catalogue translates, and values the pages take
// from data files: the network's name, its magic number and the labels of its
// links, the downloads host, the signing key's fingerprint and address, and
// the main site's address. Each language's name
// in the language switch is written in that language, so the switch of the
// marker language also lists the languages of the repository as they name
// themselves.
const UNTRANSLATED = [
  'Daedalus Dojo',
  'Daedalus',
  'Musashi Dojo',
  'Cardano',
  'Leios',
  'Se7en Labs',
  'SHA-256',
  'OpenPGP',
  'daedaluswallet.io',
  ...languages.map((l) => i18n[l.code].global.language_name),
  new URL(downloads.manifest).host,
  downloads.signingKey.fingerprint,
  downloads.signingKey.url,
  ...networks.list.flatMap((n) => [
    n.name,
    String(n.magic),
    n.faucet.label,
    n.explorer.label,
  ]),
].sort((a, b) => b.length - a.length)

// The text left when markers and untranslated names are taken out. Markers
// nest where a marker string is filled into another. On a page, a placeholder
// left in the text is text, so it fails; only `script`, the strings the page
// hands the script to fill in later, may hold placeholders.
function leftover(text, placeholders = false) {
  let out = collapse(text)
  if (placeholders) out = out.replace(/\{\w+\}/g, ' ')
  for (let before = ''; before !== out; ) {
    before = out
    out = out.replace(/\u27e6[^\u27e6\u27e7]*\u27e7/g, ' ')
  }
  for (const name of UNTRANSLATED) out = out.split(name).join(' ')
  return collapse(out)
}

function assertAllMarked(items, where, placeholders = false) {
  for (const item of items) {
    const left = leftover(item, placeholders)
    assert.equal(
      left.match(/\p{L}/u),
      null,
      `${where}: "${item}" is not a marker string`,
    )
  }
}

test("the second language's pages show only marker strings and untranslated names", () => {
  for (const [rel] of PAGES) {
    const read = extract(page(both, path.join('xx', rel)))
    const where = `xx/${rel}`
    assert.ok(read.text.length > 0, where)
    assertAllMarked(read.text, where)
    assertAllMarked(
      read.head.map(([, v]) => v),
      where,
    )
    assertAllMarked(
      read.attrs.map(([, v]) => v),
      where,
    )
  }
})

// Hiragana, katakana or a CJK ideograph.
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/u

test('every piece of text on a Japanese page is Japanese or a name', () => {
  for (const [rel] of PAGES) {
    const read = extract(page(repository, path.join('ja', rel)))
    assert.ok(read.text.length > 0, rel)
    const items = [
      ...read.text,
      ...read.head.map(([, v]) => v),
      ...read.attrs.map(([, v]) => v),
    ]
    for (const item of items) {
      // The title of a publication that exists in English only.
      if (
        JAPANESE.test(item) ||
        item === i18n.ja.global.networks.musashi.operations_label
      )
        continue
      assert.equal(
        leftover(item).match(/\p{L}/u),
        null,
        `ja/${rel}: "${item}" is not Japanese`,
      )
    }
  }
})

test("each page names its own language's link preview picture", () => {
  for (const l of languages) {
    const png = fs.readFileSync(path.join(ROOT, 'dojo/static', l.image))
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20)],
      [1200, 630],
      l.image,
    )
    for (const [rel] of PAGES)
      assert.ok(
        page(repository, path.join(l.prefix, rel)).includes(
          `<meta property="og:image" content="https://dojo.daedaluswallet.io${l.image}">`,
        ),
        `${l.code} ${rel}`,
      )
  }
})

test('the Japanese pages hand their scripts Japanese strings and dates', () => {
  const home = page(repository, 'ja/index.html')
  const releases = page(repository, 'ja/releases/index.html')
  const attr = (html, name) =>
    decode(html.match(new RegExp(`${name}="([^"]*)"`))[1])
  assert.equal(attr(home, 'data-lang'), 'ja')
  assert.deepEqual(
    JSON.parse(attr(home, 'data-strings')),
    i18n.ja.global.script,
  )
  assert.equal(attr(releases, 'data-lang'), 'ja')
  assert.equal(attr(releases, 'data-path'), '/ja/releases/')
  assert.deepEqual(JSON.parse(attr(releases, 'data-date')), i18n.ja.global.date)
})

test('the checks above would catch English left in a template', () => {
  assert.throws(() => assertAllMarked(['\u27e6xx:a\u27e7 Download'], 'x'))
  assert.throws(() => assertAllMarked(['Maintained by Se7en Labs'], 'x'))
  assert.doesNotThrow(() =>
    assertAllMarked(['\u27e6xx:a\u27e7 Daedalus Dojo 99.0.0'], 'x'),
  )
  assert.doesNotThrow(() =>
    assertAllMarked(
      [
        '\u27e6xx:date.format\u27e7 18 \u27e6xx:date.months.december\u27e7 2026',
      ],
      'x',
    ),
  )
})

test('a placeholder left in page text fails the marker check, and one in the script strings does not', () => {
  assert.throws(() => assertAllMarked(['\u27e6xx:a\u27e7 {link}'], 'x'))
  assert.doesNotThrow(() =>
    assertAllMarked(['\u27e6xx:a\u27e7 {link}'], 'x', true),
  )
})

test('the release notes page hands the script its language, path and date format', () => {
  for (const [prefix, code] of [
    ['', 'en'],
    ['xx/', 'xx'],
  ]) {
    const site = code === 'en' ? english : both
    const root = page(site, `${prefix}releases/index.html`).match(
      /<section[^>]*data-index="[^"]*"[^>]*>/,
    )[0]
    const attr = (name) =>
      decode(root.match(new RegExp(`${name}="([^"]*)"`))[1])
    assert.equal(attr('data-lang'), code)
    assert.equal(attr('data-path'), `/${prefix}releases/`.replace('//', '/'))
    assert.deepEqual(
      JSON.parse(attr('data-date')),
      code === 'en' ? i18n.en.global.date : marked(i18n.en.global.date, 'date'),
    )
    assert.equal(attr('data-index'), downloads.releases)
  }
})

test('the script reads its strings and language from the root element', () => {
  for (const [rel, view] of [
    ['index.html', 'home'],
    ['download/index.html', 'download'],
  ]) {
    const html = page(both, path.join('xx', rel))
    const root = html.match(/<section[^>]*data-manifest="[^"]*"[^>]*>/)[0]
    const attr = (name) =>
      decode(root.match(new RegExp(`${name}="([^"]*)"`))[1])
    assert.equal(attr('data-lang'), 'xx')
    assert.equal(attr('data-view'), view)
    assert.deepEqual(
      JSON.parse(attr('data-strings')),
      marked(i18n.en.global.script, 'script'),
    )
    assertAllMarked([attr('data-networks')], rel)
  }
})

// The strings the script writes, in every state it has, from the marker
// strings the built page carries.
test('the script writes only marker strings, in every state', () => {
  const root = page(both, 'xx/index.html').match(/data-strings="([^"]*)"/)[1]
  const strings = JSON.parse(decode(root))
  const t = { lang: 'xx', strings, networks: '\u27e6xx:networks\u27e7' }

  const leaves = (value, out = []) => {
    if (typeof value === 'string') out.push(value)
    else if (Array.isArray(value)) value.forEach((v) => leaves(v, out))
    else if (value && typeof value === 'object')
      Object.values(value).forEach((v) => leaves(v, out))
    return out
  }
  // The text fields of a view; the manifest values beside them are not text.
  const text = (view) => [
    view.buildLine,
    ...view.groups.flatMap((g) => [
      g.heading,
      ...(g.buttons || []).flatMap((b) => [b.text, b.aria]),
      ...(g.files || []).flatMap((f) => [f.label, f.aria]),
    ]),
  ]

  const mixed = JSON.parse(JSON.stringify(signed))
  mixed.platforms.linux.deb.version = '98.0.0'
  const seen = []
  for (const manifest of [unsigned, signed, mixed]) {
    const files = readManifest(manifest, downloads.manifest)
    seen.push(...text(homeView(files, t)), ...text(filesView(files, t)))
  }
  for (const bytes of [null, 0, 999, 1000, 1e6, 2345678901])
    seen.push(sizeText(bytes, t))

  assert.ok(seen.length > 40)
  assertAllMarked(seen, 'script')
  assert.equal(
    leaves(strings).length,
    Object.keys(flatten(i18n.en.global.script)).length,
  )
  assertAllMarked(leaves(strings), 'script strings', true)
})

test('the script writes English strings that read as English', () => {
  const t = {
    lang: 'en',
    strings: i18n.en.global.script,
    networks: 'Musashi Dojo',
  }
  const view = filesView(readManifest(unsigned, downloads.manifest), t)
  assert.throws(() =>
    assertAllMarked([view.buildLine, view.groups[0].heading], 'script'),
  )
})

// The status lines of Home and Download: one live region inside the section,
// holding the four states, each hidden until the script shows it, and the
// build line once, in the ready state only.
test('the live region sits on the status container and holds the four status lines', () => {
  for (const site of [english, both]) {
    for (const rel of [
      'index.html',
      'download/index.html',
      'xx/index.html',
      'xx/download/index.html',
    ]) {
      if (site === english && rel.startsWith('xx/')) continue
      const html = page(site, rel)
      const where = `${rel}`
      const section = /<section\b[^>]*data-manifest[^>]*>/.exec(html)
      assert.ok(section, where)
      assert.ok(
        !section[0].includes('aria-live'),
        `${where}: aria-live is on the section`,
      )
      assert.equal(
        html.split('aria-live').length - 1,
        1,
        `${where}: one live region`,
      )
      const live = /<div aria-live="polite">([\s\S]*?)<\/div>/.exec(html)
      assert.ok(
        live,
        `${where}: the live region is a div holding the status lines`,
      )
      const lines = live[1]
        .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
        .match(/<p\b[^>]*>/g)
      assert.deepEqual(
        lines.map((tag) => /data-when="(\w+)"/.exec(tag)[1]),
        ['loading', 'none', 'failed', 'ready'],
        where,
      )
      for (const tag of lines)
        assert.match(tag, /\shidden(\s|>)/, `${where}: ${tag} is not hidden`)
      const lineCount = html.split('data-slot="build-line"').length - 1
      assert.equal(lineCount, 1, `${where}: the build line appears once`)
      assert.ok(
        lines[3].includes('data-slot="build-line"'),
        `${where}: the build line is the ready status line`,
      )
    }
  }
})

test('the download page holds the signing key line, hidden until a file is signed', () => {
  const html = page(english, 'download/index.html')
  const tag =
    /<p class="signing-key" data-signing-key hidden>([\s\S]*?)<\/p>/.exec(html)
  assert.ok(tag, 'the signing key line is in the page and hidden')
  assert.ok(
    tag[1].includes(
      '<code>A8D3 7743 03A3 F187 834A  B06F D6C7 5A49 59F9 886F</code>',
    ),
  )
  assert.ok(
    tag[1].includes(
      '<a href="https://github.com/Crypto2099.gpg">https://github.com/Crypto2099.gpg</a>',
    ),
  )
  assert.ok(!page(english, 'index.html').includes('data-signing-key'))
})

test('the Linux check command runs sha256sum through env, so it works in every shell', () => {
  assert.ok(
    page(english, 'download/index.html').includes(
      '| env LC_ALL=C sha256sum --check</code>',
    ),
  )
})
