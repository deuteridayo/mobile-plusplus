// Safari can pan the visual viewport even when the document has overflow:hidden.
// Cancel only drags the editor cannot consume; keep native scrolling and taps.
export function containEditorSwipe(scroller: HTMLElement) {
  let previous: { x: number; y: number } | null = null;
  const start = (event: TouchEvent) => {
    const touch = event.touches[0];
    previous =
      event.touches.length === 1
        ? { x: touch.clientX, y: touch.clientY }
        : null;
  };
  const move = (event: TouchEvent) => {
    if (event.touches.length !== 1) {
      previous = null;
      return;
    }
    const touch = event.touches[0];
    if (!previous) return;
    const dx = previous.x - touch.clientX,
      dy = previous.y - touch.clientY;
    previous = { x: touch.clientX, y: touch.clientY };
    if (!dx && !dy) return;
    const vertical = Math.abs(dy) >= Math.abs(dx);
    const position = vertical ? scroller.scrollTop : scroller.scrollLeft;
    const extent = vertical
      ? scroller.scrollHeight - scroller.clientHeight
      : scroller.scrollWidth - scroller.clientWidth;
    const delta = vertical ? dy : dx;
    const canScroll =
      extent > 1 && (delta > 0 ? position < extent - 1 : position > 1);
    if (!canScroll && event.cancelable) event.preventDefault();
  };
  const end = () => {
    previous = null;
  };
  scroller.addEventListener('touchstart', start, { passive: true });
  scroller.addEventListener('touchmove', move, { passive: false });
  scroller.addEventListener('touchend', end, { passive: true });
  scroller.addEventListener('touchcancel', end, { passive: true });
  return () => {
    scroller.removeEventListener('touchstart', start);
    scroller.removeEventListener('touchmove', move);
    scroller.removeEventListener('touchend', end);
    scroller.removeEventListener('touchcancel', end);
  };
}
