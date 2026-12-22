---
title: Ja (Japanese) download page content
content:
  meta:
    title: ダウンロード | Daedalus Dojo
    description: Daedalus Dojoの最新ビルドの全ファイルと、各ファイルのサイズ、SHA-256チェックサムを掲載しています。テスト用adaのみを扱います。
  heading: ダウンロード
  lede: '{networks}向けDaedalus Dojoの最新ビルドのファイル一覧です。各ファイルのサイズとSHA-256チェックサムに加え、ダウンロードしたファイルのチェックサムが記載の値と一致するかどうかを確認するコマンドも掲載しています。'
  releases: 各ビルドの内容は{link}をご覧ください。
  releases_link: リリースノート
  loading: ファイル一覧を読み込んでいます…
  noscript: ダウンロードサーバーからファイル一覧を読み込むには、JavaScriptを有効にしてください。
  unpublished: ビルドはまだ公開されていません。
  failed: '{host}からファイル一覧を読み込めませんでした。ページを再読み込みして、もう一度お試しください。'
  unsigned_all: このビルドには署名がありません。SHA-256チェックサムで、ファイルを完全にダウンロードできたかどうかを確認できます。ただし、チェックサムは電子署名ではないため、ファイルの作成者までは確認できません。
  unsigned_some: 「署名なし」と表示されたファイルには署名がありません。SHA-256チェックサムで、ファイルを完全にダウンロードできたかどうかを確認できます。ただし、チェックサムは電子署名ではないため、ファイルの作成者までは確認できません。
  signing_key: 署名には、フィンガープリントが{fingerprint}のOpenPGP鍵を使用しています。公開鍵は{link}からダウンロードしてください。
  file:
    download: ダウンロード
    name: ファイル
    version: バージョン
    size: サイズ
    size_reading: 読み込み中…
    signature: 署名
    not_signed: 署名なし
    signature_link: このファイルのOpenPGP分離署名をダウンロード
    check: このファイルを検証する
  check:
    windows:
      open: PowerShellを開き、{command}などでファイルを保存したフォルダーに移動してから、次のコマンドを実行してください。
      result: チェックサムが一致すると{match}と表示されます。{mismatch}と表示された場合は、ファイルを削除してもう一度ダウンロードしてください。
    macos:
      open: 「ターミナル」を開き、{command}などでファイルを保存したフォルダーに移動してから、次のコマンドを実行してください。
      result: チェックサムが一致すると{match}と表示されます。{mismatch}と表示された場合は、ファイルを削除してもう一度ダウンロードしてください。
    linux:
      open: 端末で{command}などを実行してファイルを保存したフォルダーに移動し、次のコマンドを実行してください。
      result: チェックサムが一致すると{match}と表示されます。{mismatch}と表示された場合は、ファイルを削除してもう一度ダウンロードしてください。
---
