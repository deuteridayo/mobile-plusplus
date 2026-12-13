'use client';
/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Keyboard users need to focus and scroll compiler messages and program output. */
import { useRef } from 'react';
import ClearCompilerCacheButton from '@/components/clear-compiler-cache-button';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Check,
  Circle,
  Loader2,
  Play,
  Terminal,
  ArrowRight,
  Download,
  X,
  Clipboard,
  Trash2,
} from 'lucide-react';
import {
  labels,
  type Stage,
  type BuildStep,
  type BuildInfo,
  type RunResult,
  type BuildEvent,
} from '@/lib/execution';

type Props = {
  stage: Stage;
  assetLabel: string;
  buildStep: BuildStep;
  buildInfo: BuildInfo | null;
  events: BuildEvent[];
  stdin: string;
  onStdin: (value: string) => void;
  onExecute: () => void;
  onClearCompilerCache: () => Promise<boolean>;
  busy: boolean;
  canExecute: boolean;
  stdout: string;
  diagnostics: string;
  notice: string;
  result: RunResult | null;
  onDownload: () => void;
  hasWasm: boolean;
};
const steps = [
  { key: 'loading', title: 'コンパイラを準備' },
  { key: 'compiling', title: 'C++をコンパイル' },
  { key: 'linking', title: 'WASMを生成' },
] as const;
export default function RunScreen(p: Props) {
  const stdinRef = useRef<HTMLTextAreaElement>(null);
  const building = ['loading', 'compiling', 'linking'].includes(p.stage);
  const running = p.stage === 'running';
  const index = steps.findIndex((step) => step.key === p.buildStep);
  async function pasteStdin() {
    if (p.stage === 'running' || !navigator.clipboard?.readText) return;
    try {
      const text = await navigator.clipboard.readText();
      const input = stdinRef.current;
      if (!input) {
        p.onStdin(p.stdin + text);
        return;
      }
      const start = input.selectionStart,
        end = input.selectionEnd;
      p.onStdin(p.stdin.slice(0, start) + text + p.stdin.slice(end));
      requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(start + text.length, start + text.length);
      });
    } catch {
      // Clipboard access may be unavailable until Safari grants permission.
    }
  }
  return (
    <section className="run-screen" aria-label="ビルドと実行">
      <div className="execution-heading">
        <div>
          <p className="eyebrow">RUN CONSOLE</p>
          <h1>ビルドと実行</h1>
        </div>
        <span className="execution-file">main.cpp · C++23</span>
      </div>
      <section className="build-card" aria-labelledby="build-title">
        <div className="execution-card-heading">
          <h2 id="build-title">ビルド状況</h2>
          <output className="build-status">
            {building ? (
              <Loader2 size={14} className="spin" />
            ) : p.buildInfo ? (
              <Check size={14} />
            ) : (
              <Circle size={14} />
            )}{' '}
            {p.buildInfo ? 'ビルド完了' : labels[p.stage]}
          </output>
        </div>
        <ol className="build-steps">
          {steps.map((step, i) => {
            const complete = !!p.buildInfo || index > i;
            const current = building && index === i;
            const failed = !p.buildInfo && p.stage === 'error' && index === i;
            return (
              <li
                key={step.key}
                className={`${complete ? 'complete' : ''} ${current ? 'current' : ''} ${failed ? 'failed' : ''}`}
                aria-current={current ? 'step' : undefined}
              >
                {complete ? (
                  <Check size={17} />
                ) : current ? (
                  <Loader2 size={17} className="spin" />
                ) : failed ? (
                  <X size={17} />
                ) : (
                  <Circle size={17} />
                )}
                <span>{step.title}</span>
              </li>
            );
          })}
        </ol>
        {p.stage === 'loading' && <p className="build-asset">{p.assetLabel}</p>}
        {p.buildInfo && (
          <p className="build-summary">
            {p.buildInfo.cacheHit ? '前回ビルドしたWASMを再利用' : 'ビルド成功'} ·{' '}
            {(p.buildInfo.buildElapsed / 1000).toFixed(2)}秒 ·{' '}
            {(p.buildInfo.wasmBytes / 1024).toFixed(1)} KB
          </p>
        )}
        <details className="build-log">
          <summary>処理ログ（{p.events.length}件）</summary>
          <ol>
            {p.events.map((event, i) => (
              <li key={i}>
                <time>{(event.at / 1000).toFixed(1)}s</time>
                <span>{event.text}</span>
              </li>
            ))}
          </ol>
        </details>
        {p.diagnostics && (
          <details className="build-diagnostics" open={p.stage === 'error'}>
            <summary>コンパイラのメッセージ</summary>
            <pre tabIndex={0}>{p.diagnostics}</pre>
          </details>
        )}
      </section>
      {p.notice && (
        <output
          className={`notice ${p.stage === 'error' || (p.result && p.result.exitCode !== 0) ? 'notice-error' : ''}`}
        >
          {p.notice}
        </output>
      )}
      <div className="execution-panels">
        <section className="execution-input" aria-labelledby="run-input-title">
          <div className="execution-card-heading">
            <h2 id="run-input-title">
              <ArrowRight size={16} />
              標準入力
            </h2>
            <small>STDIN</small>
          </div>
          <div className="execution-input-body">
            <div className="stdin-label-row">
              <label htmlFor="run-stdin">プログラムに渡す入力</label>
              <div className="stdin-actions">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={running || !p.stdin}
                  onClick={() => p.onStdin('')}
                >
                  <Trash2 size={15} />
                  クリア
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={running}
                  onClick={() => {
                    void pasteStdin();
                  }}
                >
                  <Clipboard size={15} />
                  ペースト
                </Button>
              </div>
            </div>
            <Textarea
              ref={stdinRef}
              id="run-stdin"
              aria-label="標準入力"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              maxLength={200000}
              disabled={running}
              value={p.stdin}
              onChange={(e) => p.onStdin(e.target.value)}
              placeholder={
                '例: 12 30\n入力が不要なら空欄のままで実行できます。'
              }
            />
            <p className="input-hint">
              {building
                ? 'ビルド中にも入力できます。完了後に「この入力で実行」を押してください。'
                : '入力は実行開始時にまとめて渡し、末尾でEOFになります。入力が不要なら空欄にしてください。'}
            </p>
            <Button
              className="run-button input-run-button"
              disabled={!p.canExecute || building || running}
              onClick={p.onExecute}
            >
              {building || running ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Play size={16} />
              )}{' '}
              {building
                ? 'ビルド完了を待っています'
                : running
                  ? '実行中'
                  : p.result
                    ? 'この入力で再実行'
                    : 'この入力で実行'}
            </Button>
          </div>
        </section>
        <section
          className="execution-output"
          aria-labelledby="run-output-title"
        >
          <div className="execution-card-heading">
            <h2 id="run-output-title">
              <Terminal size={16} />
              実行結果
            </h2>
            <small>OUTPUT</small>
          </div>
          <div className="output-area">
            {p.stdout ? (
              <pre
                className="terminal-output"
                tabIndex={0}
                aria-label="標準出力と標準エラー"
              >
                {p.stdout}
              </pre>
            ) : (
              <div className="console-empty">
                {running ? (
                  <Loader2 size={28} className="spin" />
                ) : p.result ? (
                  <Check size={28} />
                ) : (
                  <Terminal size={28} />
                )}
                <p>
                  {running
                    ? 'プログラムを実行しています'
                    : p.result
                      ? '実行が終了しました'
                      : 'ここに標準出力・標準エラーが表示されます'}
                </p>
                <small>
                  {p.result
                    ? 'このプログラムからの出力はありません。'
                    : 'ビルドが完了したら、標準入力を確認して実行してください。'}
                </small>
              </div>
            )}
          </div>
          {p.result && (
            <div className="run-result">
              <span className={p.result.exitCode === 0 ? 'success' : 'failure'}>
                終了コード {p.result.exitCode}
              </span>
              <span>実行 {(p.result.runElapsed / 1000).toFixed(3)}秒</span>
            </div>
          )}
        </section>
      </div>
      <div className="execution-footer">
        <span>コンパイルも実行もこのブラウザ内で行います。</span>
        <ClearCompilerCacheButton busy={p.busy} onClear={p.onClearCompilerCache} />
        <Button
          variant="ghost"
          disabled={!p.hasWasm || running}
          onClick={p.onDownload}
        >
          <Download size={15} />
          WASMを保存
        </Button>
      </div>
    </section>
  );
}
