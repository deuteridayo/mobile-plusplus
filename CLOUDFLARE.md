# Cloudflare Pagesへの公開

アプリはブラウザ内でC++のコンパイル・実行を行うため、Pages向けに静的HTMLを生成できます。
既存のWorkers向け `npm run build` はそのまま利用できます。

## GitHub連携

Cloudflareの「Workers & Pages」からPagesプロジェクトを作成し、
GitHubの `deuteridayo/mobile_plusplus` を選択します。
GitHub Appの許可は、このリポジトリだけを対象にしてください。
リポジトリを公開に変更する必要はありません。

| 設定 | 値 |
| --- | --- |
| 本番ブランチ | `main` |
| フレームワーク | None |
| Root directory | `editor` |
| Build command | `npm run build:pages` |
| Build output directory | `dist/client` |
| 環境変数 | `NODE_VERSION=22.23.2` |

ビルドの依存インストールにはコミット済みの `package-lock.json` を使います。
`build:pages` は静的HTMLとクライアント資材を生成し、第三者ライセンス本文とリンクを検査します。
コンパイラ資材はリポジトリに含まれる分割済みファイルを利用します。
公開対象は `dist/client` だけです。`dist/server`、ソース全体、`.git`、`.env` はアップロードしません。

初回デプロイ完了後、Cloudflareに表示された実際の `https://<project>.pages.dev` を開き、
編集画面、C++のコンパイル・実行、第三者ライセンスページを確認してください。
以後、連携したブランチへのpushで再ビルド・デプロイされます。

## フリックキーボード

`main` は同じリポジトリ内の `packages/flick-keyboard` を利用します。`prebuild:pages` がキーボードの依存導入とビルドを行います。自動依存インストールを省略する構成は [DEV_KEYBOARD.md](DEV_KEYBOARD.md#cloudflare-pages-の設定) を参照してください。

## 非公開リポジトリと配信物

リポジトリの非公開設定と、Webアプリの公開設定は別です。
サイト訪問者は配信されたJavaScript、WASM、コンパイラ資材、第三者表記を取得できます。
秘密情報をクライアント側のファイルやビルド時の公開環境変数に入れないでください。
同梱する第三者ライセンスとNOTICEは配信物に保持します。

## deuteridayo.jpで使う場合

最も構成が少ないのは、PagesのCustom domainsでサブドメイン
（例：`mobile.deuteridayo.jp`）を設定する方法です。
利用するホスト名と現在のDNS設定を確認してから設定します。

`https://deuteridayo.jp/mobile_plusplus/` を使う場合、PagesのCustom domainsだけでは
パス単位の振り分けはできません。Cloudflareでプロキシされている既存ドメイン上で、
`deuteridayo.jp/mobile_plusplus` と `deuteridayo.jp/mobile_plusplus/*` にWorkerを割り当て、
Pagesへ中継する構成が考えられます。
その場合はアプリの `basePath`、コンパイラWorkerのURL、ライセンスへのリンク、
manifest・アイコンのURLも同じ接頭辞に揃える必要があります。
現時点のPagesビルドはホストのルート `/` 用です。このままパス用Workerだけを追加しないでください。
既存サイトへの影響とホスト名の希望を確認してから、パス対応とルート設定を一緒に行います。

## 公式ドキュメント

- [PagesとGitHubの連携](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Pagesの制限](https://developers.cloudflare.com/pages/platform/limits/)
- [Pagesの独自ドメイン](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Workers Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/)
