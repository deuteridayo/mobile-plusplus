import { EditorView } from '@codemirror/view';
import { defaultHighlightStyle, HighlightStyle } from '@codemirror/language';

// Keep token categories intact while lifting their colors for this dark background.
const syntaxColors = new Map([
  ['#00f', '#8ed5ff'],
  ['#30a', '#8ed5ff'],
  ['#167', '#8ed5ff'],
  ['#256', '#8ed5ff'],
  ['#00c', '#8ed5ff'],
  ['#085', '#8bd5a3'],
  ['#164', '#8bd5a3'],
  ['#708', '#d5adeb'],
  ['#219', '#d5adeb'],
]);
export const editorHighlightStyle = HighlightStyle.define(
  defaultHighlightStyle.specs.map((spec) => {
    const color =
      typeof spec.color === 'string' ? syntaxColors.get(spec.color) : undefined;
    return color ? { ...spec, color } : spec;
  }),
);

export const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      color: '#e4f5ff',
      backgroundColor: '#10243a',
      fontSize: '12px',
    },
    '.cm-content': {
      letterSpacing: '-0.2px',
      fontFamily: '"SFMono-Regular",Consolas,monospace',
      padding: '20px 0',
      caretColor: '#7dd3fc',
    },
    '.cm-line': { padding: '0 16px 0 6px' },
    '.cm-scroller': {
      overflow: 'auto',
      overscrollBehavior: 'none',
      lineHeight: '1.2',
    },
    '.cm-gutters': {
      backgroundColor: '#10243a',
      color: '#7198b2',
      border: 'none',
      minWidth: '46px',
    },
    '.cm-activeLineGutter': { backgroundColor: '#183b58', color: '#bdeaff' },
    '.cm-activeLine': { backgroundColor: '#15314b' },
    '&.cm-focused .cm-selectionBackground,.cm-selectionBackground': {
      backgroundColor: '#285a7b',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-cursor': { borderLeftColor: '#7dd3fc' },
    '.cm-foldPlaceholder': { backgroundColor: '#1b4260', border: 'none' },
    '.cm-tooltip': { backgroundColor: '#1b4260', border: '1px solid #4d82a7' },
  },
  { dark: true },
);
