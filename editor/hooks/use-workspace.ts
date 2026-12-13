'use client';
import { useEffect, useRef, useState } from 'react';
import type { EditorHandle } from '@/components/code-editor';
import { useDraft } from './use-draft';
import { estimateCompilerDownload } from '@/lib/download-estimate';
import {
  labels,
  type Stage,
  type BuildStep,
  type BuildInfo,
  type RunResult,
  type BuildEvent,
} from '@/lib/execution';

// Own the build lifecycle and screen transitions; the page only renders them.
export function useWorkspace() {
  const { source, setSource, editorDocument, stdin, setStdin, saveError } =
    useDraft();
  const [checkingDownload, setCheckingDownload] = useState(false);
  const [downloadBytes, setDownloadBytes] = useState<number | null>(null);
  const consent = useRef<((accepted: boolean) => void) | null>(null);
  const [screen, setScreen] = useState<'editor' | 'run'>('editor');
  const [stage, setStage] = useState<Stage>('idle');
  const [buildStep, setBuildStep] = useState<BuildStep>('loading');
  const [buildInfo, setBuildInfo] = useState<BuildInfo | null>(null);
  const [events, setEvents] = useState<BuildEvent[]>([]);
  const [stdout, setStdout] = useState('');
  const [diagnostics, setDiagnostics] = useState('');
  const [notice, setNotice] = useState('');
  const [assetLabel, setAssetLabel] = useState('');
  const [result, setResult] = useState<RunResult | null>(null);
  const [wasm, setWasm] = useState<ArrayBuffer | null>(null);
  const [canExecute, setCanExecute] = useState(false);
  const editor = useRef<EditorHandle>(null);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);
  const buildId = useRef(0);
  const preparedId = useRef<number | null>(null);
  const buildStarted = useRef(0);
  const busy = ['loading', 'compiling', 'linking', 'running'].includes(stage);
  function clearTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }
  function log(text: string) {
    setEvents((v) => [
      ...v.slice(-119),
      { text, at: performance.now() - buildStarted.current },
    ]);
  }
  function terminate(message: string) {
    clearTimer();
    worker.current?.terminate();
    worker.current = null;
    busyRef.current = false;
    preparedId.current = null;
    setCanExecute(false);
    setStage('stopped');
    setNotice(message);
    log(message);
  }
  function deadline(ms: number, message: string) {
    clearTimer();
    timer.current = setTimeout(() => terminate(message), ms);
  }
  useEffect(
    () => () => {
      ++buildId.current;
      consent.current?.(false);
      worker.current?.terminate();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [screen]);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('editor-active', screen === 'editor');
    return () => root.classList.remove('editor-active');
  }, [screen]);
  async function startBuild() {
    if (busyRef.current) return;
    const runSource = editor.current?.getSource() ?? source;
    if (!runSource.trim()) {
      setNotice('C++コードを入力してください。');
      return;
    }
    if (runSource.length > 200000) {
      setNotice('コードは200,000文字以内にしてください。');
      return;
    }
    if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') {
      setNotice('このブラウザはWeb Worker / WebAssemblyに対応していません。');
      return;
    }
    busyRef.current = true;
    setCheckingDownload(true);
    setNotice('');
    const preflightId = buildId.current;
    try {
      const bytes = await estimateCompilerDownload(runSource);
      if (buildId.current !== preflightId) return;
      if (bytes > 0) {
        const accepted = await new Promise<boolean>((resolve) => {
          consent.current = resolve;
          setDownloadBytes(bytes);
        });
        if (!accepted || buildId.current !== preflightId) return;
      }
    } catch {
      setNotice('コンパイラのダウンロード容量を確認できませんでした。通信状態を確認して再実行してください。');
      return;
    } finally {
      consent.current = null;
      setDownloadBytes(null);
      setCheckingDownload(false);
      busyRef.current = false;
    }
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    const id = ++buildId.current;
    buildStarted.current = performance.now();
    preparedId.current = null;
    busyRef.current = true;
    setSource(runSource);
    setScreen('run');
    setStage('loading');
    setBuildStep('loading');
    setCanExecute(false);
    setBuildInfo(null);
    setEvents([
      {
        text: 'ビルドを開始しました。標準入力はこの画面で用意できます。',
        at: 0,
      },
    ]);
    setStdout('');
    setDiagnostics('');
    setNotice('');
    setResult(null);
    setWasm(null);
    setAssetLabel(
      '必要なコンパイラ資材を準備しています。コードの送信はありません。',
    );
    try {
      if (!worker.current)
        worker.current = new Worker('/compiler.worker.js', { type: 'module' });
      const current = worker.current;
      current.onmessage = ({ data }) => {
        if (worker.current !== current || buildId.current !== id) return;
        if (data.type === 'stage') {
          setStage(data.stage);
          if (
            data.stage === 'loading' ||
            data.stage === 'compiling' ||
            data.stage === 'linking'
          ) {
            setBuildStep(data.stage);
            log(labels[data.stage as Stage]);
            // C++ templates can legitimately take longer than a minute on mobile.
            // Keep the Worker alive so its loaded compiler and PCH stay reusable.
            if (data.stage !== 'loading')
              deadline(
                240000,
                '処理が4分を超えたため停止しました。停止ボタンでいつでも中断できます。',
              );
          } else if (data.stage === 'running') {
            deadline(5000, '実行が5秒を超えたため停止しました。');
          }
        }
        if (data.type === 'asset') {
          const message = `${data.name} · ${data.cached ? 'キャッシュから読込' : 'ダウンロード'} (${(data.bytes / 1048576).toFixed(1)} MiB)`;
          setAssetLabel(message);
          log(message);
        }
        if (data.type === 'output') {
          if (data.stage === 'running') setStdout((v) => v + data.text);
          else setDiagnostics((v) => v + data.text);
        }
        if (data.type === 'binary') setWasm(data.bytes);
        if (data.type === 'ready' && data.buildId === id) {
          clearTimer();
          busyRef.current = false;
          preparedId.current = id;
          setCanExecute(true);
          setBuildInfo(data);
          setBuildStep('ready');
          setStage('ready');
          log(
            data.cacheHit
              ? 'WASMを再利用しました。標準入力を確認して実行してください。'
              : 'ビルド完了。標準入力を確認して実行してください。',
          );
        }
        if (data.type === 'done') {
          clearTimer();
          busyRef.current = false;
          setStage('done');
          setResult(data);
          log(
            `実行完了（終了コード ${data.exitCode}、${(data.runElapsed / 1000).toFixed(3)}秒）`,
          );
          setNotice(
            data.exitCode === 0
              ? ''
              : `プログラムが終了コード ${data.exitCode} で終了しました。`,
          );
        }
        if (data.type === 'error') {
          clearTimer();
          busyRef.current = false;
          setStage('error');
          setNotice(data.message);
          log(data.message);
          if (data.stage !== 'running') {
            preparedId.current = null;
            setCanExecute(false);
          }
          if (data.stage === 'loading') {
            current.terminate();
            worker.current = null;
          }
        }
      };
      current.onerror = (event) => {
        event.preventDefault();
        if (worker.current !== current || buildId.current !== id) return;
        clearTimer();
        current.terminate();
        worker.current = null;
        busyRef.current = false;
        preparedId.current = null;
        setCanExecute(false);
        setStage('error');
        setNotice(
          'Workerの起動または処理に失敗しました。メモリ不足や通信状態を確認してビルドし直してください。',
        );
      };
      deadline(
        240000,
        'コンパイラの読込が4分を超えました。通信状態を確認して再実行してください。',
      );
      current.postMessage({ type: 'compile', buildId: id, source: runSource });
    } catch (error) {
      clearTimer();
      worker.current?.terminate();
      worker.current = null;
      busyRef.current = false;
      setStage('error');
      setNotice(
        error instanceof Error
          ? error.message
          : 'ビルドを開始できませんでした。',
      );
    }
  }
  async function clearCompilerCache(): Promise<boolean> {
    if (busyRef.current) return false;
    busyRef.current = true;
    try {
      const keys = await caches.keys();
      const compilerKeys = keys.filter((key) => key.startsWith('yowasp-clang-'));
      const results = await Promise.all(compilerKeys.map((key) => caches.delete(key)));
      if (results.some((deleted) => !deleted)) throw new Error('削除に失敗しました。');
      worker.current?.terminate();
      worker.current = null;
      preparedId.current = null;
      setCanExecute(false);
      setWasm(null);
      setBuildInfo(null);
      setStage('idle');
      return true;
    } catch {
      return false;
    } finally {
      busyRef.current = false;
    }
  }
  function execute() {
    if (busyRef.current || preparedId.current === null || !worker.current)
      return;
    if (stdin.length > 200000) {
      setNotice('標準入力は200,000文字以内にしてください。');
      return;
    }
    busyRef.current = true;
    setStage('running');
    setStdout('');
    setResult(null);
    setNotice('');
    log('用意した標準入力でプログラムを実行しています。');
    deadline(5000, '実行が5秒を超えたため停止しました。');
    try {
      worker.current.postMessage({
        type: 'execute',
        buildId: preparedId.current,
        stdin,
      });
    } catch (error) {
      terminate(
        error instanceof Error ? error.message : '実行を開始できませんでした。',
      );
    }
  }
  function respondToDownload(accepted: boolean) {
    consent.current?.(accepted);
    consent.current = null;
    setDownloadBytes(null);
  }
  function returnToEditor() {
    respondToDownload(false);
    if (busyRef.current) terminate('編集に戻ったため処理を停止しました。');
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    ++buildId.current;
    preparedId.current = null;
    setCanExecute(false);
    setScreen('editor');
    setStage('idle');
    setNotice('');
  }
  return {
    source,
    editorDocument,
    stdin,
    setStdin,
    saveError,
    screen,
    stage,
    buildStep,
    buildInfo,
    events,
    stdout,
    diagnostics,
    notice,
    assetLabel,
    result,
    wasm,
    canExecute,
    editor,
    busy,
    setSource,
    startBuild,
    checkingDownload,
    downloadBytes,
    respondToDownload,
    execute,
    clearCompilerCache,
    returnToEditor,
    terminate,
  };
}
