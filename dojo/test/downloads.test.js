// Unit tests for the Dojo download script's manifest reader.
// Run with: node --test dojo/test/downloads.test.js
const test = require('node:test')
const assert = require('node:assert/strict')

const {
  readManifest,
  formatSize,
  versionsOf,
  isArmoredSignature,
  loadManifest,
  readSize,
  init,
  renderFiles,
  fill,
  format,
  homeView,
  filesView,
  sizeText,
  releasesHref,
} = require('../static/assets/downloads.js')
const catalogue = require('../src/_data/i18n.js').en.global.script
const unsigned = require('./fixtures/unsigned.json')
const signed = require('./fixtures/signed.json')

const MANIFEST =
  'https://daedalus-downloads.se7enlabs.org/dojo/daedalus-latest-version.json'
const copy = (value) => JSON.parse(JSON.stringify(value))
// The page's strings, as the page hands them to the script.
const t = { lang: 'en', strings: catalogue, networks: 'Musashi Dojo' }

test('readManifest lists Windows first, then Linux in release-tool order', () => {
  const files = readManifest(unsigned, MANIFEST)
  assert.deepEqual(
    files.map((f) => catalogue.files[f.id].label),
    [
      'Windows installer (.exe)',
      '.deb package',
      '.rpm package',
      '.pkg.tar.zst package',
      'Self-extracting installer (.bin)',
    ],
  )
  assert.equal(
    files[0].name,
    'daedalus-99.0.0-1-dojo-0000000-x86_64-windows.exe',
  )
  assert.ok(files.every((f) => f.signature === null))
  assert.deepEqual(versionsOf(files), ['99.0.0'])
})

test('readManifest keeps a signature and places macOS between Windows and Linux', () => {
  const files = readManifest(signed, MANIFEST)
  assert.deepEqual(
    files.map((f) => f.os),
    ['windows', 'macos', 'linux', 'linux', 'linux', 'linux'],
  )
  assert.match(files[0].signature, /^-----BEGIN PGP SIGNATURE-----/)
  assert.equal(files[1].signature, null)
})

test('readManifest treats a missing signature field as unsigned', () => {
  const data = copy(unsigned)
  delete data.platforms.windows.exe.signature
  assert.equal(readManifest(data, MANIFEST)[0].signature, null)
})

test('readManifest lowercases the SHA-256', () => {
  const data = copy(unsigned)
  data.platforms.windows.exe.SHA256 =
    data.platforms.windows.exe.SHA256.toUpperCase()
  assert.match(readManifest(data, MANIFEST)[0].sha256, /^[0-9a-f]{64}$/)
})

test('readManifest ignores keys outside the release tool format', () => {
  const data = copy(unsigned)
  data.platforms.linux.appimage = { URL: 'not a url' }
  assert.equal(readManifest(data, MANIFEST).length, 5)
})

const rejects = {
  'an http URL': (e) => {
    e.URL = e.URL.replace('https:', 'http:')
  },
  'another host': (e) => {
    e.URL = e.URL.replace('daedalus-downloads.se7enlabs.org', 'example.org')
  },
  'another directory': (e) => {
    e.URL = e.URL.replace('/dojo/', '/mainnet/')
  },
  'a fragment': (e) => {
    e.URL += '#x'
  },
  'a file name of another kind of file': (e) => {
    e.URL = e.URL.replace(/\.rpm$/, '.deb')
  },
  'a subdirectory': (e) => {
    e.URL = e.URL.replace('/dojo/', '/dojo/old/')
  },
  'a query string': (e) => {
    e.URL += '?x=1'
  },
  'credentials in the URL': (e) => {
    e.URL = e.URL.replace('https://', 'https://user@')
  },
  'markup in the file name': (e) => {
    e.URL = e.URL.replace(/\.rpm$/, '%3Cimg%3E.rpm')
  },
  'a missing URL': (e) => {
    delete e.URL
  },
  'a short SHA-256': (e) => {
    e.SHA256 = e.SHA256.slice(1)
  },
  'a non-hex SHA-256': (e) => {
    e.SHA256 = 'g' + e.SHA256.slice(1)
  },
  'markup in the version': (e) => {
    e.version = '<b>1</b>'
  },
  'a number as the version': (e) => {
    e.version = 1
  },
  'a signature that is the begin line alone': (e) => {
    e.signature = '-----BEGIN PGP SIGNATURE-----'
  },
  'a signature that is not armoured': (e) => {
    e.signature = '<script>alert(1)</script>'
  },
  'a signature that is not a string': (e) => {
    e.signature = {}
  },
}

