// Tests of the release notes page: the script that reads the index and the
// notes, the page it runs on, and what the page keeps to under the content
// security policy. Run with: node --test dojo/test/releases.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const markdownit = require('markdown-it')

const {
  baseOf,
  notesUrl,
  readIndex,
  compareVersions,
  pick,
  choose,
  formatDate,
  renderNotes,
  readLimited,
  loadIndex,
  loadNotes,
  init,
  MAX_BYTES,
} = require('../static/assets/releases.js')
const downloads = require('../src/_data/downloads.js')
const i18n = require('../src/_data/i18n.js')
const { extract, collapse } = require('./visible-text.js')

const ROOT = path.join(__dirname, '..', '..')
const INDEX = downloads.releases
const BASE = baseOf(INDEX)
const copy = (value) => JSON.parse(JSON.stringify(value))

const entry = {
  version: '12.0.1',
  date: '2026-12-21',
  network: 'Musashi',
  tag: 'dojo-12.0.1',
  title: { en: 'Daedalus Dojo 12.0.1 for Musashi' },
  notes: { en: 'releases/12.0.1/notes-en.md' },
}
const index = { releases: [entry] }

// The index lives beside the manifest, and notes paths start at the manifest's
// directory.
test('the index is in the releases directory of the manifest directory', () => {
  assert.equal(
    INDEX,
    'https://daedalus-downloads.se7enlabs.org/dojo/releases/index.json',
  )
  assert.equal(BASE.href, 'https://daedalus-downloads.se7enlabs.org/dojo/')
  assert.equal(new URL('./', downloads.manifest).href, BASE.href)
})

// The path rule.
test('notesUrl resolves a path under the manifest directory', () => {
  assert.equal(
    notesUrl('releases/12.0.1/notes-en.md', BASE).href,
    'https://daedalus-downloads.se7enlabs.org/dojo/releases/12.0.1/notes-en.md',
  )
})

for (const [what, value] of [
  ['a scheme', 'https://daedalus-downloads.se7enlabs.org/dojo/n.md'],
  ['another scheme', 'javascript:alert(1)'],
  ['a data scheme', 'data:text/plain,x'],
  ['a scheme-relative address', '//evil.example/dojo/n.md'],
  ['a leading slash', '/dojo/releases/n.md'],
  ['a backslash', 'releases\\n.md'],
  ['a ".." segment', 'releases/../../n.md'],
  ['a leading ".." segment', '../n.md'],
  ['an encoded ".." segment', 'releases/%2e%2e/n.md'],
  ['a "." segment', 'releases/./n.md'],
  ['an empty segment', 'releases//n.md'],
  ['a query', 'releases/n.md?x=1'],
  ['a fragment', 'releases/n.md#x'],
  ['a space', 'releases/n 1.md'],
  ['a control character', 'releases/n\n.md'],
  ['an empty path', ''],
  ['a non-string', 5],
  ['a missing path', undefined],
  ['a very long path', 'a/'.repeat(101)],
]) {
  test(`notesUrl refuses a path with ${what}`, () => {
    assert.throws(() => notesUrl(value, BASE))
  })
}

// Index validation.
test('readIndex reads a valid index', () => {
  const [r] = readIndex(copy(index), BASE)
  assert.equal(r.version, '12.0.1')
  assert.equal(r.date, '2026-12-21')
  assert.equal(r.network, 'Musashi')
  assert.equal(r.tag, 'dojo-12.0.1')
})

// The refusals of the path rule, by the check that makes each one: the
// character set (a scheme, a backslash, a query, a fragment, an encoded
// segment, a space, a control character, a long path), then the checks on the
// segments and on where the path resolves.
test('readIndex accepts an empty list and other languages', () => {
  assert.deepEqual(readIndex({ releases: [] }, BASE), [])
  const data = copy(index)
  data.releases[0].title.ja = 'x'
  data.releases[0].notes.ja = 'releases/12.0.1/notes-ja.md'
  assert.equal(readIndex(data, BASE).length, 1)
})

