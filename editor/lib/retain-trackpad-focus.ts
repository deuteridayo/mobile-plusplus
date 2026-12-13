// iOS can blur contenteditable on touch even when pointerdown was canceled.
// React touch listeners are passive, so use native non-passive listeners here.
// Only the pads consume touches; icon buttons keep their normal click behavior.
export function retainTrackpadFocus(dock: HTMLElement) {
  let touchId: number | null = null;
  const prevent = (event: TouchEvent) => {
    if (event.cancelable) event.preventDefault();
  };
  const containsTouch = (touches: TouchList) =>
    Array.from(touches).some((touch) => touch.identifier === touchId);
  const start = (event: TouchEvent) => {
    if (touchId !== null || event.touches.length !== 1) return;
    const pad = event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>('.cursor-trackpad')
      : null;
    if (!pad || !dock.contains(pad) || pad.disabled) return;
    touchId = event.touches[0].identifier;
    prevent(event);
  };
  const move = (event: TouchEvent) => {
    if (touchId !== null && containsTouch(event.touches)) prevent(event);
  };
  const end = (event: TouchEvent) => {
    if (touchId === null || !containsTouch(event.changedTouches)) return;
    prevent(event);
    touchId = null;
  };
  const cancel = (event: TouchEvent) => {
    if (containsTouch(event.changedTouches)) touchId = null;
  };
  const options = { passive: false, capture: true };
  dock.addEventListener('touchstart', start, options);
  dock.addEventListener('touchmove', move, options);
  dock.addEventListener('touchend', end, options);
  dock.addEventListener('touchcancel', cancel, options);
  return () => {
    dock.removeEventListener('touchstart', start, options);
    dock.removeEventListener('touchmove', move, options);
    dock.removeEventListener('touchend', end, options);
    dock.removeEventListener('touchcancel', cancel, options);
  };
}
