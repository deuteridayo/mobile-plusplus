# mobile++ の構成

見た目・操作仕様を保ちながら変更するための案内です。

## 画面と状態

- `app/page.tsx`: エディタと実行画面の組み立て。画面切り替え時もエディタはアンマウントせず、`hidden` で保持します。
- `hooks/use-workspace.ts`: Workerの寿命、ビルド・実行・停止、タイムアウト、結果と画面の状態。
- `hooks/use-draft.ts`: ソースと標準入力の復元・自動保存。保存キーと350msの遅延は既存データとの互換性のため維持します。
- `components/run-screen.tsx`: ビルド状況、標準入力、結果の表示。
- `lib/download-estimate.js` / `components/download-consent.tsx`: ソースとCache Storageから未取得資材の容量を算出し、必要なときだけ同意を求めます。
- `components/clear-compiler-cache-button.tsx`: 確認・削除中・完了／失敗を同じダイアログに表示します。削除処理は `use-workspace.ts` が成功可否を返し、コードや入力の自動保存は削除しません。
- `components/key-config-screen.tsx` / `hooks/use-key-config.ts`: オプション内のキーコンフィグ（ベータ版）、端末内への保存・復元とキーボードへの反映。文字キーの5方向を変更でき、レイアウト設定のリセットとは分けて管理します。
- `lib/download.ts`: C++ファイルとWASMの保存。

## エディタとiOS

- `components/code-editor.tsx`: CodeMirrorの作成と破棄、編集・クリップボードAPI、IME処理。
- `lib/editor-theme.ts`: CodeMirrorのフォント、余白、色。
- `lib/editor-navigation.ts` / `trackpad-gesture.ts`: 選択範囲と仮想列、スワイプから移動への変換。
- `lib/editor-scroll.ts`: カーソル追従をエディタ内部に限定。
- `lib/contain-editor-swipe.ts`: スクロール不能な方向へのスワイプをSafariへ伝えないための処理。
- `lib/pin-to-visual-viewport.ts`: キーボード開閉やSafariの表示範囲移動に対する位置補正。
- `components/viewport-header.tsx` / `cursor-toolbar.tsx`: body直下の操作部。フォーカス維持やポインターキャプチャを担当。
- `app/globals.css`: 画面全体のスタイル。メディアクエリと後続ルールの優先順位も仕様の一部です。

スクロール・フォーカス・タッチの処理は異なるブラウザ動作を制御しています。似ていても単一のイベントハンドラへまとめないでください。入力中のdocument差し替えや、タッチ開始の一律キャンセルはIME・スクロール・キーボードに影響します。

## コンパイラ

`public/compiler.worker.js` が読み込み・整合性検証・キャッシュ・Clang・WASI実行を担当します。Workerは必要なダウンロードの同意後に作成し、成功後は再利用します。停止・タイムアウト・キャッシュ削除時はWorkerとビルド結果を破棄します。

`public/vendor` と `public/toolchain/clang22` は配布・生成資産です。通常のリファクタリングやフォーマットの対象にせず、`scripts/prepare-*` で更新します。

Boost 1.88.0のヘッダー資材は `scripts/prepare-boost.mjs` で生成します。`public/toolchain/boost.js` の検出・資材一覧をWorkerとダウンロード容量見積もりで共有し、Boostを使うソースだけ追加取得・展開します。各gzipは約5 MiB（展開後 約40 MiB以下）で、1つずつ取得・検証・展開し、仮想ファイルツリーに追加します。全資材の結合や巨大なJSON文字列の一括解析は行いません。初期コードと既存PCHは変更しません。例外非対応の実行環境用に、Boostの例外フックは異常終了へ接続します。

## 確認

```sh
npm run test:editor
npm run test:build-flow
npm run test:compiler
npx tsc --noEmit
npm run build
```

`test-workspace.mjs` は自動保存、二重ビルド、Worker応答、実行の再試行、古い応答、タイムアウト、破棄を確認します。Node上のテストはiOS Safariの実機確認を代替しません。

## キーボードと移動パッドの調整先

- 独自キーボードのキー配置・フリック・本体スタイル: `packages/flick-keyboard/src/`。エディタとの接続は `components/flick-keyboard.tsx`、画面との配置調整は `styles/flick-keyboard.css`。
- 移動・範囲選択パッドの表示: `components/cursor-trackpad.tsx`。ジェスチャーと押し続け処理は `hooks/use-cursor-trackpad.ts`、座標とスクロール処理は `lib/continuous-navigation.ts`。
- パッドの感度・端スクロール速度: `lib/trackpad-settings.mjs`。`lib/trackpad-gesture.ts` が入力イベントの時刻から指の速度を測り、200px/秒以下では0.6倍、200〜400px/秒では0.6〜1.3倍へ線形に変化し、それ以上は1.3倍の移動倍率を適用します。端での自動スクロール速度とは独立です。ツールバーの配置・色・サイズは `styles/cursor-toolbar.css`。
- `components/cursor-toolbar.tsx` は編集ボタンとパッドの並び、画面への固定、キーボードの配置を担当。