for (const [what, change] of Object.entries(rejects)) {
  test(`readManifest rejects the whole manifest for ${what}`, () => {
    const data = copy(unsigned)
    change(data.platforms.linux.rpm)
    assert.throws(() => readManifest(data, MANIFEST))
  })
}

test('readManifest rejects a manifest with no usable platforms', () => {
  assert.throws(() => readManifest(null, MANIFEST))
  assert.throws(() => readManifest({}, MANIFEST))
  assert.throws(() => readManifest({ platforms: {} }, MANIFEST))
  // A flat entry directly under a platform, with no format key, is not usable.
  assert.throws(() =>
    readManifest(
      { platforms: { windows: unsigned.platforms.windows.exe } },
      MANIFEST,
    ),
  )
})

test('formatSize uses decimal units', () => {
  assert.equal(formatSize(570684680, t), '570.7 MB')
  assert.equal(formatSize(1234567890, t), '1.23 GB')
  assert.equal(formatSize(2048, t), '2.0 kB')
  assert.equal(formatSize(512, t), '512 bytes')
  assert.equal(formatSize(-1, t), null)
  assert.equal(formatSize(1.5, t), null)
})

test('formatSize rounds as toFixed does, then writes the number for the language', () => {
  assert.equal(formatSize(1450000, t), '1.4 MB')
  assert.equal(formatSize(1000, t), '1.0 kB')
  assert.equal(formatSize(1234567890, { ...t, lang: 'de' }), '1,23 GB')
})

test('sizeText says so when the size could not be read', () => {
  assert.equal(sizeText(null, t), 'Not available')
  assert.equal(sizeText(2048, t), '2.0 kB')
})

test('format fills named placeholders and leaves unknown ones', () => {
  assert.equal(format('{a} of {b}, {c}', { a: 1, b: 'two' }), '1 of two, {c}')
  assert.equal(format('{a}{a}', { a: '$&' }), '$&$&')
  assert.equal(format('{toString} {a}', { a: 1 }), '{toString} 1')
})

test('homeView names the build and gives one button per file', () => {
  const view = homeView(readManifest(signed, MANIFEST), t)
  assert.equal(view.buildLine, 'Daedalus Dojo 99.0.0 for Musashi Dojo')
  assert.deepEqual(
    view.groups.map((g) => [g.heading, g.buttons.map((b) => b.text)]),
    [
      ['Windows', ['.exe']],
      ['macOS', ['Apple Silicon']],
      ['Linux', ['.deb', '.rpm', '.pkg.tar.zst', '.bin']],
    ],
  )
  assert.equal(
    view.groups[0].buttons[0].aria,
    'Download for Windows, Windows installer (.exe)',
  )
})

test('filesView says which statement about signatures applies', () => {
  const none = filesView(readManifest(unsigned, MANIFEST), t)
  assert.equal(none.unsigned, 'all')
  assert.equal(none.buildLine, 'Daedalus Dojo 99.0.0')
  assert.equal(
    none.groups[0].files[0].aria,
    'Download Windows installer (.exe)',
  )
  assert.equal(filesView(readManifest(signed, MANIFEST), t).unsigned, 'some')
  const data = copy(signed)
  for (const group of Object.values(data.platforms))
    for (const entry of Object.values(group))
      entry.signature = signed.platforms.windows.exe.signature
  assert.equal(filesView(readManifest(data, MANIFEST), t).unsigned, null)
})

test('filesView shows the signing key line when at least one file is signed', () => {
  const none = filesView(readManifest(unsigned, MANIFEST), t)
  assert.equal(none.showSigningKey, false)
  assert.equal(
    filesView(readManifest(signed, MANIFEST), t).showSigningKey,
    true,
  )
  const data = copy(signed)
  for (const group of Object.values(data.platforms))
    for (const entry of Object.values(group))
      entry.signature = signed.platforms.windows.exe.signature
  assert.equal(filesView(readManifest(data, MANIFEST), t).showSigningKey, true)
})

