'use client';
import { useEffect, useState, type ReactNode, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';

export default function ViewportHeader({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  function retainEditorFocus(event: PointerEvent<HTMLElement>) {
    const active = document.activeElement;
    if (
      event.target instanceof Element &&
      event.target.closest('button') &&
      active instanceof HTMLElement &&
      (active.isContentEditable || active.matches('input, textarea'))
    ) {
      // Avoid moving the viewport between pointerdown and click on Run / Stop.
      // Keyboard navigation and deliberate focus changes elsewhere stay intact.
      event.preventDefault();
    }
  }
  // Keep this outside the editor's scroll container. iOS Safari can otherwise
  // move a fixed descendant while it scrolls a focused contenteditable element.
  if (!mounted) return null;
  return createPortal(
    <header className="topbar" onPointerDown={retainEditorFocus}>
      {children}
    </header>,
    document.body,
  );
}
