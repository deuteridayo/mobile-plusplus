'use client';
import { useEffect } from 'react';

// Best effort within the page; browser menus and OS magnification remain outside
// page control. Do not cancel one-finger scrolling, selection, or normal typing.
export default function ZoomGuard() {
  useEffect(() => {
    const prevent = (event: Event) => {
      if (event.cancelable) event.preventDefault();
    };
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) prevent(event);
    };
    const touch = (event: TouchEvent) => {
      if (event.touches.length > 1) prevent(event);
    };
    const key = (event: KeyboardEvent) => {
      if (
        !event.isComposing &&
        !event.altKey &&
        (event.ctrlKey || event.metaKey) &&
        ['+', '=', '-', '_', '0'].includes(event.key)
      )
        prevent(event);
    };
    const options = { passive: false, capture: true };
    document.addEventListener('wheel', wheel, options);
    document.addEventListener('touchmove', touch, options);
    document.addEventListener('keydown', key, options);
    document.addEventListener('gesturestart', prevent, options);
    document.addEventListener('gesturechange', prevent, options);
    return () => {
      document.removeEventListener('wheel', wheel, true);
      document.removeEventListener('touchmove', touch, true);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('gesturestart', prevent, true);
      document.removeEventListener('gesturechange', prevent, true);
    };
  }, []);
  return null;
}
