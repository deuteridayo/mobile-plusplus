import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as keyboard from 'mobile-flick-keyboard';

const storageKey = 'mobile-cpp:key-config-v1';
const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const dialog = Object.fromEntries(
  [
    'Root',
    'Portal',
    'Backdrop',
    'Popup',
    'Title',
    'Description',
    'Trigger',
    'Close',
  ].map((name) => [name, `Dialog.${name}`]),
);
function harness(file, initialProps = {}, saved = null, blocked = false) {
  let cursor = 0,
    dirty = false,
    props = initialProps,
    tree;
  const slots = [],
    effects = [],
    storage = new Map(),
    writes = [];
  if (saved !== null) storage.set(storageKey, saved);
  const react = {
    useRef(value) {
      return (slots[cursor++] ??= { current: value });
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (next) => {
          const value = typeof next === 'function' ? next(slots[index]) : next;
          if (!Object.is(value, slots[index])) dirty = true;
          slots[index] = value;
        },
      ];
    },
    useEffect(fn, deps) {
      const index = cursor++,
        old = slots[index];
      if (!old || deps.some((value, i) => !Object.is(value, old.deps[i]))) {
        effects.push(() => {
          old?.cleanup?.();
          slots[index] = { deps, cleanup: fn() };
        });
      }
    },
  };
  const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const loaded = { exports: {} };
  vm.runInNewContext(`(function(require,module,exports){${output}\n})`, {
    localStorage: {
      getItem(key) {
        if (blocked) throw new Error('blocked');
        return storage.get(key) ?? null;
      },
      setItem(key, value) {
        if (blocked) throw new Error('blocked');
        storage.set(key, value);
        writes.push(value);
      },
      removeItem(key) {
        if (blocked) throw new Error('blocked');
        storage.delete(key);
      },
    },
  })(
    (spec) => {
      if (spec === 'react') return react;
      if (spec === '../package.json') return packageJson;
      if (spec === 'react/jsx-runtime')
        return {
          jsx: (type, elementProps) => ({ type, props: elementProps }),
          jsxs: (type, elementProps) => ({ type, props: elementProps }),
          Fragment: 'Fragment',
        };
      if (
        [
          'mobile-flick-keyboard',
          './flick-input.js',
          './key-config.js',
        ].includes(spec)
      )
        return keyboard;
      if (spec === '@/components/ui/button') return { Button: 'Button' };
      if (spec === '@/components/ui/dialog') return { Dialog: dialog };
      if (spec === 'lucide-react') return {};
      if (spec.startsWith('@/components/'))
        return { default: spec.split('/').at(-1) };
      throw new Error(spec);
    },
    loaded,
    loaded.exports,
  );
  const component = loaded.exports.default ?? loaded.exports.useKeyConfig;
  function render(nextProps = props) {
    props = nextProps;
    let attempts = 0;
    do {
      assert.ok(++attempts < 10, 'render settles');
      cursor = 0;
      dirty = false;
      tree = component(props);
      effects.splice(0).forEach((effect) => effect());
    } while (dirty);
    return tree;
  }
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap((child) => nodes(child));
    if (!node || typeof node !== 'object' || !node.props) return [];
    return [node, ...nodes(node.props.children)];
  }
  render();
  return {
    render,
    nodes: () => nodes(tree),
    storage,
    writes,
    get tree() {
      return tree;
    },
  };
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('');
  if (node && typeof node === 'object') return text(node.props?.children);
  return node == null ? '' : String(node);
}
function button(h, label) {
  const found = h
    .nodes()
    .find(
      (node) =>
        node.type === 'Button' &&
        (text(node) === label || node.props['aria-label'] === label),
    );
  assert.ok(found, `button ${label} exists`);
  return found.props;
}
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