const mutations = {
  'no releases list': (d) => delete d.releases,
  'a releases value that is not a list': (d) => (d.releases = {}),
  'an entry that is not an object': (d) => (d.releases = [5]),
  'a version of two numbers': (d) => (d.releases[0].version = '12.0'),
  'a version with a suffix': (d) => (d.releases[0].version = '12.0.1-rc1'),
  'a date that does not exist': (d) => (d.releases[0].date = '2026-02-30'),
  'a date in another form': (d) => (d.releases[0].date = '21/12/2026'),
  'an empty network': (d) => (d.releases[0].network = ' '),
  'a tag with a space': (d) => (d.releases[0].tag = 'dojo 12'),
  'no en title': (d) => (d.releases[0].title = { ja: 'x' }),
  'a title that is not text': (d) => (d.releases[0].title.en = 5),
  'a title of 201 characters': (d) =>
    (d.releases[0].title.en = 'x'.repeat(201)),
  'a title that is a string': (d) => (d.releases[0].title = 'x'),
  'no en notes': (d) => (d.releases[0].notes = { ja: 'releases/a.md' }),
  'a bad notes path': (d) => (d.releases[0].notes.en = '../a.md'),
  'a bad language code': (d) => (d.releases[0].title['E N'] = 'x'),
  'a repeated version': (d) => d.releases.push(copy(d.releases[0])),
}
for (const [what, mutate] of Object.entries(mutations)) {
  test(`readIndex rejects the whole index for ${what}`, () => {
    const data = copy(index)
    mutate(data)
    assert.throws(() => readIndex(data, BASE))
  })
}

test('one bad entry makes the whole index unusable', () => {
  const data = copy(index)
  data.releases.push({ ...copy(entry), version: '12.0.2', date: 'x' })
  assert.throws(() => readIndex(data, BASE))
})

// Ordering.
test('releases are ordered newest first by version number, not by text', () => {
  assert.ok(compareVersions('12.0.10', '12.0.9') > 0)
  assert.ok(compareVersions('12.1.0', '12.0.10') > 0)
  assert.ok(compareVersions('13.0.0', '12.9.9') > 0)
  assert.equal(compareVersions('12.0.1', '12.0.1'), 0)
  const data = {
    releases: ['12.0.9', '12.0.10', '9.9.9', '12.1.0'].map((version) => ({
      ...copy(entry),
      version,
    })),
  }
  assert.deepEqual(
    readIndex(data, BASE).map((r) => r.version),
    ['12.1.0', '12.0.10', '12.0.9', '9.9.9'],
  )
})

// The release shown.
test('choose names the release of the query, the newest without one, and null for an unknown version', () => {
  const list = readIndex(
    {
      releases: ['12.0.1', '12.0.2'].map((version) => ({
        ...copy(entry),
        version,
      })),
    },
    BASE,
  )
  assert.equal(choose(list, null).version, '12.0.2')
  assert.equal(choose(list, '12.0.1').version, '12.0.1')
  assert.equal(choose(list, '12.0.3'), null)
  assert.equal(choose(list, ''), null)
  assert.equal(choose([], null), null)
})

// Language.
test('pick uses the language of the page when the entry has it and English otherwise', () => {
  const map = { en: 'English', ja: 'Japanese' }
  assert.deepEqual(pick(map, 'ja'), { value: 'Japanese', lang: 'ja' })
  assert.deepEqual(pick(map, 'de'), { value: 'English', lang: 'en' })
  assert.deepEqual(pick({ en: 'English' }, 'en'), {
    value: 'English',
    lang: 'en',
  })
})

test('formatDate writes the date as the catalogue says', () => {
  assert.equal(
    formatDate('2026-12-21', i18n.en.global.date),
    '21 December 2026',
  )
  assert.equal(formatDate('2026-01-05', i18n.en.global.date), '5 January 2026')
})

// Loading: states.
const reply =
  (status, body, headers = {}) =>
  async () =>
    new Response(body, { status, headers })
async function withFetch(fn, run) {
  const real = globalThis.fetch
  globalThis.fetch = fn
  const quiet = console.error
  console.error = () => {}
  try {
    return await run()
  } finally {
    globalThis.fetch = real
    console.error = quiet
  }
}

test('loadIndex is ready for a good index', async () => {
  const got = await withFetch(reply(200, JSON.stringify(index)), () =>
    loadIndex(INDEX),
  )
  assert.equal(got.state, 'ready')
  assert.equal(got.releases[0].version, '12.0.1')
})

test('loadIndex asks for a fresh copy, as the download page does', async () => {
  let seen
  await withFetch(
    async (url, options) => {
      seen = { url: String(url), options }
      return new Response('{"releases":[]}')
    },
    () => loadIndex(INDEX),
  )
  assert.equal(seen.options.cache, 'no-store')
  assert.match(seen.url, /^https:\/\/[^?]*\?t=\d+$/)
})