test('the signing key line writes the fingerprint and the address as text', () => {
  const { signingKey } = require('../src/_data/downloads.js')
  const { fillHtml } = require('../markup.js')
  const line = require('../src/_data/i18n.js').en.pages.download.signing_key
  assert.equal(
    signingKey.fingerprint,
    'A8D3 7743 03A3 F187 834A  B06F D6C7 5A49 59F9 886F',
  )
  assert.equal(signingKey.url, 'https://github.com/Crypto2099.gpg')
  const html = fillHtml(line, {
    fingerprint: { code: signingKey.fingerprint },
    link: { href: signingKey.url, text: signingKey.url },
  })
  assert.equal(
    html,
    'The signatures are made with the OpenPGP key whose fingerprint is ' +
      '<code>A8D3 7743 03A3 F187 834A  B06F D6C7 5A49 59F9 886F</code>. ' +
      'Download the public key from ' +
      '<a href="https://github.com/Crypto2099.gpg">https://github.com/Crypto2099.gpg</a>.',
  )
})

test("filesView shows each file's version only when versions differ", () => {
  assert.equal(
    filesView(readManifest(unsigned, MANIFEST), t).showVersions,
    false,
  )
  const data = copy(unsigned)
  data.platforms.linux.deb.version = '98.0.0'
  const view = filesView(readManifest(data, MANIFEST), t)
  assert.equal(view.showVersions, true)
  assert.equal(view.buildLine, 'Daedalus Dojo 99.0.0, 98.0.0')
})

// Windows installer entry at the given URL, in the nested release tool format.
function windowsAt(url) {
  const data = copy(unsigned)
  data.platforms = { windows: { exe: { ...unsigned.platforms.windows.exe } } }
  data.platforms.windows.exe.URL = url
  return data
}

const HOST = 'https://daedalus-downloads.se7enlabs.org'

test('readManifest accepts a file directly in the manifest directory', () => {
  assert.equal(
    readManifest(windowsAt(`${HOST}/dojo/a.exe`), MANIFEST).length,
    1,
  )
})

for (const [what, url] of Object.entries({
  'a directory whose name is as long as the manifest directory': `${HOST}/main/a.exe`,
  'a directory with a shorter name': `${HOST}/doj/a.exe`,
  'a sibling directory that starts with the manifest directory name': `${HOST}/dojox/a.exe`,
  'the root of the host': `${HOST}/aaaaaa.exe`,
  'a path that climbs out of the manifest directory': `${HOST}/dojo/../x/aaaaaaa.exe`,
  'an encoded path that climbs out of the manifest directory': `${HOST}/dojo/%2e%2e/x/aaaaaaa.exe`,
})) {
  test(`readManifest rejects a file in ${what}`, () => {
    assert.throws(() => readManifest(windowsAt(url), MANIFEST))
  })
}

test('readManifest ties each slot to its kind of file', () => {
  const at = (slot, name) => {
    const data = copy(signed)
    const [os, format] = slot
    data.platforms[os][format] ??= copy(data.platforms.macos.aarch64)
    data.platforms[os][format].URL = `${HOST}/dojo/${name}`
    return data
  }
  const win = ['windows', 'exe']
  assert.throws(() => readManifest(at(win, 'a.html'), MANIFEST))
  assert.throws(() =>
    readManifest(at(win, 'daedalus-latest-version.json'), MANIFEST),
  )
  assert.throws(() =>
    readManifest(at(['linux', 'bin'], 'a.pkg.tar.zst'), MANIFEST),
  )
  assert.throws(() => readManifest(at(['linux', 'arch'], 'a.bin'), MANIFEST))
  assert.throws(() =>
    readManifest(at(['macos', 'aarch64'], 'a-x86_64-darwin.pkg'), MANIFEST),
  )
  assert.throws(() =>
    readManifest(at(['macos', 'x86_64'], 'a-aarch64-darwin.pkg'), MANIFEST),
  )
  assert.throws(() =>
    readManifest(at(['macos', 'aarch64'], 'a-aarch64-darwin.exe'), MANIFEST),
  )
  assert.equal(
    readManifest(at(['macos', 'x86_64'], 'a-x86_64-darwin.pkg'), MANIFEST)
      .length,
    7,
  )
})

const BEGIN = '-----BEGIN PGP SIGNATURE-----'
const END = '-----END PGP SIGNATURE-----'
const BODY = 'Zml4dHVyZSBzaWduYXR1cmUsIG5vdCBhIHJlYWwgb25l'
const block = (lines, eol = '\n') => lines.join(eol)

