'use client';
import { useEffect, useState } from 'react';
import { normalizeKeyConfig, type FlickKeyConfig } from 'mobile-flick-keyboard';

const STORAGE_KEY = 'mobile-cpp:key-config-v1';

export function readKeyConfig(stored: string | null): FlickKeyConfig {
  try {
    return normalizeKeyConfig(stored ? JSON.parse(stored) : null);
  } catch {
    return {};
  }
}

export function useKeyConfig() {
  const [config, setConfig] = useState<FlickKeyConfig>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  useEffect(() => {
    try {
      // Restore after hydration, without overwriting saved settings on mount.
      // oxlint-disable-next-line react/react-compiler
      setConfig(readKeyConfig(localStorage.getItem(STORAGE_KEY)));
    } catch {
      // The default keyboard remains usable when storage is blocked.
    }
  }, []);

  function change(value: FlickKeyConfig) {
    const next = normalizeKeyConfig(value);
    setConfig(next);
    try {
      if (Object.keys(next).length)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
      setSaveError(null);
    } catch {
      setSaveError(
        '端末に保存できませんでした。この画面を開いている間だけ反映されます。',
      );
    }
  }

  return { config, change, reset: () => change({}), saveError };
}
