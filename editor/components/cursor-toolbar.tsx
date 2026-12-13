'use client';
import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCheck,
  Paperclip,
  Scissors,
  Clipboard,
  Undo2,
  Redo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pinToVisualViewport } from '@/lib/pin-to-visual-viewport';
import { retainTrackpadFocus } from '@/lib/retain-trackpad-focus';
import { useCursorTrackpad } from '@/hooks/use-cursor-trackpad';
import CursorTrackpad from '@/components/cursor-trackpad';
import type { EditorHandle } from '@/components/code-editor';

type Props = {
  editor: RefObject<EditorHandle | null>;
  reversed: boolean;
  canUndo: boolean;
  canRedo: boolean;
  children?: ReactNode;
};
export default function CursorToolbar({
  editor,
  reversed,
  canUndo,
  canRedo,
  children,
}: Props) {
  const dock = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => pinToVisualViewport(), []);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (dock.current) return retainTrackpadFocus(dock.current);
  }, [mounted]);
  const trackpad = useCursorTrackpad(editor);
  function retainFocus(event: PointerEvent<HTMLElement>) {
    if (
      event.isPrimary &&
      event.button === 0 &&
      event.target instanceof Element &&
      event.target.closest('button')
    )
      event.preventDefault();
  }
  if (!mounted) return null;
  const selectAllControl = (
    <Button
      key="select-all"
      variant="ghost"
      className="cursor-icon-action"
      aria-label="全選択"
      title="全選択"
      onClick={() => editor.current?.selectAll()}
    >
      <CheckCheck size={18} />
    </Button>
  );
  const editingControls = [
    <Button
      key="copy"
      variant="ghost"
      className="cursor-icon-action"
      aria-label="コピー"
      title="コピー"
      onClick={() => {
        void editor.current?.copy();
      }}
    >
      <Paperclip size={18} />
    </Button>,
    <Button
      key="cut"
      variant="ghost"
      className="cursor-icon-action"
      aria-label="カット"
      title="カット"
      onClick={() => {
        void editor.current?.cut();
      }}
    >
      <Scissors size={18} />
    </Button>,
    <Button
      key="paste"
      variant="ghost"
      className="cursor-icon-action"
      aria-label="ペースト"
      title="ペースト"
      onClick={() => {
        void editor.current?.paste();
      }}
    >
      <Clipboard size={18} />
    </Button>,
    ...[true, false].map((extend) => (
      <CursorTrackpad key={String(extend)} extend={extend} controls={trackpad} editor={editor} />
    )),
  ];
  const historyControls = [
    <Button
      key="undo"
      variant="ghost"
      className="cursor-icon-action cursor-history-action"
      disabled={!canUndo}
      aria-label="元に戻す"
      title="戻る"
      onClick={() => editor.current?.undo(false)}
    >
      <Undo2 size={18} />
    </Button>,
    <Button
      key="redo"
      variant="ghost"
      className="cursor-icon-action cursor-history-action"
      disabled={!canRedo}
      aria-label="やり直す"
      title="すすむ"
      onClick={() => editor.current?.redo(false)}
    >
      <Redo2 size={18} />
    </Button>,
  ];
  return createPortal(
    <aside
      ref={dock}
      className="cursor-dock"
      data-custom-keyboard={!!children}
      aria-label="コードのカーソル・選択ツール"
      onPointerDown={retainFocus}
    >
      <div className="cursor-controls" data-reversed={reversed}>
        {reversed
          ? [selectAllControl, ...historyControls, ...[...editingControls].reverse()]
          : [...editingControls, ...historyControls, selectAllControl]}
      </div>
      {children}
    </aside>,
    document.body,
  );
}

