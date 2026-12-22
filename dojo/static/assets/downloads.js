// Lists the files of the current Daedalus Dojo build from its manifest.
//
// The manifest is the file the release tool writes:
// platforms.<os>.<format> = { version, URL, hash, SHA256, signature }, with
// signature null when the file is not signed. Every value from it is written
// into the page as text. A manifest is used only if every entry is valid; one
// bad entry and the page says the list could not be loaded.
//
// Page text lives in the language's catalogue. The templates carry what is
// fixed, and this script shows the element for the current state ([data-when])
// and fills <template> elements with file values. What it writes itself comes
// from the strings the page passes on its root element: data-lang is the
// language, data-strings the `script` group of the catalogue as JSON, and
// data-networks the names of the networks, as the language writes them. The
// view functions below turn files into those strings and nothing else.
'use strict'

// Manifest location, operating system, and the key of the name and label shown
// for each file in the catalogue's `script.files`, in the order the page lists
// them. The release tool picks a file's slot from its name, so each slot
// requires the file name suffix (and, for macOS, the architecture) that the
// tool looks for.
const FILES = [
  {
    id: 'windows_exe',
    path: ['windows', 'exe'],
    os: 'windows',
    suffix: '.exe',
  },
  {
    id: 'macos_aarch64',
    path: ['macos', 'aarch64'],
    os: 'macos',
    suffix: '.pkg',
    contains: 'aarch64-darwin',
  },
  {
    id: 'macos_x86_64',
    path: ['macos', 'x86_64'],
    os: 'macos',
    suffix: '.pkg',
    contains: 'x86_64-darwin',
  },
  { id: 'linux_deb', path: ['linux', 'deb'], os: 'linux', suffix: '.deb' },
  { id: 'linux_rpm', path: ['linux', 'rpm'], os: 'linux', suffix: '.rpm' },
  {
    id: 'linux_arch',
    path: ['linux', 'arch'],
    os: 'linux',
    suffix: '.pkg.tar.zst',
  },
  { id: 'linux_bin', path: ['linux', 'bin'], os: 'linux', suffix: '.bin' },
]

// The operating systems, in the order the page lists them.
const OSES = ['windows', 'macos', 'linux']

const FILE_NAME = /^[A-Za-z0-9._+-]+$/
const FILE_NAME_MAX = 255
// How long a request may take before the page gives up on it.
const TIMEOUT_MS = 15000
const SHA256 = /^[0-9a-fA-F]{64}$/
const VERSION = /^[0-9A-Za-z.+-]{1,64}$/
const ARMOR_BEGIN = '-----BEGIN PGP SIGNATURE-----'
const ARMOR_END = '-----END PGP SIGNATURE-----'
const ARMOR_HEADER = /^[A-Za-z0-9-]+: [\x20-\x7e]+$/
const ARMOR_BASE64 = /^[A-Za-z0-9+/=]{1,76}$/
const ARMOR_CHECKSUM = /^=[A-Za-z0-9+/]{4}$/
const SIGNATURE_MAX = 8192

// True only if the whole string is one complete ASCII-armoured OpenPGP
// signature block: the begin line, optional "Key: value" header lines, a blank
// line, base64 lines, an optional checksum line and the end line, with LF or
// CRLF line ends, one optional final line end and nothing else. It checks the
// shape of the block, not the signature.
function isArmoredSignature(text) {
  if (typeof text !== 'string' || text.length > SIGNATURE_MAX) return false
  const lines = text.split(/\r\n|\n/)
  if (lines[lines.length - 1] === '') lines.pop()
  if (lines.length < 4) return false
  if (lines[0] !== ARMOR_BEGIN || lines[lines.length - 1] !== ARMOR_END)
    return false
  let i = 1
  while (i < lines.length && ARMOR_HEADER.test(lines[i])) i++
  if (lines[i] !== '') return false
  const body = lines.slice(i + 1, -1)
  if (body.length > 0 && body[body.length - 1].startsWith('=')) {
    if (!ARMOR_CHECKSUM.test(body[body.length - 1])) return false
    body.pop()
  }
  return (
    body.length > 0 &&
    body.every((line) => ARMOR_BASE64.test(line) && !line.startsWith('='))
  )
}

