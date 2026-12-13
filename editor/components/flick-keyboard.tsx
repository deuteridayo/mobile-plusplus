'use client';
import { memo } from 'react';
import { FlickKeyboard, type FlickKeyConfig } from 'mobile-flick-keyboard';
import type { EditorHandle } from '@/components/code-editor';

function updateKeyboardHeight(height: number) {
  if (height) {
    document.documentElement.style.setProperty('--flick-keyboard-height', `${height}px`);
  } else {
    document.documentElement.style.removeProperty('--flick-keyboard-height');
  }
}

export default memo(function EditorFlickKeyboard({
  editor,
  keyConfig,
}: {
  editor: { current: EditorHandle | null };
  keyConfig: FlickKeyConfig;
}) {
  return (
    <FlickKeyboard
      keyConfig={keyConfig}
      onInput={(text) => editor.current?.insert(text)}
      onToggleLastLetterCase={() => editor.current?.togglePreviousLetterCase()}
      onToggleComment={() => editor.current?.toggleLineComment()}
      onBackspace={() => editor.current?.backspace()}
      onNewline={() => editor.current?.newline()}
      onHeightChange={updateKeyboardHeight}
    />
  );
});