test('loadIndex says none when the host answers 404', async () => {
  const got = await withFetch(reply(404, ''), () => loadIndex(INDEX))
  assert.deepEqual(got, { state: 'none' })
})

test('loadIndex says none for an index that lists no release', async () => {
  const got = await withFetch(reply(200, '{"releases":[]}'), () =>
    loadIndex(INDEX),
  )
  assert.deepEqual(got, { state: 'none' })
})

for (const status of [403, 500, 503]) {
  test(`loadIndex says failed for ${status}`, async () => {
    const got = await withFetch(reply(status, ''), () => loadIndex(INDEX))
    assert.deepEqual(got, { state: 'failed' })
  })
}

test('loadIndex says failed on a network error', async () => {
  const got = await withFetch(
    async () => {
      throw new TypeError('network down')
    },
    () => loadIndex(INDEX),
  )
  assert.deepEqual(got, { state: 'failed' })
})

test('loadIndex says failed for a request that stalls', async () => {
  const stalls = (url, { signal }) =>
    new Promise((resolve, reject) =>
      signal.addEventListener('abort', () => reject(new Error('aborted'))),
    )
  const got = await withFetch(stalls, () => loadIndex(INDEX, 20))
  assert.deepEqual(got, { state: 'failed' })
})

for (const [what, body] of [
  ['text that is not JSON', 'not json'],
  ['JSON that is not an index', '{"platforms":{}}'],
  ['an index with a bad entry', JSON.stringify({ releases: [{ version: 1 }] })],
  [
    'an index with a bad notes path',
    JSON.stringify({ releases: [{ ...entry, notes: { en: '/x.md' } }] }),
  ],
]) {
  test(`loadIndex says invalid for ${what}`, async () => {
    const got = await withFetch(reply(200, body), () => loadIndex(INDEX))
    assert.deepEqual(got, { state: 'invalid' })
  })
}

test('loadNotes reads the text, and says failed for a missing, unreachable or unreadable file', async () => {
  const url = notesUrl('releases/12.0.1/notes-en.md', BASE).href
  assert.deepEqual(await withFetch(reply(200, '# Hi'), () => loadNotes(url)), {
    state: 'ready',
    text: '# Hi',
  })
  for (const status of [404, 500])
    assert.deepEqual(await withFetch(reply(status, ''), () => loadNotes(url)), {
      state: 'failed',
    })
  assert.deepEqual(
    await withFetch(reply(200, new Uint8Array([0xff, 0xfe, 0x41])), () =>
      loadNotes(url),
    ),
    { state: 'failed' },
  )
})

// Size limits.
const big = (n) => 'a'.repeat(n)
test('the limit is 256 KB', () => assert.equal(MAX_BYTES, 262144))

test('the index is refused over 256 KB and accepted at the limit', async () => {
  const pad = (n) => JSON.stringify({ releases: [entry], pad: big(n) })
  const fits = MAX_BYTES - pad(0).length
  assert.equal(pad(fits).length, MAX_BYTES)
  assert.equal(
    (await withFetch(reply(200, pad(fits)), () => loadIndex(INDEX))).state,
    'ready',
  )
  assert.equal(
    (await withFetch(reply(200, pad(fits + 1)), () => loadIndex(INDEX))).state,
    'failed',
  )
})

test('notes are refused over 256 KB and accepted at the limit', async () => {
  const url = notesUrl('releases/a/notes-en.md', BASE).href
  assert.equal(
    (await withFetch(reply(200, big(MAX_BYTES)), () => loadNotes(url))).state,
    'ready',
  )
  assert.equal(
    (await withFetch(reply(200, big(MAX_BYTES + 1)), () => loadNotes(url)))
      .state,
    'failed',
  )
})

test('a declared length over the limit is refused before the body is read', async () => {
  let read = false
  const resp = {
    headers: new Headers({ 'content-length': String(MAX_BYTES + 1) }),
    get body() {
      read = true
      return null
    },
  }
  await assert.rejects(readLimited(resp))
  assert.equal(read, false)
})

