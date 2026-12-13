'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import CodeEditor, { type EditorHistory } from '@/components/code-editor';
import RunScreen from '@/components/run-screen';
import CursorToolbar from '@/components/cursor-toolbar';
import ViewportHeader from '@/components/viewport-header';
import WorkspaceMenu from '@/components/workspace-menu';
import DownloadConsent from '@/components/download-consent';
import FlickKeyboard from '@/components/flick-keyboard';
import { labels } from '@/lib/execution';
import {
  Play,
  Square,
  ShieldCheck,
  Loader2,
  ArrowLeft,
  Keyboard,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { download } from '@/lib/download';
import { useKeyboardLayout } from '@/hooks/use-keyboard-layout';
import { useKeyConfig } from '@/hooks/use-key-config';
const TOOLBAR_LAYOUT_KEY = 'mobile-cpp:toolbar-reversed';
const INPUT_MODE_KEY = 'mobile-cpp:input-mode';

export default function Home() {
  const [editorHistory, setEditorHistory] = useState<EditorHistory>({
    canUndo: false,
    canRedo: false,
  });
  const keyboardLayout = useKeyboardLayout();
  const keyConfig = useKeyConfig();
  const [toolbarReversed, setToolbarReversed] = useState(false);
  const [customKeyboard, setCustomKeyboard] = useState(true);
  useEffect(() => {
    try {
      // Read browser-only preferences after hydration to match the server render.
      // oxlint-disable-next-line react/react-compiler
      setToolbarReversed(localStorage.getItem(TOOLBAR_LAYOUT_KEY) === 'true');
      setCustomKeyboard(localStorage.getItem(INPUT_MODE_KEY) !== 'system');
    } catch {
      // Keep the default layout when browser storage is unavailable.
    }
  }, []);
  function toggleKeyboard() {
    const next = !customKeyboard;
    setCustomKeyboard(next);
    try {
      localStorage.setItem(INPUT_MODE_KEY, next ? 'flick' : 'system');
    } catch {
      /* session-only */
    }
  }
  function changeToolbarLayout(reversed: boolean) {
    setToolbarReversed(reversed);
    try {
      localStorage.setItem(TOOLBAR_LAYOUT_KEY, String(reversed));
    } catch {
      // The setting still works for this session without browser storage.
    }
  }
  function resetOptions() {
    changeToolbarLayout(false);
    keyboardLayout.reset();
  }
  const {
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
  } = useWorkspace();
  return (
    <main className="studio" data-screen={screen}>
      <DownloadConsent bytes={downloadBytes} onRespond={respondToDownload} />
      <ViewportHeader>
        {screen === 'run' ? (
          <Button
            variant="ghost"
            className="back-button"
            onClick={returnToEditor}
          >
            <ArrowLeft size={18} />
            <span>編集へ</span>
          </Button>
        ) : (
          <WorkspaceMenu
            keyConfig={keyConfig.config}
            onKeyConfigChange={keyConfig.change}
            onResetKeyConfig={keyConfig.reset}
            keyConfigSaveError={keyConfig.saveError}
            onResetOptions={resetOptions}
            busy={busy || checkingDownload}
            onClearCompilerCache={clearCompilerCache}
            keyboardHeight={keyboardLayout.height}
            defaultKeyboardHeight={keyboardLayout.defaultHeight}
            onKeyboardHeightChange={keyboardLayout.changeHeight}
            keyboardBottomGap={keyboardLayout.bottomGap}
            defaultKeyboardBottomGap={keyboardLayout.defaultBottomGap}
            onKeyboardBottomGapChange={keyboardLayout.changeBottomGap}
            toolbarReversed={toolbarReversed}
            onToolbarReversedChange={changeToolbarLayout}
            onSave={() =>
              download(
                editor.current?.getSource() ?? source,
                'main.cpp',
                'text/plain;charset=utf-8',
              )
            }
          />
        )}
        {screen === 'editor' && (
          <Button
            variant="ghost"
            className="keyboard-mode-toggle"
            aria-pressed={customKeyboard}
            aria-label={
              customKeyboard ? 'OSキーボードを使う' : 'フリックキーボードを使う'
            }
            onClick={toggleKeyboard}
          >
            <Keyboard size={17} />
            キーボード切り替え
          </Button>
        )}
        {screen === 'run' && (
          <span className="privacy">
            <ShieldCheck size={14} />
            ブラウザ内で実行
          </span>
        )}
        <div className="heading-actions">
          {busy ? (
            <Button
              className="run-button stop-button"
              onClick={() =>
                terminate('実行を停止しました。ビルドし直すと再開できます。')
              }
            >
              <Square size={15} />
              停止する
            </Button>
          ) : (
            <Button
              className="run-button"
              disabled={checkingDownload}
              onClick={screen === 'run' && canExecute ? execute : startBuild}
            >
              <Play size={16} fill="currentColor" />
              {screen === 'editor'
                ? 'コンパイルして実行'
                : canExecute
                  ? 'この入力で実行'
                  : 'ビルドし直す'}
            </Button>
          )}
        </div>
      </ViewportHeader>
      <section
        className="editor-screen"
        hidden={screen !== 'editor'}
        aria-label="C++コードの編集"
      >
        {notice && screen === 'editor' && (
          <output className="notice">{notice}</output>
        )}
        {saveError && <output className="notice">{saveError}</output>}
        <section className="workbench editing-workbench">
          <article className="editor-panel">
            <CodeEditor
              customKeyboard={customKeyboard}
              ref={editor}
              document={editorDocument}
              onChange={setSource}
              onHistoryChange={setEditorHistory}
            />
          </article>
        </section>
      </section>
      {screen === 'run' && (
        <RunScreen
          stage={stage}
          assetLabel={assetLabel}
          buildStep={buildStep}
          buildInfo={buildInfo}
          events={events}
          stdin={stdin}
          onStdin={setStdin}
          onExecute={execute}
          onClearCompilerCache={clearCompilerCache}
          busy={busy || checkingDownload}
          canExecute={canExecute}
          stdout={stdout}
          diagnostics={diagnostics}
          notice={notice}
          result={result}
          hasWasm={!!wasm}
          onDownload={() =>
            wasm && download(wasm, 'main.wasm', 'application/wasm')
          }
        />
      )}
      {screen === 'run' && (
        <footer className="statusbar">
          <output className="live-status">
            {busy ? (
              <Loader2 size={12} className="spin" />
            ) : (
              <span
                className={`status-dot ${stage === 'error' ? 'error-dot' : ''}`}
              />
            )}{' '}
            {labels[stage]}
            {stage === 'loading' && (
              <span className="asset-status"> · {assetLabel}</span>
            )}
          </output>
          <span>Clang 22 · C++23 · ACL · bits/stdc++.h</span>
        </footer>
      )}
      {screen === 'editor' && (
        <CursorToolbar
          editor={editor}
          reversed={toolbarReversed}
          canUndo={editorHistory.canUndo}
          canRedo={editorHistory.canRedo}
        >
          {customKeyboard && (
            <FlickKeyboard editor={editor} keyConfig={keyConfig.config} />
          )}
        </CursorToolbar>
      )}
    </main>
  );
}
