import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { boostAssets, loadBoostHeaders } from '../public/toolchain/boost.js';

const index = { boostHeaders: { files: ['a', 'b'] }, files: { a: [], b: [] } };
const chunks = {
  a: gzipSync(JSON.stringify([['nested/first.hpp', 'first']])),
  b: gzipSync(JSON.stringify([['nested/second.hpp', 'second'], ['root.hpp', 'root']])),
};
const calls = [];
await assert.rejects(loadBoostHeaders(index, async name => {
  calls.push(name);
  if (name === 'b') throw new Error('network failure');
  return chunks[name];
}), /network failure/);
assert.deepEqual(calls, ['a', 'b']);
const headers = await loadBoostHeaders(index, async name => chunks[name]);
assert.deepEqual(headers, { nested: { 'first.hpp': 'first', 'second.hpp': 'second' }, 'root.hpp': 'root' });
await assert.rejects(loadBoostHeaders(index, async () => new Uint8Array([1, 2, 3])));
assert.throws(() => boostAssets({ files: {} }), /一覧が不完全/);
assert.throws(() => boostAssets({ ...index, files: { a: [] } }), /一覧が不完全/);
console.log('PASS incremental Boost loading, nested paths, failure/retry, invalid gzip and missing manifest');

const base = new URL('../public/toolchain/clang22/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', base), 'utf8'));
const names = boostAssets(manifest);
assert.ok(names.length > 2 && names.length < 12, 'a handful of independently compressed chunks');
assert.ok(!manifest.files['boost-headers.json.gz'], 'no monolithic archive');
const paths = new Set();
let total = 0;
for (const name of names) {
  const parts = manifest.files[name];
  assert.equal(parts.length, 1);
  const part = parts[0];
  const bytes = await readFile(new URL(part.file, base));
  assert.equal(bytes.length, part.bytes);
  assert.ok(bytes.length <= 6 * 1024 * 1024, 'download chunks stay near 5 MiB');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), part.sha256);
  const raw = gunzipSync(bytes);
  assert.ok(raw.length <= 40 * 1024 * 1024, 'bounded decompression/JSON parsing');
  for (const [path, text] of JSON.parse(raw)) {
    assert.ok(!paths.has(path), `duplicate header: ${path}`);
    paths.add(path);
    assert.equal(typeof text, 'string');
  }
  total += bytes.length;
}
assert.equal(paths.size, manifest.boostHeaders.headerCount);
assert.ok(paths.has('multiprecision/cpp_int.hpp'));
assert.ok(paths.has('version.hpp'));
console.log(`PASS ${paths.size} Boost headers in ${names.length} verified chunks (${(total / 1048576).toFixed(1)} MiB), each expands to <=40 MiB`);