// Read a parsed manifest. Returns the files it lists, in page order, or throws
// if the manifest or any of its entries is not usable. File URLs must be HTTPS
// and sit directly in the manifest's own directory.
function readManifest(data, manifestUrl) {
  const dir = new URL('./', manifestUrl)
  const platforms = data && typeof data === 'object' ? data.platforms : null
  if (!platforms || typeof platforms !== 'object')
    throw new Error('manifest has no platforms')

  const files = []
  for (const kind of FILES) {
    const group = platforms[kind.path[0]]
    const entry =
      group && typeof group === 'object' ? group[kind.path[1]] : null
    if (entry == null) continue
    files.push(readEntry(entry, dir, kind))
  }
  if (files.length === 0) throw new Error('manifest lists no files')
  return files
}

function readEntry(entry, dir, kind) {
  const where = kind.path.join('.')
  if (typeof entry !== 'object') throw new Error(`${where}: not an object`)

  const url = new URL(String(entry.URL))
  if (
    url.protocol !== 'https:' ||
    url.origin !== dir.origin ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.startsWith(dir.pathname)
  ) {
    throw new Error(`${where}: URL is not under ${dir.href}`)
  }
  const name = url.pathname.slice(dir.pathname.length)
  if (name.length > FILE_NAME_MAX || !FILE_NAME.test(name))
    throw new Error(`${where}: unexpected file name`)
  if (
    !name.endsWith(kind.suffix) ||
    (kind.contains && !name.includes(kind.contains))
  ) {
    throw new Error(`${where}: file name does not fit this kind of file`)
  }

  if (typeof entry.SHA256 !== 'string' || !SHA256.test(entry.SHA256)) {
    throw new Error(`${where}: SHA256 is not 64 hexadecimal digits`)
  }
  if (typeof entry.version !== 'string' || !VERSION.test(entry.version)) {
    throw new Error(`${where}: unexpected version`)
  }
  const signature = entry.signature == null ? null : entry.signature
  if (signature !== null && !isArmoredSignature(signature)) {
    throw new Error(
      `${where}: signature is neither null nor an armoured signature`,
    )
  }

  return {
    id: kind.id,
    os: kind.os,
    url: url.href,
    name,
    version: entry.version,
    sha256: entry.SHA256.toLowerCase(),
    signature,
  }
}

// Fill the {name} placeholders of a catalogue string. A name with no value is
// left as it is.
function format(template, values) {
  return String(template).replace(/\{(\w+)\}/g, (whole, name) =>
    Object.prototype.hasOwnProperty.call(values, name)
      ? String(values[name])
      : whole,
  )
}

// A size in decimal units, as operating systems other than Windows show file
// sizes, written as the language writes numbers. `t` is the page's strings and
// language, see `strings` below.
function formatSize(bytes, t) {
  if (!Number.isSafeInteger(bytes) || bytes < 0) return null
  const [unit, divisor, digits] =
    bytes >= 1e9
      ? ['size_gb', 1e9, 2]
      : bytes >= 1e6
        ? ['size_mb', 1e6, 1]
        : bytes >= 1e3
          ? ['size_kb', 1e3, 1]
          : ['size_bytes', 1, 0]
  const number = new Intl.NumberFormat(t.lang, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  })
  return format(t.strings[unit], {
    value: number.format(Number((bytes / divisor).toFixed(digits))),
  })
}

// The versions in a build, once each, in page order.
function versionsOf(files) {
  return [...new Set(files.map((f) => f.version))]
}

// A fetch that is cancelled after `timeoutMs`. `read` receives the response
// and is run before the timer stops, so a body that stalls is cancelled too.
// Where AbortController does not exist the request has no timeout.
async function fetchWithin(url, options, timeoutMs, read) {
  if (typeof AbortController !== 'function')
    return read(await fetch(url, options))
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await read(
      await fetch(url, { ...options, signal: controller.signal }),
    )
  } finally {
    clearTimeout(timer)
  }
}

