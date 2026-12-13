'use client';
import { useEffect, useState } from 'react';
import type { EditorDocument } from '@/components/code-editor';
import { initialSource } from '@/lib/initial-source';
const STORAGE = 'mobile-cpp-draft-v1';
// Read the previous key once so existing saved programs survive the rename.
const LEGACY_STORAGE = 'pocket-cpp-draft-v1';

// Preserve saved programs, limits and save delay across refactors.
export function useDraft() {
  const [source, setSource] = useState(initialSource);
  const [editorDocument, setEditorDocument] = useState<EditorDocument>(() => ({
    source: initialSource,
  }));
  const [stdin, setStdin] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE) ?? localStorage.getItem(LEGACY_STORAGE);
      if (raw) {
        const saved = JSON.parse(raw);
        if (typeof saved.source === 'string' && saved.source.length <= 200000) {
          setSource(saved.source);
          setEditorDocument({ source: saved.source });
        }
        if (typeof saved.stdin === 'string' && saved.stdin.length <= 200000)
          setStdin(saved.stdin);
      }
    } catch {
      setSaveError('自動保存を利用できません');
    }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE, JSON.stringify({ source, stdin }));
        localStorage.removeItem(LEGACY_STORAGE);
        setSaveError('');
      } catch {
        setSaveError('保存できません — .cppをダウンロードしてください');
      }
    }, 350);
    return () => clearTimeout(id);
  }, [source, stdin, hydrated]);
  return { source, setSource, editorDocument, stdin, setStdin, saveError };
}
