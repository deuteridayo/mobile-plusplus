import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const editor = fileURLToPath(new URL('../', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'mobile-keyboard-install-'));
const consumer = join(root, 'editor');
const keyboard = join(root, 'packages/flick-keyboard');
const app = JSON.parse(readFileSync(join(editor, 'package.json'), 'utf8'));
function run(args, cwd = consumer) {
  const result = spawnSync('npm', args, { cwd, stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `npm ${args.join(' ')} failed`);
}
try {
  mkdirSync(consumer, { recursive: true });
  mkdirSync(dirname(keyboard), { recursive: true });
  cpSync(join(editor, '../packages/flick-keyboard'), keyboard, {
    recursive: true,
    filter: path => !/[/\\](node_modules|dist)([/\\]|$)/.test(path),
  });
  // Keep the consumer small and omit TypeScript so no preinstalled compiler
  // can hide the failure seen during Pages' automatic dependency installation.
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({
    name: 'keyboard-install-consumer', private: true, type: 'module',
    dependencies: {
      'mobile-flick-keyboard': app.dependencies['mobile-flick-keyboard'],
      react: app.dependencies.react,
    },
    scripts: {
      'install:keyboard': app.scripts['install:keyboard'],
      'build:keyboard': app.scripts['build:keyboard'],
      'prebuild:pages': app.scripts['prebuild:pages'],
      'build:pages': 'node verify.mjs',
    },
  }));
  writeFileSync(join(consumer, 'verify.mjs'), `
    import assert from 'node:assert/strict';
    import { readFileSync } from 'node:fs';
    import { FlickKeyboard } from 'mobile-flick-keyboard';
    assert.equal(typeof FlickKeyboard, 'function');
    assert.ok(readFileSync('../packages/flick-keyboard/dist/styles.css', 'utf8').includes('.flick-keyboard'));
  `);
  run(['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund']);
  run(['ci', '--no-audit', '--no-fund']);
  assert.equal(existsSync(join(keyboard, 'node_modules')), false);
  assert.equal(existsSync(join(keyboard, 'dist')), false);
  assert.equal(existsSync(join(consumer, 'node_modules/.bin/tsc')), false);
  run(['run', 'build:pages']);
  assert.ok(existsSync(join(keyboard, 'dist/index.d.ts')));
  console.log('PASS cold consumer npm ci without TypeScript; Pages installs keyboard dev dependencies before building JS, types and CSS');
} finally {
  rmSync(root, { recursive: true, force: true });
}
