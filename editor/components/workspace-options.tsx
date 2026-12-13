'use client';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import ClearCompilerCacheButton from '@/components/clear-compiler-cache-button';

type Props = {
  onOpenKeyConfig: () => void;
  onResetOptions: () => void;
  busy: boolean;
  onClearCompilerCache: () => Promise<boolean>;
  toolbarReversed: boolean;
  onToolbarReversedChange: (reversed: boolean) => void;
  keyboardHeight: number;
  defaultKeyboardHeight: number;
  onKeyboardHeightChange: (height: number) => void;
  keyboardBottomGap: number;
  defaultKeyboardBottomGap: number;
  onKeyboardBottomGapChange: (gap: number) => void;
};

export default function WorkspaceOptions({
  onOpenKeyConfig,
  onResetOptions,
  busy,
  onClearCompilerCache,
  toolbarReversed,
  onToolbarReversedChange,
  keyboardHeight,
  defaultKeyboardHeight,
  onKeyboardHeightChange,
  keyboardBottomGap,
  defaultKeyboardBottomGap,
  onKeyboardBottomGapChange,
}: Props) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="workspace-options">
      <label className="workspace-menu-toggle">
        <span>
          ボタンを左右反転
          <small>下部ツールバーの配置を反転します</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={toolbarReversed}
          checked={toolbarReversed}
          onChange={(event) => onToolbarReversedChange(event.target.checked)}
        />
      </label>
      <div className="workspace-option-height">
        <label htmlFor="keyboard-height">
          キーボードの高さ
          <output htmlFor="keyboard-height">
            {keyboardHeight}px{' '}
            <small>（規定値 {defaultKeyboardHeight}px）</small>
          </output>
        </label>
        <input
          id="keyboard-height"
          type="range"
          min={180}
          max={340}
          step={4}
          value={keyboardHeight}
          aria-valuetext={`${keyboardHeight}px`}
          onChange={(event) =>
            onKeyboardHeightChange(Number(event.target.value))
          }
        />
        <small>下部の余白を除いたキー部分の高さです</small>
      </div>
      <div className="workspace-option-height">
        <label htmlFor="keyboard-bottom-gap">
          下部の余白
          <output htmlFor="keyboard-bottom-gap">
            {keyboardBottomGap}px{' '}
            <small>（規定値 {defaultKeyboardBottomGap}px）</small>
          </output>
        </label>
        <input
          id="keyboard-bottom-gap"
          type="range"
          min={0}
          max={120}
          step={1}
          value={keyboardBottomGap}
          aria-valuetext={`${keyboardBottomGap}px`}
          onChange={(event) =>
            onKeyboardBottomGapChange(Number(event.target.value))
          }
        />
        <small>キーボードの下に空ける余白です</small>
      </div>
      <Button
        variant="secondary"
        className="workspace-option-reset"
        onClick={() => setConfirmReset(true)}
      >
        規定値に戻す
      </Button>
      <Dialog.Root open={confirmReset} onOpenChange={setConfirmReset}>
        <Dialog.Portal>
          <Dialog.Backdrop className="workspace-menu-backdrop" />
          <Dialog.Popup className="download-consent-panel">
            <Dialog.Title>規定値に戻しますか？</Dialog.Title>
            <Dialog.Description>
              ボタンの左右反転、キーボードの高さ、下部の余白を規定値に戻します。
            </Dialog.Description>
            <div className="download-consent-actions workspace-options-confirm">
              <Button
                variant="secondary"
                className="run-button"
                onClick={() => setConfirmReset(false)}
              >
                いいえ
              </Button>
              <Button
                className="run-button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetOptions();
                }}
              >
                はい
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <Button
        variant="secondary"
        className="workspace-option-key-config"
        onClick={onOpenKeyConfig}
      >
        キーコンフィグ
        <small>ベータ版</small>
      </Button>
      <ClearCompilerCacheButton
        busy={busy}
        onClear={onClearCompilerCache}
        className="workspace-option-clear-cache"
      />
    </div>
  );
}
