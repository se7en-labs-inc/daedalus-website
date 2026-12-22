---
title: En (English) download page content
content:
  meta:
    title: Download | Daedalus Dojo
    description: >-
      Every file of the current Daedalus Dojo build, with its size and SHA-256
      checksum. Test ada only.
  heading: Download
  lede: >-
    The files of the current Daedalus Dojo build, for {networks}. Each file
    lists its size and SHA-256 checksum, and the command that checks a
    downloaded copy against it.
  releases: What each build contains is in the {link}.
  releases_link: release notes
  loading: Reading the list of files…
  noscript: The list of files is read from the download server, which needs JavaScript.
  unpublished: No build has been published yet.
  failed: >-
    The list of files could not be loaded from {host}. Reload the page to try
    again.
  unsigned_all: >-
    This build is not signed. A file's SHA-256 lets you confirm that your
    download is complete. It is not a signature and does not show who built the
    file.
  unsigned_some: >-
    Files marked Not signed carry no signature. A file's SHA-256 lets you
    confirm that your download is complete. It is not a signature and does not
    show who built the file.
  signing_key: >-
    The signatures are made with the OpenPGP key whose fingerprint is
    {fingerprint}. Download the public key from {link}.
  file:
    download: Download
    name: File
    version: Version
    size: Size
    size_reading: Reading…
    signature: Signature
    not_signed: Not signed
    signature_link: Download the detached OpenPGP signature for this file
    check: Check this file
  check:
    windows:
      open: >-
        Open PowerShell in the folder that holds the file, for example with
        {command}, and run:
      result: >-
        It prints {match} when the file matches. If it prints {mismatch},
        delete the file and download it again.
    macos:
      open: >-
        Open Terminal in the folder that holds the file, for example with
        {command}, and run:
      result: >-
        It prints {match} when the file matches. If it prints {mismatch},
        delete the file and download it again.
    linux:
      open: >-
        In a terminal, in the folder that holds the file, for example after
        {command}, run:
      result: >-
        It prints {match} when the file matches. If it prints {mismatch},
        delete the file and download it again.
---