// Fetch and read the manifest. The state is 'none' when the host answers 404,
// 'failed' for any other failure, including a request that takes longer than
// `timeoutMs`, and 'ready' with the files otherwise.
async function loadManifest(manifestUrl, timeoutMs = TIMEOUT_MS) {
  const url = new URL(manifestUrl)
  url.searchParams.set('t', Date.now())
  try {
    return await fetchWithin(
      url,
      { cache: 'no-store' },
      timeoutMs,
      async (resp) => {
        if (resp.status === 404) return { state: 'none' }
        if (!resp.ok) return { state: 'failed' }
        return {
          state: 'ready',
          files: readManifest(await resp.json(), manifestUrl),
        }
      },
    )
  } catch (err) {
    console.error('Daedalus Dojo manifest:', err.message)
    return { state: 'failed' }
  }
}

// The size of a file in bytes from a HEAD request, or null, also when the
// request takes longer than `timeoutMs`.
async function readSize(url, timeoutMs = TIMEOUT_MS) {
  try {
    return await fetchWithin(url, { method: 'HEAD' }, timeoutMs, (resp) => {
      if (!resp.ok) return null
      const length = resp.headers.get('content-length')
      return length && /^\d+$/.test(length) ? Number(length) : null
    })
  } catch {
    return null
  }
}

function fill(root, slot, text) {
  for (const el of root.querySelectorAll(`[data-slot="${slot}"]`))
    el.textContent = text
}

function showState(root, state) {
  for (const el of root.querySelectorAll('[data-when]')) {
    el.hidden = el.dataset.when !== state
  }
  root.setAttribute('aria-busy', 'false')
}

function link(href, text, className) {
  const a = document.createElement('a')
  a.href = href
  a.textContent = text
  if (className) a.className = className
  return a
}

// What the script writes on a page is built here, from files and the page's
// strings `t` ({ lang, strings, networks }), apart from the page itself so a
// test can read all of it. Values from the manifest (names, versions, hashes,
// links) are returned beside the text and are never part of it.

// The versions in a build, as a list in the language.
function versionList(files, t) {
  const versions = versionsOf(files)
  if (typeof Intl.ListFormat !== 'function') return versions.join(', ')
  return new Intl.ListFormat(t.lang, { type: 'unit', style: 'long' }).format(
    versions,
  )
}

// The files of one operating system, with the name the language gives it.
function groupsOf(files, t) {
  return OSES.map((os) => ({
    os,
    heading: t.strings.os[os],
    files: files.filter((f) => f.os === os),
  })).filter((group) => group.files.length > 0)
}

// Home: the build line and one button per file.
function homeView(files, t) {
  return {
    buildLine: format(t.strings.build_line_home, {
      version: versionList(files, t),
      networks: t.networks,
    }),
    groups: groupsOf(files, t).map((group) => ({
      heading: group.heading,
      buttons: group.files.map((f) => {
        const label = t.strings.files[f.id]
        return {
          url: f.url,
          text: label.short,
          aria: format(t.strings.download_for_aria, {
            os: group.heading,
            label: label.label,
          }),
        }
      }),
    })),
  }
}

// Download: the build line, which statement about signatures applies, and
// every file with its label and the text of its links.
function filesView(files, t) {
  const signed = files.filter((f) => f.signature).length
  const unsigned = files.length - signed
  return {
    buildLine: format(t.strings.build_line_download, {
      version: versionList(files, t),
    }),
    unsigned: signed === 0 ? 'all' : unsigned > 0 ? 'some' : null,
    showSigningKey: signed > 0,
    showVersions: versionsOf(files).length > 1,
    groups: groupsOf(files, t).map((group) => ({
      heading: group.heading,
      files: group.files.map((f) => {
        const label = t.strings.files[f.id].label
        return {
          file: f,
          label,
          aria: format(t.strings.download_aria, { label }),
        }
      }),
    })),
  }
}

// The text shown for a file's size, whose bytes are null when unreadable.
function sizeText(bytes, t) {
  return formatSize(bytes, t) || t.strings.size_unavailable
}

