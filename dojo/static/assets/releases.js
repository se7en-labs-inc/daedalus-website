// Shows the release notes of Daedalus Dojo builds from the files the release
// tool publishes beside the download manifest.
//
// The index, releases/index.json in the manifest's directory, lists the
// releases. Each entry has a version, a date, a network, a git tag, a title
// and a path to its notes, the title and the path given per language (`en` is
// required). A notes file is UTF-8 Markdown, rendered here with raw HTML shown
// as text, images left out and only https links kept. The page text is in the
// page's own markup; what this script writes is the values of the index and
// the rendered notes, and dates in the language's catalogue format.
//
// The index and the notes are used only if they are valid. An index with one
// bad entry is not used.
'use strict'

const MAX_BYTES = 256 * 1024
// How long a request may take before the page gives up on it.
const TIMEOUT_MS = 15000
const VERSION = /^\d+\.\d+\.\d+$/
const TAG = /^[A-Za-z0-9._-]{1,64}$/
const LANGUAGE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/
// The characters of a notes path. This set holds no ":", "\\", "?", "#", "%"
// or space, so a scheme, a backslash, a query, a fragment, an encoded segment
// and a space are refused here, before the path is resolved.
const NOTES_PATH = /^[A-Za-z0-9._+/-]{1,200}$/
const has = Object.prototype.hasOwnProperty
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

// The manifest's directory, which holds the releases directory and so is the
// parent of the index's directory. Notes paths are relative to it.
function baseOf(indexUrl) {
  return new URL('../', indexUrl)
}

// The address of a notes file from the path the index gives, or a throw. The
// path is relative to the manifest's directory. The character set above refuses
// a scheme, a backslash, a query, a fragment and anything encoded. This function
// also refuses a leading slash, an empty, "." or ".." segment, and anything that
// does not resolve under that directory on that host.
function notesUrl(path, base) {
  if (typeof path !== 'string' || !NOTES_PATH.test(path))
    throw new Error('notes path uses characters a path may not')
  if (path.startsWith('/')) throw new Error('notes path starts with a slash')
  const segments = path.split('/')
  if (segments.some((s) => s === '' || s === '.' || s === '..'))
    throw new Error('notes path has an empty, "." or ".." segment')
  const url = new URL(path, base)
  if (
    url.protocol !== 'https:' ||
    url.origin !== base.origin ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.startsWith(base.pathname)
  )
    throw new Error(`notes path is not under ${base.href}`)
  return url
}

function isDate(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!m) return false
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.toISOString().slice(0, 10) === text
}

function isText(value, max) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= max
}

// A map from language to text: `en` is required and any other language is
// optional, but every key must be a language code and every value valid.
function readLanguages(map, check, where) {
  if (!map || typeof map !== 'object' || Array.isArray(map))
    throw new Error(`${where}: not a map from language to value`)
  if (!has.call(map, 'en')) throw new Error(`${where}: no en entry`)
  for (const [code, value] of Object.entries(map)) {
    if (!LANGUAGE.test(code)) throw new Error(`${where}: bad language ${code}`)
    check(value, `${where}.${code}`)
  }
  return map
}

// Read a parsed index. Returns the releases, newest first by version number,
// or throws if the index or any entry is not usable.
function readIndex(data, base) {
  const list = data && typeof data === 'object' ? data.releases : null
  if (!Array.isArray(list)) throw new Error('index has no releases list')
  const seen = new Set()
  const releases = list.map((entry, i) => {
    const where = `releases[${i}]`
    if (!entry || typeof entry !== 'object')
      throw new Error(`${where}: not an object`)
    if (typeof entry.version !== 'string' || !VERSION.test(entry.version))
      throw new Error(`${where}: version is not three numbers`)
    if (seen.has(entry.version)) throw new Error(`${where}: repeated version`)
    seen.add(entry.version)
    if (typeof entry.date !== 'string' || !isDate(entry.date))
      throw new Error(`${where}: date is not a YYYY-MM-DD date`)
    if (!isText(entry.network, 64)) throw new Error(`${where}: bad network`)
    if (typeof entry.tag !== 'string' || !TAG.test(entry.tag))
      throw new Error(`${where}: bad tag`)
    const title = readLanguages(
      entry.title,
      (v, w) => {
        if (!isText(v, 200)) throw new Error(`${w}: bad title`)
      },
      `${where}.title`,
    )
    const notes = readLanguages(
      entry.notes,
      (v) => {
        notesUrl(v, base)
      },
      `${where}.notes`,
    )
    return {
      version: entry.version,
      date: entry.date,
      network: entry.network,
      tag: entry.tag,
      title,
      notes,
    }
  })
  return releases.sort((a, b) => compareVersions(b.version, a.version))
}

