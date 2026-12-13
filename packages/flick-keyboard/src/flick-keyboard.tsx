'use client';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { CornerDownLeft, Delete } from 'lucide-react';
import {
  alphabetKeys,
  symbolKeys,
  punctuationKey,
  quoteKey,
  flickDirection,
  flickValue,
  flickDirections,
  type FlickKey,
} from './flick-input.js';
import { configuredKey, type FlickKeyConfig } from './key-config.js';

const defaultKeyConfig: FlickKeyConfig = {};

function ActionKey({
  label,
  onAction,
  children,
  repeat = false,
  pressed,
  className = '',
}: {
  label: string;
  onAction: () => void;
  children: ReactNode;
  repeat?: boolean;
  pressed?: boolean;
  className?: string;
}) {
  const pointer = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const action = useRef(onAction);
  action.current = onAction;
  function stop() {
    pointer.current = null;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  function again() {
    if (pointer.current === null) return;
    action.current();
    timer.current = setTimeout(again, 70);
  }
  return (
    <button
      type="button"
      className={`flick-action ${className}`}
      aria-label={label}
      aria-pressed={pressed}
      onPointerDown={(event) => {
        if (event.button !== 0 || pointer.current !== null)
          return;
        event.preventDefault();
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        if (repeat) {
          action.current();
          timer.current = setTimeout(again, 400);
        }
      }}
      onPointerUp={(event) => {
        if (pointer.current !== event.pointerId) return;
        if (!repeat) action.current();
        stop();
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onClick={(event) => {
        if (event.detail === 0) action.current();
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </button>
  );
}

export function CharacterKey({
  entry,
  onInput,
}: {
  entry: FlickKey;
  onInput: (text: string) => void;
}) {
  // Touch pointers after the first finger are non-primary. Track each one so
  // quick, overlapping taps (including on the same key) are not discarded.
  const gestures = useRef(new Map<number, { x: number; y: number }>());
  const previewPointer = useRef<number | null>(null);
  const [preview, setPreview] = useState<{
    direction: string;
    value?: string;
  } | null>(null);
  const values = entry.values;
  const cancel = () => {
    gestures.current.clear();
    previewPointer.current = null;
    setPreview(null);
  };
  const finish = (event: PointerEvent<HTMLButtonElement>) => {
    gestures.current.delete(event.pointerId);
    if (previewPointer.current === event.pointerId) {
      previewPointer.current = null;
      setPreview(null);
    }
  };
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  function position(event: PointerEvent<HTMLButtonElement>) {
    const start = gestures.current.get(event.pointerId);
    if (!start) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    const value = flickValue(values, dx, dy);
    if (previewPointer.current === event.pointerId) {
      const direction = flickDirection(dx, dy);
      setPreview((previous) =>
        previous?.direction === direction && previous.value === value
          ? previous
          : { direction, value },
      );
    }
    return value;
  }
  const readable = values.filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className="flick-key"
      data-flick-key={entry.id}
      data-key-kind={entry.label ? 'group' : 'number'}
      aria-label={`${readable || '未割り当て'}：中央・左・上・右・下にフリック`}
      data-active={!!preview}
      onPointerDown={(event) => {
        if (event.button !== 0 || gestures.current.has(event.pointerId)) return;
        event.preventDefault();
        gestures.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        previewPointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        position(event);
      }}
      onPointerMove={position}
      onPointerUp={(event) => {
        const start = gestures.current.get(event.pointerId);
        if (!start) return;
        const value = flickValue(
          values,
          event.clientX - start.x,
          event.clientY - start.y,
        );
        finish(event);
        if (value) onInput(value);
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onClick={(event) => {
        if (event.detail === 0) {
          const value = preview ? preview.value : values[0];
          if (value) onInput(value);
          cancel();
        }
      }}
      onKeyDown={(event) => {
        const direction = (
          {
            ArrowLeft: 'left',
            ArrowUp: 'up',
            ArrowRight: 'right',
            ArrowDown: 'down',
          } as const
        )[event.key as 'ArrowLeft'];
        if (direction) {
          event.preventDefault();
          setPreview({
            direction,
            value: values[flickDirections.indexOf(direction)],
          });
        } else if (event.key === 'Escape') cancel();
      }}
      onBlur={cancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="flick-key-primary">{entry.label ?? values[0]}</span>
      {entry.hint && <span className="flick-key-hint">{entry.hint}</span>}
      <span className="flick-preview" aria-hidden="true" hidden={!preview}>
        {flickDirections.map((direction, index) =>
          values[index] ? (
            <span
              key={direction}
              className={`flick-option flick-${direction}`}
              data-long-value={values[index].length > 3}
              data-selected={direction === preview?.direction}
            >
              {values[index]}
            </span>
          ) : null,
        )}
      </span>
    </button>
  );
}

export interface FlickKeyboardProps {
  onInput: (text: string) => void;
  onToggleLastLetterCase: () => void;
  onToggleComment: () => void;
  onBackspace: () => void;
  onNewline: () => void;
  onHeightChange?: (height: number) => void;
  keyConfig?: FlickKeyConfig;
}

export default function FlickKeyboard({
  onInput: input,
  onToggleLastLetterCase,
  onToggleComment,
  onBackspace,
  onNewline,
  onHeightChange,
  keyConfig = defaultKeyConfig,
}: FlickKeyboardProps) {
  const [page, setPage] = useState<'alphabet' | 'symbols'>('alphabet');
  const lastInputWasAlphabet = useRef(false);
  function insert(text: string) {
    input(text);
    lastInputWasAlphabet.current = /^[a-z]$/i.test(text);
  }
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const measure = () => onHeightChange?.(node.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    // iOS touch defaults can focus a button after pointerdown was cancelled.
    const prevent = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    node.addEventListener('touchstart', prevent, { passive: false });
    node.addEventListener('touchmove', prevent, { passive: false });
    return () => {
      observer.disconnect();
      onHeightChange?.(0);
      node.removeEventListener('touchstart', prevent);
      node.removeEventListener('touchmove', prevent);
    };
  }, [onHeightChange]);
  return (
    <div
      ref={host}
      className="flick-keyboard"
      aria-label="独自フリックキーボード"
    >
      <div className="flick-layout">
        <div
          className="flick-switches"
          role="group"
          aria-label="フリック入力の種類"
        >
          <ActionKey
            label="数字・記号に切替"
            className="flick-page-switch flick-page-switch-symbols"
            pressed={page === 'symbols'}
            onAction={() => {
              lastInputWasAlphabet.current = false;
              setPage('symbols');
            }}
          >
            123
          </ActionKey>
          <ActionKey
            label="英字に切替"
            className="flick-page-switch flick-page-switch-alphabet"
            pressed={page === 'alphabet'}
            onAction={() => {
              lastInputWasAlphabet.current = false;
              setPage('alphabet');
            }}
          >
            ABC
          </ActionKey>
          <ActionKey
            label="インデント（空白2個）"
            className="flick-tab"
            onAction={() => insert('  ')}
          >
            →|
          </ActionKey>
          <ActionKey
            label="1行コメントアウト/解除"
            className="flick-comment"
            onAction={() => {
              lastInputWasAlphabet.current = false;
              onToggleComment();
            }}
          >
            Comment out
          </ActionKey>
        </div>
        <div className="flick-grid" key={page}>
          {(page === 'alphabet' ? alphabetKeys : symbolKeys).map((entry) =>
            entry.id === 'spacer' ? (
              page === 'symbols' ? (
                <ActionKey
                  key="semicolon"
                  label="セミコロン"
                  onAction={() => insert(';')}
                >
                  ;
                </ActionKey>
              ) : (
                <span key={entry.id} aria-hidden="true" />
              )
            ) : (
              <CharacterKey
                key={entry.id}
                entry={configuredKey(entry, keyConfig)}
                onInput={insert}
              />
            ),
          )}
          {page === 'alphabet' && (
            <>
              <ActionKey
                label="大文字切替"
                onAction={() => {
                  if (!lastInputWasAlphabet.current) return;
                  onToggleLastLetterCase();
                }}
              >
                <span>a/A</span>
              </ActionKey>
              <CharacterKey
                entry={configuredKey(quoteKey, keyConfig)}
                onInput={insert}
              />
              <CharacterKey
                entry={configuredKey(punctuationKey, keyConfig)}
                onInput={insert}
              />
            </>
          )}
        </div>
        <div className="flick-utilities">
          <ActionKey
            label="削除"
            repeat
            onAction={() => { lastInputWasAlphabet.current = false; onBackspace(); }}
          >
            <Delete size={21} />
          </ActionKey>
          <ActionKey
            label="スペース"
            className="flick-space"
            onAction={() => insert(' ')}
          >
            Space
          </ActionKey>
          <ActionKey
            className="flick-enter"
            label="改行"
            onAction={onNewline}
          >
            <CornerDownLeft size={21} />
          </ActionKey>
        </div>
      </div>
    </div>
  );
}
