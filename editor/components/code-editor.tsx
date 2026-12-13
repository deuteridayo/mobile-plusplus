'use client';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLineGutter,
  highlightSpecialChars,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
  redo,
  undoDepth,
  redoDepth,
  deleteCharBackward,
  insertNewlineAndIndent,
  toggleLineComment,
} from '@codemirror/commands';
import {
  cursorLineStart,
  cursorLineEnd,
  selectLineStart,
  selectLineEnd,
  selectAll,
} from '@codemirror/commands';
import {
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
} from '@codemirror/language';
import { searchKeymap } from '@codemirror/search';
import { cpp } from '@codemirror/lang-cpp';
import {
  prepareNavigation,
  keepEditorFocused,
  moveHorizontallyWithinLine,
  moveVerticallyWithVirtualColumn,
  virtualColumnAt,
  resetVirtualColumn,
} from '@/lib/editor-navigation';
import {
  startContinuousNavigation,
  moveContinuousNavigation,
  continuousCursorCoords,
  type ContinuousNavigation,
} from '@/lib/continuous-navigation';
import { editorTheme, editorHighlightStyle } from '@/lib/editor-theme';
import { passiveSelection } from '@/lib/passive-selection';
import { scrollEditorOnly } from '@/lib/editor-scroll';
import { containEditorSwipe } from '@/lib/contain-editor-swipe';
import { restoreEditorOnResume } from '@/lib/restore-editor-on-resume';
import { editorInputMode } from '@/lib/editor-input-mode';

export type CursorDirection =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'start'
  | 'end';