function renderHome(root, files, t) {
  const view = homeView(files, t)
  fill(root, 'build-line', view.buildLine)

  const list = root.querySelector('[data-slot="buttons"]')
  for (const group of view.groups) {
    const el = document.createElement('div')
    el.className = 'os-buttons'
    const name = document.createElement('p')
    name.className = 'os-name'
    name.textContent = group.heading
    el.append(name)
    for (const button of group.buttons) {
      const a = link(button.url, button.text, 'button')
      a.setAttribute('aria-label', button.aria)
      el.append(a)
    }
    list.append(el)
  }
}

// The address of the release notes of the build: the notes of its version when
// the manifest names exactly one, three numbers, and the index otherwise.
function releasesHref(base, files) {
  const versions = versionsOf(files)
  return versions.length === 1 && /^\d+\.\d+\.\d+$/.test(versions[0])
    ? `${base}?v=${encodeURIComponent(versions[0])}`
    : base
}

function showSigningKey(root, show) {
  for (const el of root.querySelectorAll('[data-signing-key]'))
    el.hidden = !show
}

function renderFiles(root, files, t) {
  const view = filesView(files, t)
  fill(root, 'build-line', view.buildLine)
  for (const el of root.querySelectorAll('[data-unsigned]'))
    el.hidden = el.dataset.unsigned !== view.unsigned
  showSigningKey(root, view.showSigningKey)
  const notes = document.querySelector('[data-releases-link] a')
  if (notes) notes.href = releasesHref(notes.getAttribute('href'), files)

  const fileTemplate = document.getElementById('file-template')
  const list = root.querySelector('[data-slot="files"]')
  for (const group of view.groups) {
    const heading = document.createElement('h2')
    heading.className = 'os-heading'
    heading.textContent = group.heading
    list.append(heading)

    for (const { file: f, label, aria } of group.files) {
      const node = fileTemplate.content.cloneNode(true)
      fill(node, 'label', label)
      fill(node, 'name', f.name)
      fill(node, 'sha256', f.sha256)
      fill(node, 'file-version', f.version)
      for (const el of node.querySelectorAll('[data-if-versions]'))
        el.hidden = !view.showVersions

      const download = node.querySelector('[data-slot="download"]')
      download.href = f.url
      download.setAttribute('aria-label', aria)

      const sig = node.querySelector('[data-slot="signature"]')
      if (f.signature) {
        sig.querySelector('[data-when-signed="no"]').remove()
        const a = sig.querySelector('[data-slot="signature-link"]')
        a.href = URL.createObjectURL(
          new Blob([f.signature], { type: 'text/plain' }),
        )
        a.download = `${f.name}.asc`
      } else {
        sig.querySelector('[data-when-signed="yes"]').remove()
      }

      const check = document.querySelector(`template[data-check="${f.os}"]`)
      if (check) {
        const steps = check.content.cloneNode(true)
        fill(steps, 'name', f.name)
        fill(steps, 'sha256', f.sha256)
        node.querySelector('[data-slot="check"]').append(steps)
      }

      const size = node.querySelector('[data-slot="size"]')
      readSize(f.url).then((bytes) => {
        size.textContent = sizeText(bytes, t)
      })

      list.append(node)
    }
  }
}

// The language and strings the page passes on the root element.
function pageStrings(root) {
  return {
    lang: root.dataset.lang,
    strings: JSON.parse(root.dataset.strings),
    networks: root.dataset.networks || '',
  }
}

async function init() {
  const root = document.querySelector('[data-manifest]')
  if (!root) return
  showState(root, 'loading')
  root.setAttribute('aria-busy', 'true')
  let result = await loadManifest(root.dataset.manifest)
  if (result.state === 'ready') {
    try {
      const t = pageStrings(root)
      if (root.dataset.view === 'home') renderHome(root, result.files, t)
      else renderFiles(root, result.files, t)
    } catch (err) {
      console.error('Daedalus Dojo page:', err.message)
      result = { state: 'failed' }
    }
  }
  showState(root, result.state)
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init)
  else init()
}

if (typeof module === 'object' && module.exports) {
  module.exports = {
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
    FILES,
  }
}
