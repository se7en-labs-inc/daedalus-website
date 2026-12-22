// The manifest of the current Daedalus Dojo build. The release tool writes it
// to the downloads host, so publishing a build needs no site deploy. The
// download pages fetch it on every view, and accept only files under its
// directory on the same host.
//
// The release notes are read from the same directory, by the same rules: the
// index, releases/index.json, lists the releases, and each one's title and
// notes are files under that directory (dojo/static/assets/releases.js reads
// them, and the README describes the format).
//
// connect-src in dojo/static/_headers must name this origin; the Dojo build
// stops if it does not (dojo/eleventy.config.js).
//
// signingKey names the OpenPGP key that makes the detached signatures of the
// build's files: its fingerprint, and the address the public key is published
// at. The download page links that address and never fetches it.
const manifest =
  'https://daedalus-downloads.se7enlabs.org/dojo/daedalus-latest-version.json'

module.exports = {
  signingKey: {
    fingerprint: 'A8D3 7743 03A3 F187 834A  B06F D6C7 5A49 59F9 886F',
    url: 'https://github.com/Crypto2099.gpg',
  },
  manifest,
  releases: new URL('releases/index.json', manifest).href,
}