const navigation = {
  start: [cursorLineStart, selectLineStart],
  end: [cursorLineEnd, selectLineEnd],
} as const;
export type EditorHandle = {
  getSource: () => string;
  insert: (text: string) => void;
  togglePreviousLetterCase: () => void;
  toggleLineComment: () => void;
  backspace: () => void;
  newline: () => void;
  undo: (focus?: boolean) => void;
  redo: (focus?: boolean) => void;
  navigate: (direction: CursorDirection, extend: boolean) => void;
  navigateContinuously: (dx: number, dy: number, extend: boolean, elapsedMs?: number) => void;
  prepareNavigation: (extend: boolean) => boolean;
  selectAll: () => boolean;
  copy: () => Promise<boolean>;
  cut: () => Promise<boolean>;
  paste: () => Promise<boolean>;
  setVirtualCursorPreview: (active: boolean) => void;
};
// A new object means an intentional document replacement (restore / sample).
// Typing updates the parent's source but never feeds a replacement back here.
export type EditorDocument = { source: string };
export type EditorHistory = { canUndo: boolean; canRedo: boolean };
type Props = {
  customKeyboard: boolean;
  onHistoryChange: (history: EditorHistory) => void;
  document: EditorDocument;
  onChange: (value: string) => void;
  ref: Ref<EditorHandle>;
};
export default function CodeEditor({
  customKeyboard,
  document,
  onChange,
  onHistoryChange,
  ref,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const inputAttributes = useRef(new Compartment());
  const callbacks = useRef({ onChange, onHistoryChange });
  callbacks.current = { onChange, onHistoryChange };
  const currentSource = useRef(document.source);
  const lastDocument = useRef(document);
  const pendingDocument = useRef<EditorDocument | null>(null);
  const compositionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const virtualCursor = useRef<HTMLSpanElement>(null);
  const previewVirtualCursor = useRef(false);
  const continuousCursor = useRef<ContinuousNavigation | null>(null);

  function positionVirtualCursor() {
    const v = view.current,
      marker = virtualCursor.current;
    if (!v || !marker || !previewVirtualCursor.current) {
      marker?.setAttribute('hidden', '');
      return;
    }
    const point = continuousCursor.current;
    if (point) {
      const coords = continuousCursorCoords(v, point);
      const hostBox = host.current?.getBoundingClientRect();
      if (hostBox) {
        marker.style.transform = `translate3d(${coords.x - hostBox.left - 3}px,${coords.y - hostBox.top - 3}px,0)`;
        marker.removeAttribute('hidden');
      }
      return;
    }
    const range = v.state.selection.main,
      line = v.state.doc.lineAt(range.head);
    const virtualColumn = virtualColumnAt(v),
      actualColumn = range.head - line.from;
    if (virtualColumn <= actualColumn) {
      marker.setAttribute('hidden', '');
      return;
    }
    const end = v.coordsAtPos(line.to),
      hostBox = host.current?.getBoundingClientRect();
    if (!end || !hostBox) {
      marker.setAttribute('hidden', '');
      return;
    }
    const x =
      end.left -
      hostBox.left +
      (virtualColumn - actualColumn) * v.defaultCharacterWidth;
    marker.style.transform = `translate3d(${x - 3}px,${(end.top + end.bottom) / 2 - hostBox.top - 3}px,0)`;
    marker.removeAttribute('hidden');
  }

  function applyPendingDocument() {
    const v = view.current,
      next = pendingDocument.current;
    if (!v || !next || v.compositionStarted) return;
    pendingDocument.current = null;
    if (v.state.doc.toString() !== next.source) {
      v.dispatch({
        changes: { from: 0, to: v.state.doc.length, insert: next.source },
        selection: { anchor: 0 },
      });
    }
  }
  async function copySelection() {
    const v = view.current;
    if (!v || v.compositionStarted || v.state.selection.main.empty)
      return false;
    const range = v.state.selection.main;
    const text = v.state.sliceDoc(range.from, range.to);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // The legacy command keeps copy available on browsers without Clipboard API access.
    }
    return keepEditorFocused(v, () => {
      window.document.execCommand('copy');
    });
  }
  useImperativeHandle(
    ref,
    () => ({
      getSource() {
        return view.current?.state.doc.toString() ?? currentSource.current;
      },
      insert(text) {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        v.dispatch({
          ...v.state.replaceSelection(text),
          scrollIntoView: true,
          userEvent: 'input.type',
        });
        if (!v.hasFocus) v.focus();
      },
      togglePreviousLetterCase() {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        const { head, empty } = v.state.selection.main;
        if (!empty || head === 0) return;
        const previous = v.state.sliceDoc(head - 1, head);
        if (!/^[a-z]$/i.test(previous)) return;
        v.dispatch({
          changes: {
            from: head - 1,
            to: head,
            insert: previous === previous.toLowerCase()
              ? previous.toUpperCase()
              : previous.toLowerCase(),
          },
          selection: { anchor: head },
          userEvent: 'input.type',
        });
        if (!v.hasFocus) v.focus();
      },
      toggleLineComment() {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        toggleLineComment(v);
        if (!v.hasFocus) v.focus();
      },
      backspace() {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        deleteCharBackward(v);
        if (!v.hasFocus) v.focus();
      },
      newline() {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        insertNewlineAndIndent(v);
        if (!v.hasFocus) v.focus();
      },
      undo(focus = true) {
        const v = view.current;
        if (v && !v.compositionStarted) {
          if (focus) {
            undo(v);
            v.focus();
          } else
            keepEditorFocused(v, () => {
              undo(v);
            });
        }
      },
      redo(focus = true) {
        const v = view.current;
        if (v && !v.compositionStarted) {
          if (focus) {
            redo(v);
            v.focus();
          } else
            keepEditorFocused(v, () => {
              redo(v);
            });
        }
      },
      navigate(direction, extend) {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        keepEditorFocused(v, () => {
          if (direction === 'left' || direction === 'right')
            moveHorizontallyWithinLine(v, direction === 'right', extend);
          else if (direction === 'up' || direction === 'down')
            moveVerticallyWithVirtualColumn(v, direction === 'up', extend);
          else navigation[direction][extend ? 1 : 0](v);
        });
        requestAnimationFrame(positionVirtualCursor);
      },
      navigateContinuously(dx, dy, extend, elapsedMs = 0) {
        const v = view.current;
        if (!v || v.compositionStarted) return;
        continuousCursor.current ??= startContinuousNavigation(
          v,
          virtualColumnAt(v),
        );
        const point = continuousCursor.current;
        if (!point) return;
        moveContinuousNavigation(v, point, dx, dy, extend, elapsedMs);
        positionVirtualCursor();
      },
      prepareNavigation(extend) {
        const v = view.current;
        return v ? prepareNavigation(v, extend) : false;
      },
      selectAll() {
        const v = view.current;
        if (!v || v.compositionStarted) return false;
        return keepEditorFocused(v, () => {
          selectAll(v);
        });
      },
      copy() {
        return copySelection();
      },
      async cut() {
        const v = view.current;
        if (
          !v ||
          v.compositionStarted ||
          v.state.selection.main.empty ||
          !(await copySelection())
        )
          return false;
        const range = v.state.selection.main;
        return keepEditorFocused(v, () => {
          v.dispatch({
            changes: { from: range.from, to: range.to },
            selection: { anchor: range.from },
            userEvent: 'delete.cut',
          });
        });
      },
      async paste() {
        const v = view.current;
        if (!v || v.compositionStarted || !navigator.clipboard?.readText)
          return false;
        try {
          const text = await navigator.clipboard.readText();
          return keepEditorFocused(v, () => {
            v.dispatch(v.state.replaceSelection(text));
          });
        } catch {
          return false;
        }
      },
      setVirtualCursorPreview(active) {
        previewVirtualCursor.current = active;
        continuousCursor.current = null;
        if (active) requestAnimationFrame(positionVirtualCursor);
        else {
          if (view.current) resetVirtualColumn(view.current);
          virtualCursor.current?.setAttribute('hidden', '');
        }
      },
    }),
    [],
  );
  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: currentSource.current,
        extensions: [
          // Native selection, one cursor, no completion popup or automatic pair insertion.
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          foldGutter(),
          syntaxHighlighting(editorHighlightStyle),
          cpp(),
          EditorView.lineWrapping,
          passiveSelection,
          EditorView.scrollHandler.of(scrollEditorOnly),
          keymap.of([
            {
              key: 'ArrowLeft',
              run: (v) => moveHorizontallyWithinLine(v, false, false),
              shift: (v) => moveHorizontallyWithinLine(v, false, true),
              preventDefault: true,
            },
            {
              key: 'ArrowRight',
              run: (v) => moveHorizontallyWithinLine(v, true, false),
              shift: (v) => moveHorizontallyWithinLine(v, true, true),
              preventDefault: true,
            },
            indentWithTab,
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            ...foldKeymap,
          ]),
          EditorView.updateListener.of((u) => {
            const canUndo = undoDepth(u.state) > 0;
            const canRedo = redoDepth(u.state) > 0;
            if (
              canUndo !== undoDepth(u.startState) > 0 ||
              canRedo !== redoDepth(u.startState) > 0
            ) {
              callbacks.current.onHistoryChange({ canUndo, canRedo });
            }
            if (u.docChanged) {
              currentSource.current = u.state.doc.toString();
              callbacks.current.onChange(currentSource.current);
            }
          }),
          EditorView.domEventObservers({
            compositionend() {
              // Let mobile IMEs finish their trailing DOM changes before an explicit reset.
              if (compositionTimer.current)
                clearTimeout(compositionTimer.current);
              compositionTimer.current = setTimeout(applyPendingDocument, 60);
            },
          }),
          EditorView.contentAttributes.of({
            'aria-label': 'C++コード',
            autocapitalize: 'off',
            autocorrect: 'off',
            spellcheck: 'false',
          }),
          inputAttributes.current.of(editorInputMode(customKeyboard)),
          editorTheme,
        ],
      }),
    });
    view.current = v;
    callbacks.current.onHistoryChange({
      canUndo: undoDepth(v.state) > 0,
      canRedo: redoDepth(v.state) > 0,
    });
    const releaseSwipe = containEditorSwipe(v.scrollDOM);
    const releaseResume = restoreEditorOnResume(v);
    return () => {
      releaseResume();
      releaseSwipe();
      if (compositionTimer.current) clearTimeout(compositionTimer.current);
      view.current = null;
      v.destroy();
    };
  }, []);
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    if (customKeyboard) v.contentDOM.blur();
    v.dispatch({
      effects: inputAttributes.current.reconfigure(
        editorInputMode(customKeyboard),
      ),
    });
  }, [customKeyboard]);
  useEffect(() => {
    if (lastDocument.current !== document) {
      lastDocument.current = document;
      pendingDocument.current = document;
    }
    applyPendingDocument();
  }, [document]);
  return (
    <div className="codemirror-host" ref={host}>
      <span
        ref={virtualCursor}
        className="virtual-cursor-dot"
        hidden
        aria-hidden="true"
      />
    </div>
  );
}