test('isArmoredSignature accepts a complete block with LF or CRLF line ends', () => {
  const lines = [BEGIN, '', BODY, '=AAAA', END]
  assert.equal(isArmoredSignature(block(lines)), true)
  assert.equal(isArmoredSignature(block(lines) + '\n'), true)
  assert.equal(isArmoredSignature(block(lines, '\r\n')), true)
  assert.equal(isArmoredSignature(block(lines, '\r\n') + '\r\n'), true)
})

test('isArmoredSignature accepts armour headers, a body of several lines and no checksum', () => {
  const full = 'A'.repeat(76)
  assert.equal(
    isArmoredSignature(
      block([
        BEGIN,
        'Version: GnuPG v2',
        'Comment: x y',
        '',
        full,
        full,
        BODY,
        END,
      ]),
    ),
    true,
  )
})

for (const [what, text] of Object.entries({
  'the begin line alone': BEGIN,
  'a header with no body': block([BEGIN, '', END]),
  'a begin line and a blank line': block([BEGIN, '']),
  'a missing end line': block([BEGIN, '', BODY, '=AAAA']),
  'an end line that is cut short': block([
    BEGIN,
    '',
    BODY,
    '=AAAA',
    END.slice(0, -2),
  ]),
  'text before the block': 'x\n' + block([BEGIN, '', BODY, END]),
  'text after the block': block([BEGIN, '', BODY, END]) + '\nx',
  'a second block': block([BEGIN, '', BODY, END, BEGIN, '', BODY, END]),
  'a missing blank line': block([BEGIN, BODY, END]),
  'a missing blank line before a longer body': block([BEGIN, BODY, BODY, END]),
  'a blank line inside the body': block([BEGIN, '', BODY, '', BODY, END]),
  'markup in the body': block([BEGIN, '', '<script>alert(1)</script>', END]),
  'markup in the begin line': block([BEGIN + '<b>', '', BODY, END]),
  'a header that is not Key: value': block([BEGIN, '<b>x</b>', '', BODY, END]),
  'a body line over 76 characters': block([BEGIN, '', 'A'.repeat(77), END]),
  'a checksum of the wrong length': block([BEGIN, '', BODY, '=AAA', END]),
  'a bare carriage return': block([BEGIN, '', BODY + '\rAAAA', END]),
  'a string that is not text': { x: 1 },
  'an empty string': '',
  'more than 8192 characters': block([
    BEGIN,
    '',
    ...Array(120).fill('A'.repeat(76)),
    END,
  ]),
})) {
  test(`isArmoredSignature rejects ${what}`, () => {
    assert.equal(isArmoredSignature(text), false)
  })
}

test('isArmoredSignature accepts a block just under the size limit and rejects one over it', () => {
  const lines = (n) => [BEGIN, '', ...Array(n).fill('A'.repeat(76)), END]
  const under = block(lines(100))
  assert.ok(under.length < 8192)
  assert.equal(isArmoredSignature(under), true)
  const over = block(lines(108))
  assert.ok(over.length > 8192)
  assert.equal(isArmoredSignature(over), false)
})

test('readManifest rejects a manifest whose signature is cut short', () => {
  for (const sig of [
    BEGIN,
    block([BEGIN, '', BODY]),
    block([BEGIN, '', '<b>', END]),
  ]) {
    const data = copy(signed)
    data.platforms.windows.exe.signature = sig
    assert.throws(() => readManifest(data, MANIFEST))
  }
})

// loadManifest, with fetch replaced for the length of each test.
async function loadWith(fetchImpl) {
  const realFetch = globalThis.fetch
  const realError = console.error
  globalThis.fetch = fetchImpl
  console.error = () => {}
  try {
    return await loadManifest(MANIFEST)
  } finally {
    globalThis.fetch = realFetch
    console.error = realError
  }
}
const reply = (status, json) => async () => ({
  status,
  ok: status >= 200 && status < 300,
  json: json || (async () => copy(unsigned)),
})

test('loadManifest says no build when the host answers 404', async () => {
  assert.deepEqual(await loadWith(reply(404)), { state: 'none' })
})

for (const status of [400, 403, 500, 503]) {
  test(`loadManifest says failed for ${status}, even with a usable body`, async () => {
    assert.deepEqual(await loadWith(reply(status)), { state: 'failed' })
  })
}

