export type FlickDirection = 'center' | 'left' | 'up' | 'right' | 'down';
export const flickDirections: FlickDirection[] = [
  'center',
  'left',
  'up',
  'right',
  'down',
];
export type FlickKey = {
  id: string;
  values: readonly string[];
  label?: string;
  hint?: string;
};

// Center, left, up, right, down. Missing directions cancel instead of inserting
// a different character from the one shown under the user's finger.
export const alphabetKeys: FlickKey[] = [
  { id: 'at', label: '@#/&_', values: ['@', '#', '/', '&', '_'] },
  { id: 'abc', label: 'ABC', values: ['a', 'b', 'c'] },
  { id: 'def', label: 'DEF', values: ['d', 'e', 'f'] },
  { id: 'ghi', label: 'GHI', values: ['g', 'h', 'i'] },
  { id: 'jkl', label: 'JKL', values: ['j', 'k', 'l'] },
  { id: 'mno', label: 'MNO', values: ['m', 'n', 'o'] },
  { id: 'pqrs', label: 'PQRS', values: ['p', 'q', 'r', 's'] },
  { id: 'tuv', label: 'TUV', values: ['t', 'u', 'v'] },
  { id: 'wxyz', label: 'WXYZ', values: ['w', 'x', 'y', 'z'] },
];
export const punctuationKey: FlickKey = {
  id: 'punctuation',
  label: '.,?!',
  values: ['.', ',', '?', '!'],
};
export const quoteKey: FlickKey = {
  id: 'quote',
  label: '\'"()',
  values: ["'", '"', '(', ')'],
};
export const symbolKeys: FlickKey[] = [
  { id: '1', hint: '& && ->', values: ['1', '&', '&&', '->'] },
  { id: '2', values: ['2'] },
  { id: '3', hint: '% #', values: ['3', '%', '#'] },
  { id: '4', hint: '( )', values: ['4', '(', ')'] },
  { id: '5', hint: '+ * / -', values: ['5', '+', '*', '/', '-'] },
  { id: '6', hint: '< = >', values: ['6', '<', '=', '>'] },
  { id: '7', hint: '{ } :', values: ['7', '{', '}', ':'] },
  { id: '8', hint: '[ ]', values: ['8', '[', ']'] },
  { id: '9', hint: '^ | \\', values: ['9', '^', '|', '\\'] },
  { id: 'spacer', values: [] },
  { id: '0', hint: '~', values: ['0', '~'] },
  {
    id: 'symbol-punctuation',
    label: '.,-/',
    values: ['.', ',', '-', '/'],
  },
];

export function flickDirection(dx: number, dy: number): FlickDirection {
  if (Math.hypot(dx, dy) < 18) return 'center';
  return Math.abs(dx) > Math.abs(dy)
    ? dx < 0
      ? 'left'
      : 'right'
    : dy < 0
      ? 'up'
      : 'down';
}
export function flickValue(values: readonly string[], dx: number, dy: number) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) > 120)
    return undefined;
  return values[flickDirections.indexOf(flickDirection(dx, dy))];
}
