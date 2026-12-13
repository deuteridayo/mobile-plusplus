import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const dialog = Object.fromEntries(
  ['Root', 'Portal', 'Backdrop', 'Popup', 'Title', 'Description'].map(
    (name) => [name, `Dialog.${name}`],
  ),
);
const source = readFileSync(
  new URL('../components/clear-compiler-cache-button.tsx', import.meta.url),
  'utf8',
);
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
  },
}).outputText;

function harness(onClear) {
  let cursor = 0,
    dirty = false,
    tree,
    props = { busy: false, onClear };
  const slots = [];
  const react = {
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
  };
  const loaded = { exports: {} };
  vm.runInNewContext(`(function(require,module,exports){${output}\n})`, {})(
    (spec) => {
      if (spec === 'react') return react;
      if (spec === 'react/jsx-runtime')
        return {
          jsx: (type, elementProps) => ({ type, props: elementProps }),
          jsxs: (type, elementProps) => ({ type, props: elementProps }),
          Fragment: 'Fragment',
        };
      if (spec === 'lucide-react') return { Trash2: 'Trash2' };
      if (spec === '@/components/ui/button') return { Button: 'Button' };
      if (spec === '@/components/ui/dialog') return { Dialog: dialog };
      throw new Error(spec);
    },
    loaded,
    loaded.exports,
  );
  const component = loaded.exports.default;
  function render(nextProps = props) {
    props = nextProps;
    let attempts = 0;
    do {
      assert.ok(++attempts < 10, 'render settles');
      cursor = 0;
      dirty = false;
      tree = component(props);
    } while (dirty);
    return tree;
  }
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap((child) => nodes(child));
    if (!node || typeof node !== 'object' || !node.props) return [];
    return [node, ...nodes(node.props.children)];
  }
  render();
  return { render, nodes: () => nodes(tree) };
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('');
  if (node && typeof node === 'object') return text(node.props?.children);
  return node == null ? '' : String(node);
}
const root = (h) => h.nodes().find((node) => node.type === 'Dialog.Root').props;
const title = (h) =>
  text(h.nodes().find((node) => node.type === 'Dialog.Title'));
function button(h, label) {
  const found = h
    .nodes()
    .find((node) => node.type === 'Button' && text(node) === label);
  assert.ok(found, `button ${label} exists`);
  return found.props;
}

let clears = 0;
const success = harness(async () => {
  clears++;
  return true;
});
assert.equal(root(success).open, false);
button(success, 'コンパイラのキャッシュを削除').onClick();
success.render();
assert.equal(root(success).open, true);
assert.match(title(success), /削除しますか/);
button(success, 'キャンセル').onClick();
success.render();
assert.equal(root(success).open, false);
assert.equal(clears, 0, 'cancel never deletes');

button(success, 'コンパイラのキャッシュを削除').onClick();
success.render();
const pending = button(success, '削除する').onClick();
success.render();
assert.match(title(success), /削除しています/);
assert.equal(root(success).open, true);
root(success).onOpenChange(false);
success.render();
assert.equal(
  root(success).open,
  true,
  'deletion in progress cannot be dismissed',
);
await pending;
success.render();
assert.match(title(success), /キャッシュを削除しました/);
assert.equal(
  success.nodes().some((node) => text(node) === 'キャンセル'),
  false,
);
assert.equal(clears, 1);
assert.equal(button(success, 'OK').variant, 'secondary', 'neutral OK color');
button(success, 'OK').onClick();
success.render();
assert.equal(root(success).open, false);

const failure = harness(async () => false);
button(failure, 'コンパイラのキャッシュを削除').onClick();
failure.render();
await button(failure, '削除する').onClick();
failure.render();
assert.match(title(failure), /削除できませんでした/);
button(failure, 'OK').onClick();
failure.render();
assert.equal(root(failure).open, false);

const busyClear = async () => true;
const busy = harness(busyClear);
busy.render({ busy: true, onClear: busyClear });
assert.equal(button(busy, 'コンパイラのキャッシュを削除').disabled, true);
console.log(
  'PASS cache confirm, in-progress lock, in-dialog result, OK close and failure',
);