test('a body that is longer than it declared is stopped while it is read', async () => {
  let cancelled = false
  const chunk = new Uint8Array(100 * 1024)
  let sent = 0
  const body = new ReadableStream({
    pull(controller) {
      if (sent++ < 100) controller.enqueue(chunk)
      else controller.close()
    },
    cancel() {
      cancelled = true
    },
  })
  await assert.rejects(readLimited({ headers: new Headers(), body }))
  assert.ok(cancelled)
  assert.ok(sent < 10)
})

// Hostile notes.
const render = (text) => renderNotes(text, markdownit)

test('raw HTML in the notes is shown as text', () => {
  const html = render(
    '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n<a href="https://x.example" onclick="y()">z</a>\n\n<b>bold</b>',
  )
  assert.doesNotMatch(html, /<(script|img|b)\b/)
  assert.doesNotMatch(html, /<a href="https:\/\/x\.example" onclick/)
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/)
})

test('javascript:, data: and other non-https links are not made into links', () => {
  for (const url of [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    'file:///etc/passwd',
    'http://insecure.example/',
    '//evil.example/',
    '/relative',
    'mailto:a@b.example',
  ]) {
    const html = render(`[click](${url})\n\n<${url}>`)
    assert.doesNotMatch(html, /<a\b/, url)
  }
})

test('an https link is kept and carries rel="noopener noreferrer"', () => {
  const html = render('[a](https://example.org/x) and https://example.org/y.')
  assert.equal(html.match(/<a /g).length, 2)
  assert.equal(html.match(/rel="noopener noreferrer"/g).length, 2)
  assert.match(
    html,
    /<a href="https:\/\/example\.org\/x" rel="noopener noreferrer">a<\/a>/,
  )
  assert.match(html, /href="https:\/\/example\.org\/y"/)
})

test('image syntax makes no image', () => {
  for (const text of [
    '![alt](https://example.org/a.png)',
    '![alt](javascript:alert(1))',
    '![alt][ref]\n\n[ref]: https://example.org/a.png',
    '<img src="https://example.org/a.png">',
  ])
    assert.doesNotMatch(render(text), /<img\b/, text)
})

test('no output carries an event handler, style, script or iframe', () => {
  const html = render(
    [
      '| a | b |',
      '| :-- | --: |',
      '| <svg onload=x> | `<iframe src=x>` |',
      '',
      '[x](https://example.org "t\\" onmouseover=\\"y")',
      '',
      '```html',
      '<script>x</script>',
      '```',
    ].join('\n'),
  )
  assert.doesNotMatch(html, /<(script|iframe|svg|style|img|object)\b/)
  // Attribute values are quoted and escaped, so what is checked is the tags
  // with their values taken out.
  const tags = (html.match(/<[^>]*>/g) || []).map((t) =>
    t.replace(/"[^"]*"/g, '""'),
  )
  assert.ok(tags.length > 5)
  for (const tag of tags) assert.doesNotMatch(tag, /\s(style|on[a-z]+)=/i, tag)
})

test('file names that look like addresses are not linked', () => {
  const html = render(
    'daedalus-12.0.1-x86_64-linux.bin and feed.daedaluswallet.io and a@b.example',
  )
  assert.doesNotMatch(html, /<a\b/)
})

test('notes keep tables, inline code and the fingerprint with its double space', () => {
  const html = render(
    '| File | For |\n| --- | --- |\n| a.exe | Windows |\n\nUse `A8D3 7743  B06F`.',
  )
  assert.match(html, /<table>[\s\S]*<td>a\.exe<\/td>[\s\S]*<\/table>/)
  assert.ok(html.includes('<code>A8D3 7743  B06F</code>'))
})

test('headings are written one level lower than the notes give them', () => {
  const html = render('# One\n\n## Two\n\n###### Six')
  assert.match(html, /<h2>One<\/h2>/)
  assert.match(html, /<h3>Two<\/h3>/)
  assert.match(html, /<h6>Six<\/h6>/)
})

// The script on a stand-in page: every element records what is written to it.
function fakeEl(attrs = {}) {
  const el = {
    dataset: {},
    hidden: false,
    textContent: '',
    attrs: { ...attrs },
    children: [],
    setAttribute(k, v) {
      this.attrs[k] = v
    },
    removeAttribute(k) {
      delete this.attrs[k]
    },
    append(...c) {
      this.children.push(...c)
    },
    replaceChildren(...c) {
      this.children = c
    },
    set scope(v) {},
    set href(v) {
      this.attrs.href = v
    },
  }
  return el
}