test('loadManifest says failed for a 3xx answer', async () => {
  assert.deepEqual(await loadWith(reply(302)), { state: 'failed' })
})

test('loadManifest says failed for a body that is not JSON', async () => {
  const notJson = async () => JSON.parse('<html>')
  assert.deepEqual(await loadWith(reply(200, notJson)), { state: 'failed' })
})

test('loadManifest says failed for JSON that is not a usable manifest', async () => {
  for (const body of [null, [], {}, { platforms: {} }]) {
    assert.deepEqual(await loadWith(reply(200, async () => body)), {
      state: 'failed',
    })
  }
})

test('loadManifest says failed on a network error', async () => {
  const down = async () => {
    throw new TypeError('Failed to fetch')
  }
  assert.deepEqual(await loadWith(down), { state: 'failed' })
})

test('loadManifest returns the files for a good manifest and asks for a fresh copy', async () => {
  let seen
  const result = await loadWith(async (url, options) => {
    seen = { url: String(url), options }
    return reply(200)()
  })
  assert.equal(result.state, 'ready')
  assert.equal(result.files.length, 5)
  assert.equal(seen.options.cache, 'no-store')
  assert.match(seen.url, /\?t=\d+$/)
})

// A minimal stand-in for the page: elements that record what is written to
// them and that parse nothing.
function fakeElement() {
  const written = []
  return {
    written,
    set textContent(value) {
      written.push(['text', value])
    },
    set innerHTML(value) {
      written.push(['html', value])
    },
  }
}

test('fill writes text, never markup, into every matching slot', () => {
  const els = [fakeElement(), fakeElement()]
  const asked = []
  const root = {
    querySelectorAll(selector) {
      asked.push(selector)
      return els
    },
  }
  fill(root, 'name', '<img src=x onerror=alert(1)>')
  assert.deepEqual(asked, ['[data-slot="name"]'])
  for (const el of els)
    assert.deepEqual(el.written, [['text', '<img src=x onerror=alert(1)>']])
})

test('readManifest accepts a file name of 255 characters and rejects one of 256', () => {
  const named = (length) =>
    readManifest(
      windowsAt(`${HOST}/dojo/${'a'.repeat(length - 4)}.exe`),
      MANIFEST,
    )
  assert.equal(named(255)[0].name.length, 255)
  assert.throws(() => named(256), /unexpected file name/)
})

// A fetch that never answers until its request is cancelled, as a host that
// accepts the connection and stalls.
const stalls = (url, options) =>
  new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () =>
      reject(new DOMException('The operation was aborted.', 'AbortError')),
    )
  })

// A fetch that answers at once, with a body that never arrives until its
// request is cancelled.
const stallsInBody = (url, options) => ({
  status: 200,
  ok: true,
  headers: { get: () => '100' },
  json: () => stalls(url, options),
})

// Run `fn` with fetch replaced and console.error silenced.
async function withFetch(fetchImpl, fn) {
  const realFetch = globalThis.fetch
  const realError = console.error
  globalThis.fetch = fetchImpl
  console.error = () => {}
  try {
    return await fn()
  } finally {
    globalThis.fetch = realFetch
    console.error = realError
  }
}

test(
  'loadManifest says failed when the request takes longer than the timeout',
  { timeout: 2000 },
  async () => {
    const result = await withFetch(stalls, () => loadManifest(MANIFEST, 10))
    assert.deepEqual(result, { state: 'failed' })
  },
)

test(
  'loadManifest says failed when the body takes longer than the timeout',
  { timeout: 2000 },
  async () => {
    const result = await withFetch(stallsInBody, () =>
      loadManifest(MANIFEST, 10),
    )
    assert.deepEqual(result, { state: 'failed' })
  },
)

test('loadManifest hands fetch a signal and a request that answers in time is not cancelled', async () => {
  let signal
  const result = await withFetch(
    async (url, options) => {
      signal = options.signal
      return reply(200)()
    },
    () => loadManifest(MANIFEST, 10),
  )
  assert.equal(result.state, 'ready')
  assert.ok(signal instanceof AbortSignal)
  assert.equal(signal.aborted, false)
})

test('loadManifest stops its timer when the answer arrives, so the signal stays unaborted after the timeout', async () => {
  let signal
  const result = await withFetch(
    async (url, options) => {
      signal = options.signal
      return reply(200)()
    },
    () => loadManifest(MANIFEST, 10),
  )
  assert.equal(result.state, 'ready')
  await new Promise((resolve) => setTimeout(resolve, 40))
  assert.equal(signal.aborted, false)
})

