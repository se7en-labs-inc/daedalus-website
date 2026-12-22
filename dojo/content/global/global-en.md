---
title: En (English) text shared by every page
content:
  language_name: English
  site_name: Daedalus Dojo
  navigation:
    site_label: Site
    language_label: Language
    download: Download
    networks: Networks
    releases: Release notes
    help: Help
  footer:
    maintained: "Maintained by Se7en Labs · {link}"
  stamp: Test ada only
  date:
    format: "{day} {month} {year}"
    months:
      january: January
      february: February
      march: March
      april: April
      may: May
      june: June
      july: July
      august: August
      september: September
      october: October
      november: November
      december: December
  network_item: "{name}, {about}"
  network_short_item: "{name}, {short}"
  networks:
    musashi:
      about: the public test network for Ouroboros Leios
      short: the Leios testnet
      tests: >-
        Musashi Dojo tests Ouroboros Leios, an extension of Cardano's consensus
        protocol for higher transaction throughput. The network runs successive
        Leios node releases, from prototypes to release candidates.
      respin: >-
        The network is respun about every two weeks: it starts again with a new
        chain from a new genesis.
      operations_label: MusashiNet in the Cardano Operations Book
  script:
    build_line_home: "Daedalus Dojo {version} for {networks}"
    build_line_download: "Daedalus Dojo {version}"
    download_for_aria: "Download for {os}, {label}"
    download_aria: "Download {label}"
    size_unavailable: Not available
    size_gb: "{value} GB"
    size_mb: "{value} MB"
    size_kb: "{value} kB"
    size_bytes: "{value} bytes"
    os:
      windows: Windows
      macos: macOS
      linux: Linux
    files:
      windows_exe:
        label: Windows installer (.exe)
        short: .exe
      macos_aarch64:
        label: Apple Silicon (.pkg)
        short: Apple Silicon
      macos_x86_64:
        label: Intel (.pkg)
        short: Intel
      linux_deb:
        label: .deb package
        short: .deb
      linux_rpm:
        label: .rpm package
        short: .rpm
      linux_arch:
        label: .pkg.tar.zst package
        short: .pkg.tar.zst
      linux_bin:
        label: Self-extracting installer (.bin)
        short: .bin
---