async function runInit(search, replies, strings = {}) {
  const slots = {}
  const whens = ['loading', 'none', 'failed', 'invalid', 'ready'].map((w) => {
    const e = fakeEl()
    e.dataset.when = w
    return e
  })
  const noteStates = ['loading', 'failed'].map((w) => {
    const e = fakeEl()
    e.dataset.notesWhen = w
    return e
  })
  const root = fakeEl()
  root.dataset = {
    index: INDEX,
    lang: strings.lang || 'en',
    path: '/releases/',
    date: JSON.stringify(i18n.en.global.date),
  }
  root.querySelector = (sel) => {
    const name = /data-slot="([^"]+)"/.exec(sel)[1]
    return (slots[name] ||= fakeEl())
  }
  root.querySelectorAll = (sel) =>
    sel === '[data-when]'
      ? whens
      : sel === '[data-notes-when]'
        ? noteStates
        : []
  const real = {
    document: globalThis.document,
    DOMParser: globalThis.DOMParser,
    location: globalThis.location,
    markdownit: globalThis.markdownit,
    fetch: globalThis.fetch,
  }
  globalThis.document = {
    querySelector: () => root,
    createElement: () => fakeEl(),
  }
  globalThis.DOMParser = class {
    parseFromString(html) {
      return { body: { childNodes: [{ html }] } }
    }
  }
  globalThis.location = { search }
  globalThis.markdownit = markdownit
  globalThis.fetch = async (url) => {
    const u = new URL(url)
    const hit = replies[u.pathname]
    return hit
      ? new Response(hit.body, { status: hit.status || 200 })
      : new Response('', { status: 404 })
  }
  const quiet = console.error
  console.error = () => {}
  try {
    await init()
  } finally {
    console.error = quiet
    Object.assign(globalThis, real)
    for (const k of Object.keys(real))
      if (real[k] === undefined) delete globalThis[k]
  }
  const shown = (list, key) =>
    list.filter((e) => !e.hidden).map((e) => e.dataset[key])
  return {
    page: shown(whens, 'when'),
    notes: shown(noteStates, 'notesWhen'),
    slots,
    root,
  }
}

const INDEX_PATH = new URL(INDEX).pathname
const NOTES_PATH = '/dojo/releases/12.0.1/notes-en.md'
const twoReleases = JSON.stringify({
  releases: [
    entry,
    {
      ...copy(entry),
      version: '12.0.2',
      notes: { en: 'releases/12.0.2/notes-en.md' },
    },
  ],
})

test('the page shows the newest release and its rendered notes when none is named', async () => {
  const r = await runInit('', {
    [INDEX_PATH]: { body: twoReleases },
    '/dojo/releases/12.0.2/notes-en.md': {
      body: '## Hi\n\n<script>x</script>',
    },
  })
  assert.deepEqual(r.page, ['ready'])
  assert.deepEqual(r.notes, [])
  assert.equal(r.slots.version.textContent, '12.0.2')
  assert.equal(r.slots.date.textContent, '21 December 2026')
  assert.equal(r.slots.network.textContent, 'Musashi')
  assert.equal(r.slots.tag.textContent, 'dojo-12.0.1')
  assert.equal(r.slots.notes.hidden, false)
  const html = r.slots.notes.children[0].html
  assert.match(html, /<h3>Hi<\/h3>/)
  assert.doesNotMatch(html, /<script/)
  assert.equal(r.slots.notes.attrs.lang, undefined)
  const rows = r.slots.list.children
  assert.deepEqual(
    rows.map((row) => row.children[0].children[0].textContent),
    ['12.0.2', '12.0.1'],
  )
  assert.equal(
    rows[0].children[0].children[0].attrs.href,
    '/releases/?v=12.0.2',
  )
})

test('the page shows the release named in the query', async () => {
  const r = await runInit('?v=12.0.1', {
    [INDEX_PATH]: { body: twoReleases },
    [NOTES_PATH]: { body: 'Notes.' },
  })
  assert.equal(r.slots.version.textContent, '12.0.1')
  assert.match(r.slots.notes.children[0].html, /Notes\./)
})

test('a version not in the index gives the not found line and the list', async () => {
  const r = await runInit('?v=9.9.9', { [INDEX_PATH]: { body: twoReleases } })
  assert.deepEqual(r.page, ['ready'])
  assert.equal(r.slots['not-found'].hidden, false)
  assert.equal(r.slots.release, undefined)
  assert.equal(r.slots.list.children.length, 2)
})

