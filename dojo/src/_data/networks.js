// The networks the current Daedalus Dojo build carries, and the facts about
// them that change when a network is respun. This is the file to edit at a
// respin: read each fact again at the sources below, change what moved, and
// set `checked` to the day of that reading. Dates are UTC, as YYYY-MM-DD. The
// sentences about a network, what it tests and how often it is respun, are in
// the catalogues under `networks.<id>` in dojo/content/global/.
//
// Sources for Musashi Dojo:
// - https://book.play.dev.cardano.org/adv-musashi.html (network magic, the
//   date the current chain started)
// - testnet/config/shelley-genesis.json in input-output-hk/ouroboros-leios on
//   main (networkMagic, systemStart)
// - https://leios.cardano-scaling.org/docs/testnet/getting-started/ (faucet,
//   explorer, respin interval)
// - https://www.musashi.network/ (what the network tests)
module.exports = {
  checked: '2026-12-20',
  list: [
    {
      id: 'musashi',
      name: 'Musashi Dojo',
      magic: 164,
      chainStarted: '2026-12-18',
      faucet: {
        url: 'https://faucet.leios.play.dev.cardano.org/basic-faucet',
        label: 'faucet.leios.play.dev.cardano.org',
      },
      explorer: { url: 'https://kleioscan.com/#/leios', label: 'KleioScan' },
      operations: { url: 'https://book.play.dev.cardano.org/adv-musashi.html' },
    },
  ],
}
