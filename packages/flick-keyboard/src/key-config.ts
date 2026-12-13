import {
  alphabetKeys,
  symbolKeys,
  quoteKey,
  punctuationKey,
  flickDirections,
  type FlickKey,
} from './flick-input.js';

export type FlickKeyConfig = Readonly<Record<string, readonly string[]>>;
export const MAX_FLICK_TEXT_LENGTH = 32;
export const configurableKeys: readonly FlickKey[] = [
  ...alphabetKeys,
  quoteKey,
  punctuationKey,
  ...symbolKeys.filter((key) => key.id !== 'spacer'),
];

// Only known character keys and five bounded strings can be restored from storage.
// Keep just overrides so untouched keys continue to follow the built-in layout.
export function normalizeKeyConfig(value: unknown): FlickKeyConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const config: Record<string, readonly string[]> = {};
  for (const key of configurableKeys) {
    if (!Object.prototype.hasOwnProperty.call(source, key.id)) continue;
    const values = source[key.id];
    if (
      !Array.isArray(values) ||
      values.length !== flickDirections.length ||
      !values.every(
        (text) =>
          typeof text === 'string' && text.length <= MAX_FLICK_TEXT_LENGTH,
      )
    )
      continue;
    if (values.some((text, index) => text !== (key.values[index] ?? '')))
      config[key.id] = [...values];
  }
  return config;
}

export function configuredKey(key: FlickKey, config: FlickKeyConfig): FlickKey {
  const values = config[key.id];
  if (!values) return key;
  return {
    ...key,
    values,
    label: values[0] || '—',
    hint: values.slice(1).filter(Boolean).join(' '),
  };
}