test('loadManifest without AbortController fetches with no signal and still reads the manifest', async () => {
  const original = globalThis.AbortController
  let options
  delete globalThis.AbortController
  try {
    const result = await withFetch(
      async (url, given) => {
        options = given
        return reply(200)()
      },
      () => loadManifest(MANIFEST, 10),
    )
    assert.equal(result.state, 'ready')
    assert.equal(result.files.length, 5)
  } finally {
    globalThis.AbortController = original
  }
  assert.equal(options.signal, undefined)
})

test('readSize without AbortController still reads the size', async () => {
  const original = globalThis.AbortController
  delete globalThis.AbortController
  try {
    const size = await withFetch(
      async () => ({ ok: true, headers: { get: () => '1234' } }),
      () => readSize('https://x/a', 10),
    )
    assert.equal(size, 1234)
  } finally {
    globalThis.AbortController = original
  }
})

test(
  'readSize gives the length, and null for a failed, stalled or unreadable answer',
  { timeout: 2000 },
  async () => {
    const head = (status, length) => async () => ({
      ok: status === 200,
      headers: { get: () => length },
    })
    assert.equal(
      await withFetch(head(200, '1234'), () => readSize('https://x/a')),
      1234,
    )
    assert.equal(
      await withFetch(head(404, '1234'), () => readSize('https://x/a')),
      null,
    )
    assert.equal(
      await withFetch(head(200, null), () => readSize('https://x/a')),
      null,
    )
    assert.equal(
      await withFetch(head(200, '12x'), () => readSize('https://x/a')),
      null,
    )
    assert.equal(
      await withFetch(stalls, () => readSize('https://x/a', 10)),
      null,
    )
  },
)

// init, on a stand-in for the Home page's build section.
function domNode() {
  return {
    children: [],
    dataset: {},
    attrs: {},
    hidden: false,
    textContent: '',
    append(...nodes) {
      this.children.push(...nodes)
    },
    setAttribute(name, value) {
      this.attrs[name] = value
    },
  }
}

function fakeHome(strings) {
  const states = ['loading', 'none', 'failed', 'ready'].map((when) => {
    const el = domNode()
    el.dataset.when = when
    return el
  })
  const line = domNode()
  const buttons = domNode()
  const root = Object.assign(domNode(), {
    dataset: {
      manifest: MANIFEST,
      view: 'home',
      lang: 'en',
      networks: 'Musashi Dojo',
      strings: JSON.stringify(strings),
    },
    querySelectorAll: (selector) =>
      selector === '[data-when]'
        ? states
        : selector === '[data-slot="build-line"]'
          ? [line]
          : [],
    querySelector: (selector) =>
      selector === '[data-slot="buttons"]' ? buttons : null,
  })
  return { root, states, line }
}

// The state the page shows: the element of each state that is not hidden.
const shown = ({ states }) =>
  states.filter((el) => !el.hidden).map((el) => el.dataset.when)

async function initOn(page, fetchImpl = reply(200)) {
  const realDocument = globalThis.document
  globalThis.document = {
    querySelector: () => page.root,
    createElement: domNode,
  }
  try {
    await withFetch(fetchImpl, () => init())
  } finally {
    if (realDocument === undefined) delete globalThis.document
    else globalThis.document = realDocument
  }
}

test('init shows the build and ends the busy state', async () => {
  const page = fakeHome(catalogue)
  await initOn(page)
  assert.deepEqual(shown(page), ['ready'])
  assert.equal(page.root.attrs['aria-busy'], 'false')
  assert.equal(page.line.textContent, 'Daedalus Dojo 99.0.0 for Musashi Dojo')
})

for (const [owner, name, label] of [
  [Object, 'hasOwn', 'Object.hasOwn'],
  [Intl, 'ListFormat', 'Intl.ListFormat'],
  [globalThis, 'AbortController', 'AbortController'],
]) {
  test(`init shows the build when ${label} is missing`, async () => {
    const original = owner[name]
    delete owner[name]
    const page = fakeHome(catalogue)
    try {
      await initOn(page)
    } finally {
      owner[name] = original
    }
    assert.deepEqual(shown(page), ['ready'])
    assert.equal(page.root.attrs['aria-busy'], 'false')
    assert.equal(page.line.textContent, 'Daedalus Dojo 99.0.0 for Musashi Dojo')
  })
}

