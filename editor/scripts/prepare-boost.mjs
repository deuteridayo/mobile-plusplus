// Run after prepare-toolchain.mjs. An optional local archive avoids downloading again.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const version = '1.88.0';
const archiveName = 'boost_1_88_0.tar.bz2';
const sha256 = '46d9d2c06637b219270877c9e16155cbd015b6dc84349af064c088e9b5b12f7b';
const base = new URL('../public/toolchain/clang22/', import.meta.url);
const scratch = await mkdtemp(join(tmpdir(), 'mobile-boost-'));
try {
  let archive;
  if (process.argv[2]) archive = await readFile(process.argv[2]);
  else {
    const response = await fetch(`https://archives.boost.io/release/${version}/source/${archiveName}`);
    if (!response.ok) throw new Error(`Boost download failed: ${response.status}`);
    archive = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(archive).digest('hex') !== sha256)
    throw new Error('Boost archive SHA-256 mismatch');
  const archivePath = join(scratch, archiveName);
  await writeFile(archivePath, archive);
  execFileSync('tar', ['-xjf', archivePath, '-C', scratch,
    'boost_1_88_0/boost', 'boost_1_88_0/LICENSE_1_0.txt']);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', base), 'utf8'));
  const names = [];
  let entries = [], rawSize = 2, totalBytes = 0, headerCount = 0;
  // Headers compress ~10:1, so ~40 MiB of JSON becomes a ~5 MiB download.
  const rawLimit = 40 * 1024 * 1024;
  async function flush() {
    if (!entries.length) return;
    const bytes = gzipSync(Buffer.from(`[${entries.join(',')}]`), { level: 9 });
    const digest = createHash('sha256').update(bytes).digest('hex');
    const number = String(names.length).padStart(3, '0');
    const name = `boost-headers-${number}.json.gz`;
    const file = `boost-1.88.0-${number}-${digest.slice(0, 16)}.bin`;
    await writeFile(new URL(file, base), bytes);
    manifest.files[name] = [{ file, bytes: bytes.length, sha256: digest }];
    names.push(name);
    totalBytes += bytes.length;
    entries = [];
    rawSize = 2;
  }
  async function tree(directory, prefix = '') {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : 1)) {
      const path = join(directory, entry.name);
      const relative = prefix + entry.name;
      if (entry.isDirectory()) await tree(path, relative + '/');
      else await add(relative, await readFile(path, 'utf8'));
    }
  }
  async function add(path, text) {
    const entry = JSON.stringify([path, text]);
    const size = Buffer.byteLength(entry);
    if (size + 2 > rawLimit) throw new Error(`Boost header exceeds chunk limit: ${path}`);
    if (rawSize + size + 1 > rawLimit) await flush();
    entries.push(entry);
    rawSize += size + 1;
    headerCount++;
  }
  const stale = new Set();
  for (const [name, parts] of Object.entries(manifest.files))
    if (/^boost-headers(?:-\d+)?\.json\.gz$/.test(name)) {
      for (const part of parts) stale.add(part.file);
      delete manifest.files[name];
    }
  await tree(join(scratch, 'boost_1_88_0/boost'));
  await flush();
  manifest.boostHeaders = { version, files: names, headerCount };
  await writeFile(new URL('BOOST-LICENSE', base), await readFile(join(scratch, 'boost_1_88_0/LICENSE_1_0.txt')));
  const keep = new Set(names.flatMap((name) => manifest.files[name].map((part) => part.file)));
  for (const file of stale)
    if (!keep.has(file)) await rm(new URL(file, base), { force: true });
  await writeFile(new URL('manifest.json', base), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Packed Boost ${version}: ${headerCount} headers, ${names.length} independent chunks, ${(totalBytes / 1048576).toFixed(1)} MiB (gzip)`);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
