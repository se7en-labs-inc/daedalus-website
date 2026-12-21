// The manifest of the current Daedalus Dojo build. The release tool writes it
// to the downloads host, so publishing a build needs no site deploy. The
// download pages fetch it on every view, and accept only files under its
// directory on the same host.
//
// connect-src in dojo/static/_headers must name this origin; the Dojo build
// stops if it does not (dojo/eleventy.config.js).
//
// signingKey names the OpenPGP key that makes the detached signatures of the
// build's files: its fingerprint, and the address the public key is published
// at. The download page links that address and never fetches it.
module.exports = {
  signingKey: {
    fingerprint: 'A8D3 7743 03A3 F187 834A  B06F D6C7 5A49 59F9 886F',
    url: 'https://github.com/Crypto2099.gpg',
  },
  manifest:
    'https://daedalus-downloads.se7enlabs.org/dojo/daedalus-latest-version.json',
}
