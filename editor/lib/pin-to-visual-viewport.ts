// iOS fixed positioning uses the layout viewport. The keyboard may pan the
// visual viewport independently; offsetTop must be included for screen anchoring.
export function pinToVisualViewport(host: Window = window) {
  const viewport = host.visualViewport;
  let settleFrame: number | null = null;
  let settleUntil = 0;
  const update = () => {
    const height = Math.max(0, viewport?.height ?? host.innerHeight);
    const top = Math.max(0, viewport?.offsetTop ?? 0);
    host.document.documentElement.style.setProperty(
      '--visual-viewport-top',
      `${top}px`,
    );
    // 100dvh can keep the layout viewport height during the iOS keyboard
    // transition. Resize the editor itself to the visible viewport instead.
    host.document.documentElement.style.setProperty(
      '--visual-viewport-height',
      `${height}px`,
    );
  };
  // Sample briefly after focus changes to catch the first iOS keyboard frame.
  const settle = () => {
    update();
    if (performance.now() >= settleUntil) {
      settleFrame = null;
      return;
    }
    settleFrame = host.requestAnimationFrame(settle);
  };
  const startSettling = () => {
    if (host.document.hidden) return;
    update();
    // iOS can report the keyboard's final offset after its resize event.
    // Sample through that animation, but do not follow ordinary editor scrolls.
    settleUntil = performance.now() + 1000;
    if (settleFrame === null) settle();
  };
  const stopSettling = () => {
    if (settleFrame !== null) host.cancelAnimationFrame(settleFrame);
    settleFrame = null;
  };
  const visibilityChange = () => {
    if (host.document.hidden) stopSettling();
    else startSettling();
  };
  const options = { passive: true };
  // Update synchronously on native viewport pan; a debounce adds visible lag.
  viewport?.addEventListener('scroll', update, options);
  viewport?.addEventListener('resize', startSettling, options);
  host.addEventListener('resize', update, options);
  host.document?.addEventListener('focusin', startSettling, options);
  host.document?.addEventListener('focusout', startSettling, options);
  host.document.addEventListener('visibilitychange', visibilityChange);
  host.addEventListener('pageshow', startSettling, options);
  host.addEventListener('focus', startSettling, options);
  host.addEventListener('pagehide', stopSettling, options);
  update();
  return () => {
    viewport?.removeEventListener('scroll', update);
    viewport?.removeEventListener('resize', startSettling);
    host.removeEventListener('resize', update);
    host.document?.removeEventListener('focusin', startSettling);
    host.document?.removeEventListener('focusout', startSettling);
    host.document.removeEventListener('visibilitychange', visibilityChange);
    host.removeEventListener('pageshow', startSettling);
    host.removeEventListener('focus', startSettling);
    host.removeEventListener('pagehide', stopSettling);
    stopSettling();
    host.document.documentElement.style.removeProperty('--visual-viewport-top');
    host.document.documentElement.style.removeProperty(
      '--visual-viewport-height',
    );
  };
}