test('notes that cannot be loaded give the notes failed line and keep the list', async () => {
  const r = await runInit('', { [INDEX_PATH]: { body: twoReleases } })
  assert.deepEqual(r.page, ['ready'])
  assert.deepEqual(r.notes, ['failed'])
  assert.equal(r.slots.notes.hidden, true)
  assert.equal(r.slots.list.children.length, 2)
})

test('a language the entry lacks shows the English entry marked lang="en"', async () => {
  const r = await runInit(
    '',
    {
      [INDEX_PATH]: { body: twoReleases },
      '/dojo/releases/12.0.2/notes-en.md': { body: 'x' },
    },
    { lang: 'ja' },
  )
  assert.equal(r.slots.title.attrs.lang, 'en')
  assert.equal(r.slots.notes.attrs.lang, 'en')
})

for (const [what, replies, want] of [
  ['no index yet', {}, 'none'],
  [
    'an unreachable index',
    { [INDEX_PATH]: { status: 500, body: '' } },
    'failed',
  ],
  [
    'a malformed index',
    { [INDEX_PATH]: { body: '{"releases":[{}]}' } },
    'invalid',
  ],
]) {
  test(`the page shows only the ${want} state for ${what}`, async () => {
    const r = await runInit('', replies)
    assert.deepEqual(r.page, [want])
  })
}

// The built page.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dojo-releases-'))
fs.cpSync(path.join(ROOT, 'dojo'), path.join(tmp, 'dojo'), {
  recursive: true,
  filter: (src) => !src.startsWith(path.join(ROOT, 'dojo', 'test')),
})
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules'))
execFileSync(
  process.execPath,
  [
    path.join(ROOT, 'node_modules/@11ty/eleventy/cmd.cjs'),
    '--config=dojo/eleventy.config.js',
    '--quiet',
  ],
  { cwd: tmp, stdio: 'pipe' },
)
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const site = path.join(tmp, '_site-dojo')
const read = (rel) => fs.readFileSync(path.join(site, rel), 'utf8')

test('the page is static, holds all four manifest states and names its index', () => {
  const html = read('releases/index.html')
  assert.match(html, /<h1>Release notes<\/h1>/)
  assert.ok(html.includes(`data-index="${INDEX}"`))
  const live = /<div aria-live="polite">([\s\S]*?)<\/div>/.exec(html)[1]
  const lines = live
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
    .match(/<p\b[^>]*>/g)
  assert.deepEqual(
    lines
      .filter((tag) => tag.includes('data-when'))
      .map((tag) => /data-when="(\w+)"/.exec(tag)[1]),
    ['loading', 'none', 'failed', 'invalid'],
  )
  // The lines that appear after the page has loaded are in the live region too.
  assert.ok(lines.some((tag) => tag.includes('data-slot="not-found"')))
  assert.ok(lines.some((tag) => tag.includes('data-notes-when="failed"')))
  for (const tag of lines.filter(
    (tag) => !tag.includes('data-notes-when="loading"'),
  ))
    assert.match(tag, /\shidden(\s|>)/)
  assert.match(html, /<noscript><p>[^<]*JavaScript\.<\/p><\/noscript>/)
  assert.ok(html.includes('data-notes-when="loading"'))
  assert.ok(html.indexOf('<h2 data-slot="title">') > 0)
})

test('the page loads only its own two scripts, in order, and no other page loads them', () => {
  const html = read('releases/index.html')
  const scripts = [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)]
  assert.deepEqual(
    scripts.map((m) => m[1].replace(/\?v=[0-9a-f]{10}$/, '')),
    ['/assets/markdown-it.min.js', '/assets/releases.js'],
  )
  assert.equal(html.match(/<script/g).length, 2)
  for (const rel of ['index.html', 'networks/index.html', 'help/index.html'])
    assert.doesNotMatch(read(rel), /releases\.js|markdown-it/, rel)
})

test('the served markdown-it is the installed package, byte for byte', () => {
  const served = fs.readFileSync(path.join(site, 'assets/markdown-it.min.js'))
  const installed = fs.readFileSync(
    path.join(
      ROOT,
      'node_modules/markdown-it/dist/browser/markdown-it.umd.min.js',
    ),
  )
  assert.ok(served.equals(installed))
  assert.match(
    served.toString(),
    /globalThis[\s\S]{0,40}markdownit/,
    'it sets the markdownit global',
  )
})