function compareVersions(a, b) {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]
  return 0
}

// The value for a language from a map, and the language it is in: the page's
// own language when the map has it, otherwise English.
function pick(map, lang) {
  return has.call(map, lang)
    ? { value: map[lang], lang }
    : { value: map.en, lang: 'en' }
}

// The release a query asks for: the one named by `v`, the newest when none is
// named, and null when the version is not listed.
function choose(releases, v) {
  if (v == null) return releases[0] || null
  return releases.find((r) => r.version === v) || null
}

// YYYY-MM-DD as the date format of the language's catalogue writes it.
function formatDate(iso, date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return date.format
    .replace('{day}', Number(m[3]))
    .replace('{month}', date.months[MONTHS[Number(m[2]) - 1]])
    .replace('{year}', m[1])
}

// The notes as HTML. `markdownit` is the markdown-it function. Raw HTML in the
// text appears as text. The image rule is off, so image syntax makes no image:
// its alternative text is written out, and its address becomes a link only when
// it is an https address. Only https links are made and each carries
// rel="noopener noreferrer". Headings are set one level lower than written.
function renderNotes(text, markdownit) {
  const md = markdownit({ html: false, linkify: true })
  md.linkify.set({ fuzzyLink: false, fuzzyEmail: false })
  md.disable('image')
  md.validateLink = (url) => /^https:\/\//i.test(String(url).trim())
  md.core.ruler.push('notes_demote', (state) => {
    for (const token of state.tokens)
      if (token.type === 'heading_open' || token.type === 'heading_close')
        token.tag = `h${Math.min(Number(token.tag.slice(1)) + 1, 6)}`
      else if (token.type === 'th_open' || token.type === 'td_open')
        token.attrs = (token.attrs || []).filter(([name]) => name !== 'style')
  })
  const open = md.renderer.rules.link_open
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    tokens[idx].attrSet('rel', 'noopener noreferrer')
    return open
      ? open(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options)
  }
  return md.render(text)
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

// The body of a response as UTF-8 text, refused before parsing when it is over
// `max` bytes: by its declared length, and by the bytes read.
async function readLimited(resp, max = MAX_BYTES) {
  const declared = resp.headers.get('content-length')
  if (declared && /^\d+$/.test(declared) && Number(declared) > max)
    throw new Error('response is too large')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    const bytes = new Uint8Array(await resp.arrayBuffer())
    if (bytes.length > max) throw new Error('response is too large')
    return decoder.decode(bytes)
  }
  const reader = resp.body.getReader()
  let total = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > max) {
      await reader.cancel()
      throw new Error('response is too large')
    }
    text += decoder.decode(value, { stream: true })
  }
  return text + decoder.decode()
}

async function getText(url, timeoutMs) {
  const u = new URL(url)
  u.searchParams.set('t', Date.now())
  return fetchWithin(u, { cache: 'no-store' }, timeoutMs, async (resp) => {
    if (resp.status === 404) return { state: 'none' }
    if (!resp.ok) return { state: 'failed' }
    return { state: 'ready', text: await readLimited(resp) }
  })
}

// Fetch and read the index. The state is 'none' when the host answers 404,
// 'failed' for any other failure to get it, 'invalid' when it was got and is
// not usable, 'none' also for an index that lists no release, and 'ready' with the releases otherwise.
async function loadIndex(indexUrl, timeoutMs = TIMEOUT_MS) {
  let got
  try {
    got = await getText(indexUrl, timeoutMs)
  } catch (err) {
    console.error('Daedalus Dojo releases:', err.message)
    return { state: 'failed' }
  }
  if (got.state !== 'ready') return got
  try {
    const releases = readIndex(JSON.parse(got.text), baseOf(indexUrl))
    return releases.length === 0
      ? { state: 'none' }
      : { state: 'ready', releases }
  } catch (err) {
    console.error('Daedalus Dojo releases:', err.message)
    return { state: 'invalid' }
  }
}

