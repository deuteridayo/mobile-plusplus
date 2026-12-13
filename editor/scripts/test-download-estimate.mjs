import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { estimateCompilerDownload } from '../lib/download-estimate.js';

globalThis.location = { href: 'https://example.test/' };
const files = {
  'llvm.core.wasm': [{ file: 'core', bytes: 100 }],
  'llvm.core2.wasm': [{ file: 'core2', bytes: 10 }],
  'llvm.core3.wasm': [{ file: 'core3', bytes: 10 }],
  'llvm.core4.wasm': [{ file: 'core4', bytes: 10 }],
  'llvm-resources.tar': [{ file: 'resources', bytes: 40 }],
  'headers.json': [{ file: 'headers', bytes: 20 }],
  'boost-headers-000.json.gz': [{ file: 'boost0', bytes: 20 }],
  'boost-headers-001.json.gz': [{ file: 'boost1', bytes: 30 }],
  'iostream.pch': [{ file: 'pch', bytes: 30, sha256: 'abc' }],
};
globalThis.fetch = async () => ({
  ok: true,
  json: async () => ({ version: 'v1', files, boostHeaders: { files: ['boost-headers-000.json.gz', 'boost-headers-001.json.gz'] } }),
});
const cached = new Set();
globalThis.caches = {
  open: async (version) => {
    assert.equal(version, 'v1');
    return { match: async (url) => cached.has(url) };
  },
};
assert.equal(await estimateCompilerDownload('#include <iostream>\n'), 220);
cached.add('https://example.test/toolchain/clang22/core');
cached.add('https://example.test/toolchain/clang22/headers');
assert.equal(await estimateCompilerDownload('#include <iostream>\n'), 100);
cached.add('https://example.test/toolchain/clang22/pch?v=abc');
assert.equal(await estimateCompilerDownload('#include <iostream>\n'), 70);
for (const file of ['core2', 'core3', 'core4', 'resources'])
  cached.add(`https://example.test/toolchain/clang22/${file}`);
assert.equal(await estimateCompilerDownload('#include <iostream>\n'), 0);
assert.equal(await estimateCompilerDownload('#include <boost/multiprecision/cpp_int.hpp>'), 50);
cached.add('https://example.test/toolchain/clang22/boost0');
assert.equal(await estimateCompilerDownload('#include <boost/rational.hpp>'), 30);
cached.add('https://example.test/toolchain/clang22/boost1');
assert.equal(await estimateCompilerDownload('#define HEADER <boost/rational.hpp>\n#include HEADER'), 0);
globalThis.caches = {
  open: async () => {
    throw new Error('unavailable');
  },
};
assert.equal(await estimateCompilerDownload('int main() {}'), 190);
console.log('PASS missing, partial, complete and unavailable compiler cache');

globalThis.caches = {
  open: async () => ({
    match: async () => {
      throw new Error('blocked');
    },
  }),
};
assert.equal(await estimateCompilerDownload('int main() {}'), 190);
const originalBytes = files['headers.json'][0].bytes;
files['headers.json'][0].bytes = -1;
await assert.rejects(estimateCompilerDownload('int main() {}'), /容量が不正/);
files['headers.json'][0].bytes = originalBytes;
delete files['headers.json'];
await assert.rejects(estimateCompilerDownload('int main() {}'), /容量が不明/);
const base = new URL('../public/toolchain/clang22/', import.meta.url);
const manifest = JSON.parse(
  readFileSync(new URL('manifest.json', base), 'utf8'),
);
for (const parts of Object.values(manifest.files)) {
  for (const part of parts)
    assert.equal(
      statSync(new URL(part.file, base)).size,
      part.bytes,
      part.file,
    );
}
globalThis.fetch = async () => ({ ok: true, json: async () => manifest });
globalThis.caches = {
  open: async () => {
    throw new Error('no cache');
  },
};
const coreNames = [
  'llvm.core.wasm',
  'llvm.core2.wasm',
  'llvm.core3.wasm',
  'llvm.core4.wasm',
  'llvm-resources.tar',
  'headers.json',
];
const size = (names) =>
  names
    .flatMap((name) => manifest.files[name])
    .reduce((total, part) => total + part.bytes, 0);
const core = size(coreNames);
assert.equal(await estimateCompilerDownload('int main() {}'), core);
assert.equal(await estimateCompilerDownload('#include <boost/rational.hpp>'), core + size(manifest.boostHeaders.files));
for (const [source, name] of [
  ['#include <iostream>', 'iostream'],
  ['#include <bits/stdc++.h>', 'bits'],
  ['#include <bits/stdc++.h>\n#include <atcoder/all>', 'bits-acl'],
  [
    '#include <expected>\n#include <print>\n#include <ranges>\n#include <vector>',
    'cpp23',
  ],
]) {
  const bytes = await estimateCompilerDownload(source);
  assert.equal(bytes, core + size([`${name}.pch`]));
  console.log(
    `PASS shipped assets: ${name} ${(bytes / 1048576).toFixed(1)} MiB`,
  );
}
console.log(
  `PASS base compiler ${(core / 1048576).toFixed(1)} MiB; all manifest sizes match shipped files`,
);
