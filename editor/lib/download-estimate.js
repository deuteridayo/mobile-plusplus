import { selectPch } from '../public/toolchain/pch-profiles.js';
import { usesBoost, boostAssets } from '../public/toolchain/boost.js';

export async function estimateCompilerDownload(source) {
  const base = new URL('/toolchain/clang22/', location.href);
  const response = await fetch(new URL('manifest.json', base));
  if (!response.ok) throw new Error('コンパイラの一覧を取得できません。');
  const index = await response.json();
  const names = [
    'llvm.core.wasm',
    'llvm.core2.wasm',
    'llvm.core3.wasm',
    'llvm.core4.wasm',
    'llvm-resources.tar',
    'headers.json',
  ];
  const available = new Set(
    Object.keys(index.files)
      .filter((n) => n.endsWith('.pch'))
      .map((n) => n.slice(0, -4)),
  );
  const profile = selectPch(source, available);
  if (usesBoost(source)) names.push(...boostAssets(index));
  if (profile) names.push(`${profile.name}.pch`);
  let cache;
  try {
    cache = await caches.open(index.version);
  } catch {
    /* Cache Storage is optional. */
  }
  let bytes = 0;
  for (const name of names) {
    if (!Array.isArray(index.files[name]) || !index.files[name].length)
      throw new Error(`コンパイラ資材の容量が不明です: ${name}`);
    for (const part of index.files[name]) {
      if (!Number.isSafeInteger(part.bytes) || part.bytes <= 0)
        throw new Error(`コンパイラ資材の容量が不正です: ${name}`);
      const url = new URL(
        part.file + (name.endsWith('.pch') ? `?v=${part.sha256}` : ''),
        base,
      ).href;
      let cached = false;
      try {
        cached = !!(await cache?.match(url));
      } catch {
        /* Treat an unreadable cache as missing. */
      }
      if (!cached) bytes += part.bytes;
    }
  }
  return bytes;
}