// Fetch the notes at an address notesUrl accepted. The state is 'ready' with
// the text, or 'failed' for a missing file, any other failure and a file that
// is over the size limit or not UTF-8.
async function loadNotes(url, timeoutMs = TIMEOUT_MS) {
  try {
    const got = await getText(url, timeoutMs)
    return got.state === 'ready' ? got : { state: 'failed' }
  } catch (err) {
    console.error('Daedalus Dojo notes:', err.message)
    return { state: 'failed' }
  }
}

function slot(root, name) {
  return root.querySelector(`[data-slot="${name}"]`)
}

function showState(root, state) {
  for (const el of root.querySelectorAll('[data-when]'))
    el.hidden = el.dataset.when !== state
  root.setAttribute('aria-busy', 'false')
}

function showNotesState(root, state) {
  for (const el of root.querySelectorAll('[data-notes-when]'))
    el.hidden = el.dataset.notesWhen !== state
  slot(root, 'notes').hidden = state !== 'ready'
}

function setLang(el, lang, pageLang) {
  if (lang === pageLang) el.removeAttribute('lang')
  else el.setAttribute('lang', lang)
}

function renderList(root, releases, selected, t) {
  const body = slot(root, 'list')
  for (const r of releases) {
    const row = document.createElement('tr')
    const version = document.createElement('th')
    version.scope = 'row'
    const a = document.createElement('a')
    a.href = `${t.path}?v=${encodeURIComponent(r.version)}`
    a.textContent = r.version
    if (selected && selected.version === r.version)
      a.setAttribute('aria-current', 'page')
    version.append(a)
    const date = document.createElement('td')
    date.textContent = formatDate(r.date, t.date)
    const network = document.createElement('td')
    network.textContent = r.network
    row.append(version, date, network)
    body.append(row)
  }
}

function renderRelease(root, release, t) {
  const title = pick(release.title, t.lang)
  const heading = slot(root, 'title')
  heading.textContent = title.value
  setLang(heading, title.lang, t.lang)
  slot(root, 'version').textContent = release.version
  slot(root, 'date').textContent = formatDate(release.date, t.date)
  slot(root, 'network').textContent = release.network
  slot(root, 'tag').textContent = release.tag
  slot(root, 'release').hidden = false
}

function renderNotesInto(root, html, lang, t) {
  const target = slot(root, 'notes')
  const doc = new DOMParser().parseFromString(html, 'text/html')
  target.replaceChildren()
  // One node at a time: a large list of nodes cannot be spread into one call.
  for (const node of Array.from(doc.body.childNodes)) target.append(node)
  setLang(target, lang, t.lang)
}

async function init() {
  const root = document.querySelector('[data-index]')
  if (!root) return
  const t = {
    lang: root.dataset.lang,
    path: root.dataset.path,
    date: JSON.parse(root.dataset.date),
  }
  showState(root, 'loading')
  root.setAttribute('aria-busy', 'true')
  const index = await loadIndex(root.dataset.index)
  if (index.state !== 'ready') return showState(root, index.state)

  const asked = new URLSearchParams(location.search).get('v')
  const selected = choose(index.releases, asked)
  try {
    renderList(root, index.releases, selected, t)
    if (selected) renderRelease(root, selected, t)
    else if (asked != null) slot(root, 'not-found').hidden = false
  } catch (err) {
    console.error('Daedalus Dojo page:', err.message)
    return showState(root, 'failed')
  }
  showState(root, 'ready')
  if (!selected) return

  showNotesState(root, 'loading')
  const notes = pick(selected.notes, t.lang)
  const got = await loadNotes(
    notesUrl(notes.value, baseOf(root.dataset.index)).href,
  )
  if (got.state !== 'ready') return showNotesState(root, 'failed')
  try {
    renderNotesInto(root, renderNotes(got.text, markdownit), notes.lang, t)
  } catch (err) {
    console.error('Daedalus Dojo notes:', err.message)
    return showNotesState(root, 'failed')
  }
  showNotesState(root, 'ready')
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init)
  else init()
}

if (typeof module === 'object' && module.exports) {
  module.exports = {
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
    renderNotesInto,
    MAX_BYTES,
  }
}
