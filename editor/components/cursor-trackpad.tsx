'use client';
import type { RefObject } from 'react';
import { MousePointer2, TextSelect } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { EditorHandle } from '@/components/code-editor';
import type { useCursorTrackpad } from '@/hooks/use-cursor-trackpad';

type Props = {
  extend: boolean;
  controls: ReturnType<typeof useCursorTrackpad>;
  editor: RefObject<EditorHandle | null>;
};
export default function CursorTrackpad({ extend, controls, editor }: Props) {
  const label = extend ? '範囲選択' : 'カーソル移動';
  const Icon = extend ? TextSelect : MousePointer2;
  return (
    <Button
      variant="ghost"
      className={`cursor-trackpad ${extend ? 'selection-trackpad' : ''}`}
      data-active={controls.active === (extend ? 'select' : 'move')}
      aria-label={`${label}パッド：スワイプまたは矢印キーで操作`}
      onPointerDown={(event) => controls.start(event, extend)}
      onPointerMove={controls.drag}
      onPointerUp={(event) => controls.finish(event)}
      onPointerCancel={(event) => controls.finish(event, true)}
      onLostPointerCapture={(event) => controls.finish(event, true)}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => controls.keyboard(event, extend)}
      onKeyUp={() => editor.current?.setVirtualCursorPreview(false)}
      onClick={(event) => {
        if (event.detail === 0) editor.current?.prepareNavigation(extend);
      }}
    >
      <Icon size={18} />
      <span>{label}</span>
    </Button>
  );
}