test('every release link target of the page and the navigation exists', () => {
  for (const rel of [
    'index.html',
    'download/index.html',
    'releases/index.html',
  ]) {
    const html = read(rel)
    assert.match(html, /<a href="\/releases\/"[^>]*>Release notes<\/a>/, rel)
    for (const [, href] of html.matchAll(/href="(\/[^"?#]*)[^"]*"/g)) {
      const target = href.endsWith('/') ? `${href}index.html` : href
      assert.ok(fs.existsSync(path.join(site, target)), `${rel} links ${href}`)
    }
  }
})

test('the download page links the release notes below the file list', () => {
  const html = read('download/index.html')
  assert.ok(
    html.indexOf('<p class="releases-link"') >
      html.indexOf('data-slot="files"'),
  )
  assert.match(
    html,
    /<p class="releases-link" data-releases-link>[^<]*<a href="\/releases\/">release notes<\/a>\.<\/p>/,
  )
})

// The content security policy: scripts, styles, images and fonts from the
// page's own origin and connections to the downloads host only.
test('the page and the headers keep to the content security policy', () => {
  const headers = fs.readFileSync(
    path.join(ROOT, 'dojo/static/_headers'),
    'utf8',
  )
  const policy = headers.match(/Content-Security-Policy:(.*)/)[1]
  assert.match(policy, /default-src 'none'/)
  assert.match(policy, /script-src 'self'(;|$)/)
  assert.ok(
    policy
      .match(/connect-src ([^;]*)/)[1]
      .split(/\s+/)
      .includes(new URL(INDEX).origin),
  )
  const html = read('releases/index.html')
  assert.doesNotMatch(html, /<style|\sstyle=|\son[a-z]+=/i)
  assert.doesNotMatch(html, /<(iframe|object|embed|form|video|audio)\b/i)
  for (const tag of html.match(/<(?:link|img|source|script)\b[^>]*>/g)) {
    if (/rel="(canonical|alternate)"/.test(tag)) continue
    assert.doesNotMatch(tag, /(?:src|href)="(?:https?:)?\/\//, tag)
  }
  for (const file of ['releases.js', 'markdown-it.min.js'])
    assert.doesNotMatch(
      fs.readFileSync(path.join(site, 'assets', file), 'utf8'),
      /\beval\(|new Function\(/,
      file,
    )
})

test('the script writes no markup but the rendered notes', () => {
  const source = fs.readFileSync(
    path.join(ROOT, 'dojo/static/assets/releases.js'),
    'utf8',
  )
  assert.doesNotMatch(
    source,
    /innerHTML|outerHTML|insertAdjacentHTML|document\.write/,
  )
  assert.equal(source.match(/DOMParser/g).length, 1)
})

test('the index and language rules work where Object.hasOwn is missing', () => {
  const { hasOwn } = Object
  delete Object.hasOwn
  try {
    assert.equal(readIndex(copy(index), BASE).length, 1)
    assert.equal(pick({ en: 'a', ja: 'b' }, 'ja').value, 'b')
    assert.equal(pick({ en: 'a' }, 'ja').lang, 'en')
  } finally {
    Object.hasOwn = hasOwn
  }
})

test('a notes file of 100000 top-level nodes is shown, one node at a time', async () => {
  const text = Array.from({ length: 100000 }, (_, i) => `p${i}`).join('\n\n')
  const html = renderNotes(text, markdownit)
  const nodes = Array.from({ length: 100000 }, (_, i) => ({ i }))
  const target = fakeEl()
  const calls = []
  target.append = (...c) => calls.push(c.length)
  target.replaceChildren = (...c) => calls.push(c.length)
  assert.ok(html.length > 100000)
  // The script's own insertion, on a stand-in with that many nodes.
  const real = { DOMParser: globalThis.DOMParser }
  globalThis.DOMParser = class {
    parseFromString() {
      return { body: { childNodes: nodes } }
    }
  }
  try {
    const root = fakeEl()
    root.querySelector = () => target
    const { renderNotesInto } = require('../static/assets/releases.js')
    renderNotesInto(root, html, 'en', { lang: 'en' })
  } finally {
    globalThis.DOMParser = real.DOMParser
  }
  assert.equal(calls[0], 0)
  assert.equal(calls.length, 100001)
  assert.ok(calls.slice(1).every((n) => n === 1))
})