const saved = JSON.stringify({ abc: ['auto', '', 'const', '', ''] });
const state = harness('hooks/use-key-config.ts', {}, saved);
assert.deepEqual(plain(state.tree.config), JSON.parse(saved));
assert.equal(
  state.writes.length,
  0,
  'hydration does not overwrite preferences',
);
state.tree.change({ 1: ['one', '', '', '', ''] });
state.render();
assert.deepEqual(JSON.parse(state.storage.get(storageKey)), {
  1: ['one', '', '', '', ''],
});
const restored = harness(
  'hooks/use-key-config.ts',
  {},
  state.storage.get(storageKey),
);
assert.deepEqual(plain(restored.tree.config), plain(state.tree.config));
state.tree.reset();
state.render();
assert.deepEqual(plain(state.tree.config), {});
assert.equal(state.storage.has(storageKey), false);
for (const malformed of ['{', 'null', '[]', '{"abc":[1]}']) {
  assert.deepEqual(
    plain(harness('hooks/use-key-config.ts', {}, malformed).tree.config),
    {},
  );
}
const blocked = harness('hooks/use-key-config.ts', {}, null, true);
blocked.tree.change({ abc: ['x', '', '', '', ''] });
blocked.render();
assert.equal(
  blocked.tree.config.abc[0],
  'x',
  'storage failure still applies settings in memory',
);
assert.match(blocked.tree.saveError, /保存できません/);
console.log(
  'PASS key config restore, persistence, reset, malformed storage and blocked-storage fallback',
);

let config = {},
  resets = 0;
const screenProps = () => ({
  keyConfig: config,
  onKeyConfigChange: (next) => {
    config = next;
  },
  onResetKeyConfig: () => {
    config = {};
    resets++;
  },
  keyConfigSaveError: null,
});
const screen = harness('components/key-config-screen.tsx', screenProps());
assert.match(text(screen.tree), /ベータ版/);
assert.equal(screen.nodes().filter((node) => node.type === 'input').length, 5);
button(screen, 'ABCキーを編集').onClick();
screen.render(screenProps());
const centerInput = screen
  .nodes()
  .find(
    (node) =>
      node.type === 'input' &&
      node.props['aria-label'] === '中央（タップ）に入力する文字',
  );
centerInput.props.onChange({ target: { value: 'auto' } });
screen.render(screenProps());
assert.equal(config.abc[0], 'auto');
assert.equal(button(screen, 'ABCキーを編集（変更済み）')['aria-pressed'], true);
button(screen, '数字・記号').onClick();
screen.render(screenProps());
assert.equal(button(screen, '1キーを編集')['aria-pressed'], true);
assert.equal(
  screen
    .nodes()
    .find(
      (node) =>
        node.type === 'input' &&
        node.props['aria-label'] === '中央（タップ）に入力する文字',
    ).props.value,
  '1',
);
assert.equal(
  screen.nodes().filter((node) => node.props.className === 'key-config-key')
    .length,
  11,
);
button(screen, '英字').onClick();
screen.render(screenProps());
button(screen, 'ABCキーを編集（変更済み）').onClick();
screen.render(screenProps());
button(screen, 'このキーを規定値に戻す').onClick();
screen.render(screenProps());
assert.deepEqual(plain(config), {});
config = { abc: ['x', '', '', '', ''] };
screen.render(screenProps());
button(screen, 'すべてのキーを規定値に戻す').onClick();
screen.render(screenProps());
assert.equal(
  screen.nodes().find((node) => node.type === 'Dialog.Root').props.open,
  true,
);
button(screen, 'いいえ').onClick();
screen.render(screenProps());
assert.equal(resets, 0);
button(screen, 'すべてのキーを規定値に戻す').onClick();
screen.render(screenProps());
button(screen, 'はい').onClick();
screen.render(screenProps());
assert.equal(resets, 1);
assert.equal(button(screen, 'すべてのキーを規定値に戻す').disabled, true);
console.log(
  'PASS beta screen selection, five direction editing, page switching and per-key/all reset',
);

