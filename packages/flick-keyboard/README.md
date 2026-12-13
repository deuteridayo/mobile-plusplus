# mobile-flick-keyboard

モバイル向けの英字・数字・C++記号フリックキーボード。左列の「123」「ABC」で面を切り替え、記号面の最下段左の空き位置からセミコロンを入力できます。mobile++ と同じリポジトリで管理するローカル React パッケージです。エディタ・CodeMirror・Tailwind CSS への依存はありません。

## 開発

Node.js 22.13 以上を使います。

```sh
npm ci
npm test
```

`src/flick-keyboard.tsx` が操作と表示、`src/flick-input.ts` が配列と方向判定、`src/styles.css` がスタイルです。変更後は `npm run build` で `dist/` を更新します。`dist/` は Git 管理しません。インストール時にはビルドせず、利用側の起動・ビルド前に明示的にビルドします。

## mobile++ から使う

エディタと同じリポジトリ内に配置します。

```text
mobile_plusplus/
  editor/
  packages/
    flick-keyboard/
```

リポジトリのルートで次を実行します。

```sh
npm --prefix packages/flick-keyboard ci
npm --prefix editor ci
npm --prefix editor run dev
```

エディタは `file:../packages/flick-keyboard` を参照します。起動・ビルド前にキーボードもビルドされます。開発サーバー起動中にキーボードを編集した場合は、エディタ側で `npm run build:keyboard` を実行してください。

```tsx
'use client';
import { FlickKeyboard } from 'mobile-flick-keyboard';
import 'mobile-flick-keyboard/styles.css';

export function Keyboard() {
  return (
    <FlickKeyboard
      onInput={(text) => console.log('入力', text)}
      onToggleLastLetterCase={() => console.log('直前の英字の大小文字を切替')}
      onToggleComment={() => console.log('行コメントを切替')}
      onBackspace={() => console.log('削除')}
      onNewline={() => console.log('改行')}
    />
  );
}
```

CSS はアプリのグローバル CSS から `@import 'mobile-flick-keyboard/styles.css';` でも読み込めます。

- `onInput(text)`: 文字・空白を入力します。`→|` はTab文字ではなく空白2個です。
- `onToggleLastLetterCase()`: `a/A` で直前の英字の大文字・小文字を切り替えます。直前の入力が英字の場合に呼び出します。実際の編集は利用側が処理します。
- `onToggleComment()`: `Comment out` で行コメントの切り替えを要求します。対象行の判断と編集は利用側が処理します。
- `onBackspace()`: 削除します。長押しで繰り返し呼び出します。
- `onNewline()`: 改行します。自動インデントは利用側が処理します。
- `onHeightChange?(height)`: キーボードの高さを px で通知します。アンマウント時は `0` を通知します。関数の参照は安定させてください。
- `keyConfig?`: 文字キーIDごとの割り当て。配列は中央・左・上・右・下の5文字列で、空文字列の方向は入力しません。`normalizeKeyConfig(value)` は未知のキー・不正値を除き、各方向32文字までの変更分だけを返します。`configuredKey(key, config)` で表示・入力用のキーを取得できます。

mobile++ では「オプション」→「キーコンフィグ（ベータ版）」から変更し、端末のブラウザに自動保存します。操作キーと配置は変更対象外です。キー単位・全キーの規定値への復元に対応します。

色は `--flick-border`、`--flick-secondary`、`--flick-foreground`、`--flick-primary`、`--flick-primary-foreground`、`--flick-muted-foreground` で変更できます。未指定の場合はアプリの同名変数（`--primary` など）、さらに既定色へフォールバックします。

## Git 管理と CI

ソースとロックファイルはエディタと同じリポジトリへコミットします。別リポジトリの取得や参照コミットの更新は不要です。`private: true` は npm レジストリへの誤公開を防ぐ設定です。

CI はエディタ側の `node scripts/build-pages-ci.mjs` でエディタの依存をインストールし、Pages 向けにビルドします。`prebuild:pages` がキーボードの開発依存をインストールしてからビルドするため、Cloudflare標準の自動依存インストールと `npm run build:pages` の組み合わせでも動作します。詳しくは [`DEV_KEYBOARD.md`](../../DEV_KEYBOARD.md) を参照してください。

iOS Safari 実機での操作感・標準キーボードの抑制は別途確認が必要です。
