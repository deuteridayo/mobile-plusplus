import { TRACKPAD_SETTINGS } from './trackpad-settings.mjs';

export type TrackpadGesture = {
  x: number;
  y: number;
  timestamp: number | null;
  multiplier: number;
};
export function startTrackpadGesture(x: number, y: number, timestamp: number): TrackpadGesture {
  return {
    x,
    y,
    timestamp: Number.isFinite(timestamp) ? timestamp : null,
    multiplier: TRACKPAD_SETTINGS.minimumSpeedMultiplier,
  };
}
// Scale each input sample before animation-frame batching. Equal finger speeds
// then have equal sensitivity at different pointer-event and refresh rates.
export function moveTrackpadGesture(g: TrackpadGesture, x: number, y: number, timestamp: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const dx = x - g.x, dy = y - g.y;
  // Some devices round screen coordinates. Repeated identical positions must
  // not shorten the measured time for the next slow, one-pixel movement.
  if (dx === 0 && dy === 0) return { x: 0, y: 0 };
  const elapsed = g.timestamp === null ? 0 : timestamp - g.timestamp;
  if (Number.isFinite(timestamp) && elapsed > 0) {
    const speed = Math.hypot(dx, dy) * 1000 / elapsed;
    // Ramp between the slow and fast speeds so the gain changes gradually
    // instead of jumping while the finger changes pace.
    const fraction = Math.max(0, Math.min(1,
      (speed - TRACKPAD_SETTINGS.slowPixelsPerSecond) /
        (TRACKPAD_SETTINGS.fastPixelsPerSecond - TRACKPAD_SETTINGS.slowPixelsPerSecond)));
    g.multiplier = TRACKPAD_SETTINGS.minimumSpeedMultiplier +
      (TRACKPAD_SETTINGS.maximumSpeedMultiplier - TRACKPAD_SETTINGS.minimumSpeedMultiplier) * fraction;
  }
  g.x = x;
  g.y = y;
  if (Number.isFinite(timestamp) && (g.timestamp === null || timestamp > g.timestamp))
    g.timestamp = timestamp;
  return { x: dx * g.multiplier, y: dy * g.multiplier };
}
