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
                  コード欄をタップして編集し、上部の「コンパイルして実行」を押します。未取得の資材がある場合は、表示される容量を確認して「同意」を押してください。その後、実行画面に移ってビルドが始まります。この時点ではプログラムは実行されません。
                </p>
                <p>
                  ビルド中に標準入力を用意し、完了後に「この入力で実行」を押してください。入力が不要なら空欄で構いません。入力はまとめて渡され、実行中には追加できません。
                </p>
                <p>
                  入力だけを変えて再実行できます。毎回メモリは初期化されます。コードを直すときは「編集へ」で戻ってください。編集中のカーソル位置と元に戻す履歴は保持されます。処理中に戻ると中断します。
                </p>
                <p className="workspace-menu-privacy">
                  <ShieldCheck size={16} />
                  コードと標準入力をこのブラウザに自動保存します。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>キーボード・キーコンフィグ</summary>
                <p>
                  コード欄は初期設定でフリックキーボードを使います。上部の「キーボード切り替え」でOSキーボードと切り替えられます。実行画面の標準入力はOSキーボードを使います。
                </p>
                <p>
                  文字キーはタップで中央、フリックで各方向の文字を入力します。左側の「123」「ABC」で数字・記号と英字を切り替えます。「a/A」は直前に入力した英字の大文字・小文字を切り替えます。削除キーは長押しで連続削除できます。
                </p>
                <p>
                  「;」でセミコロン、「→|」で空白2個を入力できます。「Comment out」はカーソルの行や選択した行のコメントアウト・解除を行います。改行時はC++向けの自動インデントが働きます。
                </p>
                <p>
                  「オプション」でフリックキーボードの高さと下部の余白を調整できます。「キーコンフィグ（ベータ版）」では文字キーのタップ・上下左右の割り当てを変更し、キー単位・全キーで規定値に戻せます。設定はこのブラウザに自動保存します。
                </p>
                <p>
                  オプションの「規定値に戻す」はボタンの左右反転・キーボードの高さ・下部の余白だけを戻します。キーコンフィグとキーボードの切り替え設定は変更しません。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>カーソル移動・範囲選択・貼り付け</summary>
                <p>
                  下部の「カーソル移動」パッドをスワイプするとカーソルが動きます。「範囲選択」パッドでは選択範囲を伸ばしたり縮めたりできます。メニューの「オプション」内の「ボタンを左右反転」で下部ツールバーの配置を切り替えられます。
                </p>
                <p>
                  指を離しても選択は残ります。「範囲選択」で続けて調整し、「カーソル移動」に触れると選択の終点で解除します。全選択・コピー・カット・ペースト・元に戻す・やり直すも下部のボタンで操作できます。
                </p>
                <p>
                  ペーストボタンにはHTTPS接続とクリップボードの読み取り許可が必要です。使えない場合は、入力欄で端末標準の貼り付け操作を使ってください。日本語などの変換中は下部ツールの操作を抑止します。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>ホーム画面に追加する</summary>
                <p>
                  iPhone・iPad：Safariでmobile++を開き、共有ボタンから「ホーム画面に追加」を選び、「追加」を押します。「Webアプリとして開く」が表示される場合はオンにすると、アプリのように開けます。
                </p>
                <p>
                  Android：Chromeでmobile++を開き、右上のメニューから「ホーム画面に追加」または「アプリをインストール」を選び、画面の案内に従ってください。表示名は端末やブラウザによって異なります。
                </p>
                <p>
                  ホーム画面から開いたときは、ブラウザで保存したコードが表示されない場合があります。大切なコードは事前に「C++ファイルを保存」で残してください。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>保存とデータの扱い</summary>
                <p>
                  コードと標準入力は、この端末のブラウザに自動保存します。コードや入力をサーバーへ送信せず、コンパイルも実行もブラウザ内で行います。
                </p>
                <p>
                  自動保存した内容は他の端末と同期されず、ブラウザデータを消すと失われます。大切なコードは「C++ファイルを保存」で残してください。ビルド後は実行画面からWASMも保存できます。
                </p>
                <p>
                  ビルド前に未取得のコンパイラ資材と、コードに応じた高速化ヘッダー・Boostヘッダーの容量を確認します。取得が必要な場合は「同意」を押すとビルドを開始します。取得済みの資材は可能な場合にキャッシュします。キャッシュの削除・消失や使うヘッダーの変更で再取得が必要になる場合があり、オフライン動作は保証しません。
                </p>
                <p>
                  「オプション」または実行画面の「コンパイラのキャッシュを削除」で取得済み資材を削除できます。完了は同じダイアログに表示され、「OK」で閉じます。コード・標準入力・キーボード設定は削除しませんが、ビルド結果は破棄されるため再ビルドが必要です。
                </p>
              </details>
              <details name="workspace-help" className="workspace-menu-help">
                <summary>使えるC++と実行の制限</summary>
                <p>
                  Clang 22開発版・C++23・libc++で実行します。AtCoder Library
                  v1.6、bits/stdc++.h互換ヘッダー、Boost 1.88.0のヘッダーを利用できます。C++23のすべての機能に対応するわけではありません。
                </p>
                <p>
                  Boostはヘッダーのみで完結する機能が対象です。必要なものを自分で#includeしてください。初期コードには含まれず、ソースにboost/がある場合に約15.1 MiBを4分割で追加取得します。ビルド済みBoostライブラリは同梱せず、例外が必要な処理は異常終了します。
                </p>
                <p>
                  コードと標準入力はそれぞれ20万文字、出力は標準出力・標準エラーを合わせて20万文字まで。ビルドは各段階4分、実行は5秒で停止します。「停止する」で中断した場合も、再開にはビルドが必要です。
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
                  mobile++は個人用途で制作し、無料で公開しているツールです。正確性・安定性・安全性、継続的な提供やサポートを保証するものではありません。
                </p>
                <p>
                  予告なく仕様を変更したり、提供を停止したり、公開を終了したりする場合があります。
                </p>

                <p>
                  ほぼ全部Codex等につくってもらったので、あまり理解できていません(カス)
                </p>
                <p>
                  利用はご自身の判断で行ってください。大切なコードや入力データは、ご自身で定期的にバックアップすることをおすすめします。コードは「C++ファイルを保存」で保存できます。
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
                  ）名義で自撮りを載せたりもしてます。フォローしてくれると励みになります！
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
                  同梱ライブラリには、それぞれの元のライセンスが適用されます。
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