let configOpened = false;
const options = harness('components/workspace-options.tsx', {
  onOpenKeyConfig: () => {
    configOpened = true;
  },
});
const openConfig = button(options, 'キーコンフィグベータ版');
assert.notEqual(openConfig.disabled, true);
openConfig.onClick();
assert.equal(configOpened, true);
const menu = harness('components/workspace-menu.tsx');
assert.equal(
  text(menu.nodes().find((node) => node.type === 'Dialog.Title')),
  `mobile++v${packageJson.version}`,
);
assert.equal(
  menu.nodes().find((node) => node.props.className === 'workspace-menu-version')
    .props['aria-label'],
  `バージョン ${packageJson.version}`,
);
menu
  .nodes()
  .find((node) => node.type === 'Dialog.Root')
  .props.onOpenChange(true);
menu.render();
button(menu, 'オプション').onClick();
menu.render();
assert.equal(
  menu
    .nodes()
    .some((node) => node.props.className === 'workspace-menu-version'),
  false,
  'version appears only next to the app name',
);
const optionsNode = menu
  .nodes()
  .find((node) => node.type === 'workspace-options');
assert.equal(typeof optionsNode.props.onOpenKeyConfig, 'function');
optionsNode.props.onOpenKeyConfig();
menu.render();
assert.ok(menu.nodes().some((node) => node.type === 'key-config-screen'));
button(menu, 'オプションに戻る').onClick();
menu.render();
assert.ok(menu.nodes().some((node) => node.type === 'workspace-options'));
menu
  .nodes()
  .find((node) => node.type === 'Dialog.Root')
  .props.onOpenChange(false);
menu.render();
assert.equal(
  text(menu.nodes().find((node) => node.type === 'Dialog.Title')),
  `mobile++v${packageJson.version}`,
);
console.log('PASS options beta button and menu/config/back/close navigation');

const keyboardInputs = [];
const keyboardProps = {
  onInput: (value) => keyboardInputs.push(value),
  onToggleLastLetterCase: () => {},
  onToggleComment: () => {},
  onBackspace: () => {},
  onNewline: () => {},
  keyConfig: {
    abc: ['auto', '', 'const', '', ''],
    quote: ['"', '', '', '', ''],
    punctuation: ['?', '', '', '', ''],
    5: ['five', '', '', '', ''],
    'symbol-punctuation': ['!', '', '', '', ''],
  },
};
const live = harness(
  '../packages/flick-keyboard/src/flick-keyboard.tsx',
  keyboardProps,
);
let pageSwitches = live
  .nodes()
  .filter((node) => node.props.className?.includes('flick-page-switch'));
assert.deepEqual(
  pageSwitches.map((node) => text(node)),
  ['123', 'ABC'],
);
assert.equal(
  live.nodes().some((node) => node.props.label === 'セミコロン'),
  false,
);
for (const [id, expected] of [
  ['abc', 'auto'],
  ['quote', '"'],
  ['punctuation', '?'],
]) {
  assert.equal(
    live.nodes().find((node) => node.props.entry?.id === id).props.entry
      .values[0],
    expected,
  );
}
live
  .nodes()
  .find((node) => node.props.label === '数字・記号に切替')
  .props.onAction();
live.render();
pageSwitches = live
  .nodes()
  .filter((node) => node.props.className?.includes('flick-page-switch'));
assert.deepEqual(
  pageSwitches.map((node) => text(node)),
  ['123', 'ABC'],
);
assert.equal(
  live.nodes().find((node) => node.props.entry?.id === '5').props.entry
    .values[0],
  'five',
);
const semicolon = live
  .nodes()
  .find((node) => node.props.label === 'セミコロン');
assert.ok(semicolon, 'semicolon action occupies the symbols grid spacer');
semicolon.props.onAction();
assert.equal(keyboardInputs.at(-1), ';');
assert.equal(
  live.nodes().find((node) => node.props.entry?.id === 'symbol-punctuation')
    .props.entry.values[0],
  '!',
);
live.render({ keyConfig: {} });
assert.equal(
  live.nodes().find((node) => node.props.entry?.id === '5').props.entry
    .values[0],
  '5',
);
console.log(
  'PASS live keyboard uses and resets custom alphabet, number, quote and punctuation mappings',
);
