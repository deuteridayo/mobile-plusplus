'use client';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'mobile-cpp:keyboard-layout-px';
const DEFAULT_KEY_HEIGHT = 50;
const DEFAULT_HEIGHT = DEFAULT_KEY_HEIGHT * 4 + 24;
const DEFAULT_BOTTOM_GAP = 15;
type Layout = { height: number | null; bottomGap: number | null };
const defaults: Layout = { height: null, bottomGap: null };

export function normalizeKeyboardHeight(value: number) {
  return Number.isFinite(value)
    ? Math.max(180, Math.min(340, Math.round(value / 4) * 4))
    : DEFAULT_HEIGHT;
}
export function normalizeKeyboardBottomGap(value: number) {
  return Number.isFinite(value)
    ? Math.max(0, Math.min(120, Math.round(value)))
    : DEFAULT_BOTTOM_GAP;
}
export function readKeyboardLayout(stored: string | null): Layout {
  if (!stored) return defaults;
  try {
    const value = JSON.parse(stored);
    return {
      height:
        typeof value?.height === 'number' && Number.isFinite(value.height)
          ? normalizeKeyboardHeight(value.height)
          : null,
      bottomGap:
        typeof value?.bottomGap === 'number' && Number.isFinite(value.bottomGap)
          ? normalizeKeyboardBottomGap(value.bottomGap)
          : null,
    };
  } catch {
    return defaults;
  }
}

export function useKeyboardLayout() {
  const [settings, setSettings] = useState<Layout>(defaults);
  useEffect(() => {
    try {
      // Read browser preferences after hydration to match the server render.
      // oxlint-disable-next-line react/react-compiler
      setSettings(readKeyboardLayout(localStorage.getItem(STORAGE_KEY)));
    } catch {
      // Use the default layout when storage is unavailable.
    }
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    const keyHeight =
      settings.height === null
        ? DEFAULT_KEY_HEIGHT
        : (settings.height - 24) / 4;
    root.style.setProperty('--flick-keyboard-key-height', `${keyHeight}px`);
    root.style.setProperty(
      '--flick-keyboard-bottom-gap',
      `${settings.bottomGap ?? DEFAULT_BOTTOM_GAP}px`,
    );
    return () => {
      root.style.removeProperty('--flick-keyboard-key-height');
      root.style.removeProperty('--flick-keyboard-bottom-gap');
    };
  }, [settings]);
  function update(next: Layout) {
    setSettings(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Settings still apply for this session.
    }
  }
  function reset() {
    setSettings(defaults);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Defaults still apply for this session.
    }
  }
  return {
    reset,
    height: settings.height ?? DEFAULT_HEIGHT,
    bottomGap: settings.bottomGap ?? DEFAULT_BOTTOM_GAP,
    defaultHeight: DEFAULT_HEIGHT,
    defaultBottomGap: DEFAULT_BOTTOM_GAP,
    changeHeight: (value: number) =>
      update({ ...settings, height: normalizeKeyboardHeight(value) }),
    changeBottomGap: (value: number) =>
      update({ ...settings, bottomGap: normalizeKeyboardBottomGap(value) }),
  };
}