test('the view functions give the same text when Object.hasOwn and Intl.ListFormat are missing', () => {
  const files = readManifest(signed, MANIFEST)
  const mixed = copy(signed)
  mixed.platforms.linux.deb.version = '98.0.0'
  const mixedFiles = readManifest(mixed, MANIFEST)
  const run = () => [
    homeView(files, t),
    filesView(mixedFiles, t),
    format('{a} {b}', { a: 1 }),
  ]
  const expected = run()
  const { hasOwn } = Object
  const { ListFormat } = Intl
  delete Object.hasOwn
  delete Intl.ListFormat
  try {
    assert.deepEqual(run(), expected)
  } finally {
    Object.hasOwn = hasOwn
    Intl.ListFormat = ListFormat
  }
})

test('init shows the failed state, not the busy state, when a view function throws', async () => {
  const page = fakeHome({})
  await initOn(page)
  assert.deepEqual(shown(page), ['failed'])
  assert.equal(page.root.attrs['aria-busy'], 'false')
})

test('init shows the failed state when the strings are not JSON', async () => {
  const page = fakeHome(catalogue)
  page.root.dataset.strings = '{'
  await initOn(page)
  assert.deepEqual(shown(page), ['failed'])
  assert.equal(page.root.attrs['aria-busy'], 'false')
})

test(
  'init shows the failed state when the manifest request stalls',
  { timeout: 2000 },
  async () => {
    // loadManifest takes its timeout from the module; the stall is cancelled by
    // a fetch that rejects as soon as the signal is aborted, so the answer comes
    // from the default timeout being replaced here.
    const realSetTimeout = globalThis.setTimeout
    globalThis.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, 0, ...rest)
    try {
      const page = fakeHome(catalogue)
      await initOn(page, stalls)
      assert.deepEqual(shown(page), ['failed'])
      assert.equal(page.root.attrs['aria-busy'], 'false')
    } finally {
      globalThis.setTimeout = realSetTimeout
    }
  },
)

// renderFiles on a stand-in page. Every element is a stub that accepts any
// call, except the two signing key lines, which record `hidden`.
const stub = () =>
  new Proxy(function () {}, {
    get: () => stub(),
    set: () => true,
    apply: () => stub(),
  })

function renderSigningKeyLines(manifest) {
  const lines = [{ hidden: null }, { hidden: null }]
  const own = {
    querySelectorAll: (selector) =>
      selector === '[data-signing-key]' ? lines : [],
  }
  const root = new Proxy(own, {
    get: (target, name) => (name in target ? target[name] : stub()),
    set: () => true,
  })
  const realDocument = globalThis.document
  const realFetch = globalThis.fetch
  globalThis.document = {
    getElementById: stub,
    querySelector: (selector) =>
      selector.includes('releases') ? null : stub(),
    createElement: stub,
  }
  globalThis.fetch = async () => ({ ok: false, status: 404 })
  try {
    renderFiles(root, readManifest(manifest, MANIFEST), t)
  } finally {
    if (realDocument === undefined) delete globalThis.document
    else globalThis.document = realDocument
    globalThis.fetch = realFetch
  }
  return lines.map((line) => line.hidden)
}

test('renderFiles hides the signing key lines for an unsigned build and shows them for a signed one', () => {
  assert.deepEqual(renderSigningKeyLines(unsigned), [true, true])
  assert.deepEqual(renderSigningKeyLines(signed), [false, false])
})

test('releasesHref names the version of a build with one version, and the index otherwise', () => {
  const one = readManifest(unsigned, MANIFEST)
  assert.equal(
    releasesHref('/releases/', one),
    '/releases/?v=' + versionsOf(one)[0],
  )
  assert.equal(releasesHref('/ja/releases/', []), '/ja/releases/')
  const mixed = copy(signed)
  mixed.platforms.linux.deb.version = '98.0.0'
  assert.equal(
    releasesHref('/releases/', readManifest(mixed, MANIFEST)),
    '/releases/',
  )
  const odd = copy(unsigned)
  for (const group of Object.values(odd.platforms))
    for (const entry of Object.values(group)) entry.version = '1.0.0-rc1'
  assert.equal(
    releasesHref('/releases/', readManifest(odd, MANIFEST)),
    '/releases/',
  )
})
