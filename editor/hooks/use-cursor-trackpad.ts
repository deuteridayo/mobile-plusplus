'use client';
import { useEffect, useRef, useState, type RefObject, type PointerEvent, type KeyboardEvent } from 'react';
import type { EditorHandle } from '@/components/code-editor';
import { startTrackpadGesture, moveTrackpadGesture, type TrackpadGesture } from '@/lib/trackpad-gesture';

// Gesture lifetime and animation belong to the pads, independently of the keyboard.
export function useCursorTrackpad(editor: RefObject<EditorHandle | null>) {
  const [active, setActive] = useState<'move' | 'select' | null>(null);
  const frame = useRef<number | null>(null);
  const pending = useRef({ x: 0, y: 0 });
  const lastFrame = useRef<number | null>(null);
  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) stopGesture();
    };
    window.addEventListener('blur', stopGesture);
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      window.removeEventListener('blur', stopGesture);
      document.removeEventListener('visibilitychange', stopWhenHidden);
      gesture.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      editor.current?.setVirtualCursorPreview(false);
    };
  }, [editor]);
  function stopGesture() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    lastFrame.current = null;
    pending.current = { x: 0, y: 0 };
    gesture.current = null;
    setActive(null);
    editor.current?.setVirtualCursorPreview(false);
  }
  function flushMotion(timestamp?: number) {
    frame.current = null;
    const g = gesture.current;
    const delta = pending.current;
    pending.current = { x: 0, y: 0 };
    if (!g) return;
    const elapsed = timestamp !== undefined && lastFrame.current !== null
      ? Math.max(0, Math.min(50, timestamp - lastFrame.current)) : 0;
    editor.current?.navigateContinuously(delta.x, delta.y, g.extend, elapsed);
    if (timestamp !== undefined && gesture.current === g) {
      lastFrame.current = timestamp;
      frame.current = requestAnimationFrame(flushMotion);
    }
  }
  const gesture = useRef<{
    id: number;
    path: TrackpadGesture;
    extend: boolean;
  } | null>(null);
  function start(event: PointerEvent<HTMLButtonElement>, extend: boolean) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    event.preventDefault();
    if (!editor.current?.prepareNavigation(extend)) return;
    pending.current = { x: 0, y: 0 };
    gesture.current = {
      id: event.pointerId,
      path: startTrackpadGesture(event.screenX, event.screenY, event.timeStamp),
      extend,
    };
    editor.current.setVirtualCursorPreview(true);
    lastFrame.current = null;
    frame.current = requestAnimationFrame(flushMotion);
    event.currentTarget.setPointerCapture(event.pointerId);
    setActive(extend ? 'select' : 'move');
  }
  function drag(event: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    event.preventDefault();
    const delta = moveTrackpadGesture(g.path, event.screenX, event.screenY, event.timeStamp);
    pending.current.x += delta.x;
    pending.current.y += delta.y;
    if (frame.current === null)
      frame.current = requestAnimationFrame(flushMotion);
  }
  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    if (!cancelled) drag(event);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (!cancelled) flushMotion();
    stopGesture();
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, extend: boolean) {
    const direction = (
      {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
      } as const
    )[event.key as 'ArrowLeft'];
    if (!direction) return;
    event.preventDefault();
    if (editor.current?.prepareNavigation(extend)) {
      editor.current.setVirtualCursorPreview(true);
      editor.current.navigate(direction, extend);
    }
  }
  return { active, start, drag, finish, keyboard };
}
