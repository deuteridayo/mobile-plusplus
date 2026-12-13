'use client';
import { useState } from 'react';
import {
  alphabetKeys,
  symbolKeys,
  quoteKey,
  punctuationKey,
  configurableKeys,
  configuredKey,
  flickDirections,
  normalizeKeyConfig,
  MAX_FLICK_TEXT_LENGTH,
  type FlickKeyConfig,
} from 'mobile-flick-keyboard';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

const directionLabels = {
  center: '中央（タップ）',
  left: '左',
  up: '上',
  right: '右',
  down: '下',
};

export type KeyConfigScreenProps = {
  keyConfig: FlickKeyConfig;
  onKeyConfigChange: (config: FlickKeyConfig) => void;
  onResetKeyConfig: () => void;
  keyConfigSaveError: string | null;
};

export default function KeyConfigScreen({
  keyConfig,
  onKeyConfigChange,
  onResetKeyConfig,
  keyConfigSaveError,
}: KeyConfigScreenProps) {
  const [page, setPage] = useState<'alphabet' | 'symbols'>('alphabet');
  const [selectedId, setSelectedId] = useState(alphabetKeys[0].id);
  const [confirmReset, setConfirmReset] = useState(false);
  const keys =
    page === 'alphabet'
      ? [...alphabetKeys, null, quoteKey, punctuationKey]
      : symbolKeys.map((key) => (key.id === 'spacer' ? null : key));
  const selected = configurableKeys.find((key) => key.id === selectedId)!;
  const values = keyConfig[selected.id] ?? selected.values;

  function resetSelected() {
    const next = { ...keyConfig };
    delete next[selected.id];
    onKeyConfigChange(next);
  }

  return (
    <section className="key-config-screen" aria-label="キーの割り当て設定">
      <p className="key-config-help">
        <span className="key-config-beta">ベータ版</span>
        キーを選び、タップ・フリックで入力する文字を変更します。
      </p>
      <fieldset className="key-config-pages" aria-label="設定するキーの種類">
        {(['alphabet', 'symbols'] as const).map((nextPage) => (
          <Button
            key={nextPage}
            variant="secondary"
            aria-pressed={page === nextPage}
            onClick={() => {
              setPage(nextPage);
              setSelectedId(
                nextPage === 'alphabet' ? alphabetKeys[0].id : symbolKeys[0].id,
              );
            }}
          >
            {nextPage === 'alphabet' ? '英字' : '数字・記号'}
          </Button>
        ))}
      </fieldset>
      <fieldset className="key-config-grid" aria-label="編集するキーを選択">
        {keys.map((key, index) => {
          if (!key) return <span key={`spacer-${index}`} aria-hidden="true" />;
          const entry = configuredKey(key, keyConfig);
          return (
            <Button
              key={key.id}
              variant="secondary"
              className="key-config-key"
              aria-label={`${key.label ?? key.values[0]}キーを編集${keyConfig[key.id] ? '（変更済み）' : ''}`}
              aria-pressed={selectedId === key.id}
              data-configured={!!keyConfig[key.id]}
              onClick={() => setSelectedId(key.id)}
            >
              <span>{entry.label ?? entry.values[0]}</span>
              <small>{entry.hint || '\u00a0'}</small>
            </Button>
          );
        })}
      </fieldset>
      <fieldset className="key-config-editor">
        <legend>{selected.label ?? selected.values[0]} キー</legend>
        <div className="key-config-directions">
          {flickDirections.map((direction, index) => (
            <label
              key={`${selected.id}-${direction}`}
              className={`key-config-${direction}`}
            >
              <span>{directionLabels[direction]}</span>
              <input
                type="text"
                value={values[index] ?? ''}
                maxLength={MAX_FLICK_TEXT_LENGTH}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label={`${directionLabels[direction]}に入力する文字`}
                placeholder="なし"
                onChange={(event) => {
                  const next = flickDirections.map((_, position) =>
                    position === index
                      ? event.target.value
                      : (values[position] ?? ''),
                  );
                  onKeyConfigChange(
                    normalizeKeyConfig({ ...keyConfig, [selected.id]: next }),
                  );
                }}
              />
            </label>
          ))}
        </div>
        <p className="key-config-help">
          空欄の方向は入力しません。各方向に最大32文字を設定できます。
        </p>
        <Button
          variant="secondary"
          className="key-config-reset-key"
          disabled={!keyConfig[selected.id]}
          onClick={resetSelected}
        >
          このキーを規定値に戻す
        </Button>
      </fieldset>
      <p className="key-config-help">
        英字・数字・記号の文字キーが対象です。削除・改行などの操作キーと配置は変更できません。
      </p>
      <output className="key-config-save-status">
        {keyConfigSaveError ??
          '変更は自動保存され、この端末のキーボードにすぐ反映されます。'}
      </output>
      <Button
        variant="secondary"
        className="key-config-reset-all"
        disabled={Object.keys(keyConfig).length === 0}
        onClick={() => setConfirmReset(true)}
      >
        すべてのキーを規定値に戻す
      </Button>
      <Dialog.Root open={confirmReset} onOpenChange={setConfirmReset}>
        <Dialog.Portal>
          <Dialog.Backdrop className="workspace-menu-backdrop" />
          <Dialog.Popup className="download-consent-panel">
            <Dialog.Title>キーの割り当てを規定値に戻しますか？</Dialog.Title>
            <Dialog.Description>
              変更したすべての文字キーを元に戻します。キーボードの高さや下部の余白は変更しません。
            </Dialog.Description>
            <div className="download-consent-actions workspace-options-confirm">
              <Button
                variant="secondary"
                className="run-button"
                onClick={() => setConfirmReset(false)}
              >
                いいえ
              </Button>
              <Button
                className="run-button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetKeyConfig();
                }}
              >
                はい
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
