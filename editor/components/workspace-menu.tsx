'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Menu,
  X,
  Download,
  FileCode2,
  ShieldCheck,
  Settings2,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import WorkspaceOptions from '@/components/workspace-options';
import { version as appVersion } from '../package.json';
import KeyConfigScreen, {
  type KeyConfigScreenProps,
} from '@/components/key-config-screen';

type Props = KeyConfigScreenProps & {
  onResetOptions: () => void;
  busy: boolean;
  onClearCompilerCache: () => Promise<boolean>;
  onSave: () => void;
  keyboardHeight: number;
  defaultKeyboardHeight: number;
  onKeyboardHeightChange: (height: number) => void;
  keyboardBottomGap: number;
  defaultKeyboardBottomGap: number;
  onKeyboardBottomGapChange: (gap: number) => void;
  toolbarReversed: boolean;
  onToolbarReversedChange: (reversed: boolean) => void;
};
export default function WorkspaceMenu({
  keyConfig,
  onKeyConfigChange,
  onResetKeyConfig,
  keyConfigSaveError,
  onResetOptions,
  busy,
  onClearCompilerCache,
  onSave,
  keyboardHeight,
  defaultKeyboardHeight,
  onKeyboardHeightChange,
  keyboardBottomGap,
  defaultKeyboardBottomGap,
  onKeyboardBottomGapChange,
  toolbarReversed,
  onToolbarReversedChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<'menu' | 'options' | 'key-config'>(
    'menu',
  );
  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setScreen('menu');
  }
  const closeButton = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) {
      panel.current?.scrollTo({ top: 0 });
      (screen === 'menu' ? optionsButton : backButton).current?.focus({
        preventScroll: true,
      });
    }
  }, [open, screen]);
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger
        render={
          <Button
            variant="ghost"
            className="workspace-menu-button"
            aria-label="ワークスペースメニューを開く"
          />
        }
      >
        <Menu size={22} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="workspace-menu-backdrop" />
        <Dialog.Popup
          ref={panel}
          className={`workspace-menu-panel${screen === 'key-config' ? ' key-config-panel' : ''}`}
          initialFocus={false}
          finalFocus={false}
        >
          <div className="workspace-menu-heading">
            {screen !== 'menu' && (
              <Button
                variant="ghost"
                ref={backButton}
                aria-label={
                  screen === 'key-config'
                    ? 'オプションに戻る'
                    : 'メニューに戻る'
                }
                onClick={() =>
                  setScreen(screen === 'key-config' ? 'options' : 'menu')
                }
              >
                <ArrowLeft size={20} />
              </Button>
            )}
            <Dialog.Title
              className={
                screen === 'menu' ? 'workspace-menu-app-title' : undefined
              }
            >
              {screen === 'key-config'
                ? 'キーコンフィグ'
                : screen === 'options'
                  ? 'オプション'
                  : 'mobile++'}
              {screen === 'menu' && (
                <small
                  className="workspace-menu-version"
                  aria-label={`バージョン ${appVersion}`}
                >
                  v{appVersion}
                </small>
              )}
            </Dialog.Title>
            <Dialog.Close
              render={
                <Button
                  ref={closeButton}
                  variant="ghost"
                  aria-label="メニューを閉じる"
                />
              }
            >
              <X size={20} />
            </Dialog.Close>
          </div>
          {screen === 'key-config' ? (
            <>
              <Dialog.Description>
                フリックキーボードの文字の割り当てを設定します。
              </Dialog.Description>
              <KeyConfigScreen
                keyConfig={keyConfig}
                onKeyConfigChange={onKeyConfigChange}
                onResetKeyConfig={onResetKeyConfig}
                keyConfigSaveError={keyConfigSaveError}
              />
            </>
          ) : screen === 'options' ? (
            <>
              <Dialog.Description>
                キーボードと操作ボタンを調整します。
              </Dialog.Description>
              <WorkspaceOptions
                onOpenKeyConfig={() => setScreen('key-config')}
                onResetOptions={onResetOptions}
                busy={busy}
                onClearCompilerCache={onClearCompilerCache}
                toolbarReversed={toolbarReversed}
                onToolbarReversedChange={onToolbarReversedChange}
                keyboardHeight={keyboardHeight}
                defaultKeyboardHeight={defaultKeyboardHeight}
                onKeyboardHeightChange={onKeyboardHeightChange}
                keyboardBottomGap={keyboardBottomGap}
                defaultKeyboardBottomGap={defaultKeyboardBottomGap}
                onKeyboardBottomGapChange={onKeyboardBottomGapChange}
              />
            </>
          ) : (
            <>
              <Dialog.Description>
                スマホで書いて、そのまま実行できるC++エディタ
              </Dialog.Description>
              <div className="workspace-menu-file">
                <FileCode2 size={20} />
                <div>
                  <strong>main.cpp</strong>
                  <small>C++23 · UTF-8</small>
                </div>
              </div>
              <Button
                className="workspace-menu-save"
                variant="secondary"
                onClick={() => {
                  onSave();
                  changeOpen(false);
                }}
              >
                <Download size={17} />
                C++ファイルを保存
              </Button>
              <Button
                variant="secondary"
                ref={optionsButton}
                className="workspace-menu-options"
                onClick={() => setScreen('options')}
              >
                <Settings2 size={18} />
                オプション
                <ChevronRight size={18} />
              </Button>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>コードを書いて実行する</summary>
                <p>
                  コード欄をタップして編集し、上部の「コンパイルして実行」を押します。まだダウンロードしていないファイルがある場合は、表示された容量を確認して「同意」を押してください。実行画面に切り替わるとビルドが始まります。この時点ではプログラムはまだ実行されません。
                </p>
                <p>
                  ビルド中に標準入力を用意し、ビルドが終わったら「この入力で実行」を押してください。入力が不要なら空欄で構いません。標準入力はプログラムにまとめて渡します。実行中に入力を追加することはできません。
                </p>
                <p>
                  入力だけを変えて再実行できます。メモリは実行のたびに初期化されます。
                </p>
                <p>
                  コードを直すときは「編集へ」で戻ってください。カーソルの位置と「元に戻す」の履歴はそのまま残ります。ビルド中や実行中に戻ると、その処理は中断されます。
                </p>
                <p className="workspace-menu-privacy">
                  <ShieldCheck size={16} />
                  コードと標準入力をこのブラウザに自動保存します。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>キーボード・キーコンフィグ</summary>
                <p>
                  コード欄の初期設定はフリックキーボードです。上部の「キーボード切り替え」でフリックキーボードとOSキーボードを切り替えられます。実行画面の標準入力にはOSキーボードを使います。
                </p>
                <p>
                  文字キーをタップすると中央の文字を、フリックするとその方向の文字を入力できます。左側の「123」「ABC」で数字・記号と英字を切り替えます。「a/A」を押すと直前に入力した英字の大文字と小文字が切り替わります。削除キーを長押しすると、文字を続けて削除できます。
                </p>
                <p>
                  「;」でセミコロン、「→|」で空白2個を入力できます。「Comment out」でカーソルのある行や選択した行をコメントアウトしたり、コメントアウトを解除したりできます。改行すると、C++向けに自動でインデントが入ります。
                </p>
                <p>
                  「オプション」でフリックキーボードの高さと下部の余白を調整できます。「キーコンフィグ（ベータ版）」ではタップと上下左右のフリックに割り当てる文字を変更できます。割り当てはキーごとに規定値に戻すことも、すべてのキーをまとめて戻すこともできます。設定はこのブラウザに自動保存します。
                </p>
                <p>
                  「オプション」の「規定値に戻す」で元に戻るのは、ボタンの左右反転、キーボードの高さ、下部の余白だけです。キーコンフィグとキーボードの切り替え設定は変わりません。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>カーソル移動・範囲選択・貼り付け</summary>
                <p>
                  画面下部の「カーソル移動」パッドをスワイプするとカーソルが動きます。「範囲選択」パッドでは選択範囲を広げたり狭めたりできます。下部ツールバーの配置はメニューの「オプション」にある「ボタンを左右反転」で切り替えられます。
                </p>
                <p>
                  指を離しても選択は残り、「範囲選択」で引き続き範囲を調整できます。「カーソル移動」に触れると選択が解除され、カーソルは選択範囲の終点に移ります。下部のボタンで全選択・コピー・カット・ペースト・元に戻す・やり直すの操作もできます。
                </p>
                <p>
                  ペーストボタンを使うには、HTTPS接続とクリップボードの読み取り許可が必要です。ボタンが使えない場合は入力欄で端末標準の貼り付け操作を使ってください。日本語などの変換中は下部ツールバーを操作できません。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>ホーム画面に追加する</summary>
                <p>
                  iPhone・iPad：Safariでmobile++を開き、共有ボタンから「ホーム画面に追加」を選び、「追加」を押します。「Webアプリとして開く」が表示された場合は、オンにするとアプリのように開けます。
                </p>
                <p>
                  Android：Chromeでmobile++を開き、右上のメニューから「ホーム画面に追加」または「アプリをインストール」を選び、画面の案内に従ってください。表示名は端末やブラウザによって異なります。
                </p>
                <p>
                  ホーム画面から開くと、ブラウザで保存したコードが表示されない場合があります。大切なコードは事前に「C++ファイルを保存」で残してください。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>保存とデータの扱い</summary>
                <p>
                  コードと標準入力はこの端末のブラウザに自動保存します。コードや標準入力をサーバーに送信せず、コンパイルも実行もブラウザ内で行います。
                </p>
                <p>
                  自動保存した内容は他の端末と同期されず、ブラウザのデータを消すと失われます。大切なコードは「C++ファイルを保存」で残してください。ビルド後は実行画面からWASMも保存できます。
                </p>
                <p>
                  ビルド前に、まだダウンロードしていないコンパイラのファイルと、コードに応じて使う高速化ヘッダーやBoostヘッダーの容量を確認します。ダウンロードが必要な場合は「同意」を押すとビルドが始まります。
                </p>
                <p>
                  ダウンロードしたファイルは可能な場合にキャッシュします。キャッシュを削除したときやキャッシュが消えたとき、使うヘッダーを変更したときは、再度ダウンロードが必要になる場合があります。オフラインでの動作は保証しません。
                </p>
                <p>
                  「オプション」または実行画面の「コンパイラのキャッシュを削除」で、ダウンロード済みのファイルを削除できます。同じダイアログに削除完了のメッセージが表示されたら「OK」で閉じます。
                </p>
                <p>
                  キャッシュを削除してもコード・標準入力・キーボード設定は残ります。ビルド結果は破棄されるため、再度ビルドが必要です。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>使えるC++と実行の制限</summary>
                <p>
                  Clang 22開発版・C++23・libc++で実行します。AtCoder Library
                  v1.6、bits/stdc++.h互換ヘッダー、Boost 1.88.0のヘッダーを利用できます。C++23のすべての機能に対応するわけではありません。
                </p>
                <p>
                  Boostで使えるのはヘッダーだけで完結する機能です。初期コードにはBoostのヘッダーを含めていないので、必要なヘッダーを自分で#includeしてください。ソースにboost/がある場合は約15.1 MiBを4分割して追加でダウンロードします。ビルド済みのBoostライブラリは同梱していません。例外が必要な処理は異常終了します。
                </p>
                <p>
                  コードと標準入力はそれぞれ20万文字まで、標準出力と標準エラーは合わせて20万文字までです。ビルドは各段階で4分、実行は5秒で停止します。「停止する」で中断した場合も、再開するにはもう一度ビルドが必要です。
                </p>
                <p>
                  C++例外、スレッド、OSプロセス、ネットワーク、PBDSには対応していません。longとポインタは32bitです。64bit整数にはlong
                  longなどを使ってください。最適化は無効で、実行時間はAtCoderなどのジャッジと比較できません。
                </p>
                <p>
                  起動やビルドに失敗した場合は、通信状態を確認し、不要なタブを閉じてビルドし直してください。端末のメモリ不足で動作しない場合もあります。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>ご利用にあたって</summary>
                <p>
                  mobile++は個人で使うために作り、無料で公開しているツールです。正確性・安定性・安全性、継続的な提供やサポートは保証しません。
                </p>
                <p>
                  予告なく仕様を変更したり、提供を停止したり、公開を終了したりする場合があります。
                </p>

                <p>
                  ほぼ全部Codex等につくってもらったので、あまり理解できていません(カス)
                </p>
                <p>
                  ご自身の判断でご利用ください。大切なコードや入力データはご自身で定期的にバックアップすることをおすすめします。コードの保存には「C++ファイルを保存」を使えます。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>作成者情報</summary>
                <p>
                  <a href="https://deuteridayo.jp" target="_blank" rel="noreferrer">
                    ウェブサイト
                  </a>
                </p>
                <p>
                  じゅーすいそ（X:{' '}
                  <a href="https://x.com/deuteridayodayo" target="_blank" rel="noreferrer">
                    @deuteridayodayo
                  </a>
                  ）
                </p>
                <p>
                  何かあればDMまでどうぞ。
                  <br />
                  （すべてに対応できるとは限りません）
                </p>
                <p>
                  空彩じゅーす（X:{' '}
                  <a href="https://x.com/sorairo_juice" target="_blank" rel="noreferrer">
                    @sorairo_juice
                  </a>
                  ）の名義で自撮りも載せてます。フォローしてくれると励みになります！
                </p>
              </details>
              <div className="workspace-menu-help">
                <a
                  className="inline-flex min-h-11 items-center"
                  href="https://github.com/deuteridayo/mobile-plusplus"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHubリポジトリ ↗
                </a>
              </div>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>第三者ライセンス</summary>
                <p>
                  同梱しているライブラリにはそれぞれの元のライセンスが適用されます。
                </p>
                <a href="/licenses.html" target="_blank" rel="noreferrer">
                  第三者ライセンスと変更点 ↗
                </a>
              </details>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
