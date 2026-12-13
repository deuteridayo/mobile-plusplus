/* Compiler and user program run only in this disposable module worker. */
import './vendor/sha256.min.js';
import { selectPch, prefixSource } from './toolchain/pch-profiles.js';
import { usesBoost, boostNoExceptions, loadBoostHeaders } from './toolchain/boost.js';
import { runClang } from './toolchain/clang22/bundle.js';
import { WASI, File, OpenFile, ConsoleStdout } from './vendor/wasi/index.js';
const base = new URL('./toolchain/clang22/', import.meta.url);
const nativeFetch = globalThis.fetch.bind(globalThis);
const LIMIT = 200000;
let manifestPromise,
  busy = false,
  stage = 'loading';
let outputSize = 0,
  outputLength = 0,
  outputChunks = [];
const tell = (type, data = {}) => self.postMessage({ type, ...data });
const setStage = (value) => {
  stage = value;
  tell('stage', { stage });
};
function flushOutput() {
  if (outputChunks.length)
    tell('output', { text: outputChunks.join(''), stage });
  outputChunks = [];
  outputLength = 0;
}
function write(text) {
  const clean = text.replace(/\x1b\[[0-9;]*m/g, '');
  if (outputSize + clean.length > LIMIT)
    throw new Error('出力が200,000文字を超えたため停止しました。');
  outputSize += clean.length;
  outputLength += clean.length;
  outputChunks.push(clean);
  if (outputLength >= 4096) flushOutput();
}
function outputStream() {
  const decoder = new TextDecoder();
  return (bytes) =>
    write(
      bytes === null
        ? decoder.decode()
        : decoder.decode(bytes, { stream: true }),
    );
}
async function digestHex(bytes) {
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
  }
  // Same integrity check on LAN HTTP, where SubtleCrypto is unavailable.
  return globalThis.sha256(bytes);
}
async function manifest() {
  if (!manifestPromise)
    manifestPromise = nativeFetch(new URL('manifest.json', base))
      .then((r) => {
        if (!r.ok) throw new Error('コンパイラの一覧を取得できません。');
        return r.json();
      })
      .catch((e) => {
        manifestPromise = undefined;
        throw e;
      });
  return manifestPromise;
}
async function asset(name) {
  const index = await manifest();
  if (!index.files[name]) throw new Error(`Unknown toolchain asset: ${name}`);
  let cache;
  try {
    cache = await caches.open(index.version);
  } catch {
    /* optional on HTTP/private mode */
  }
  const parts = [];
  for (const part of index.files[name]) {
    const url = new URL(
      part.file + (name.endsWith('.pch') ? `?v=${part.sha256}` : ''),
      base,
    ).href;
    let response = await cache?.match(url);
    const cached = !!response;
    if (!response) response = await nativeFetch(url);
    if (!response.ok)
      throw new Error(`${name} の取得に失敗しました (${response.status})。`);
    const bytes = await response.arrayBuffer();
    if (
      bytes.byteLength !== part.bytes ||
      (await digestHex(bytes)) !== part.sha256
    ) {
      await cache?.delete(url);
      throw new Error(
        `${name} の整合性検証に失敗しました。再実行してください。`,
      );
    }
    if (!cached && cache)
      try {
        await cache.put(url, new Response(bytes));
      } catch {
        /* optional */
      }
    parts.push(new Uint8Array(bytes));
    tell('asset', { name, cached, bytes: bytes.byteLength });
  }
  if (parts.length === 1) return parts[0];
  const joined = new Uint8Array(parts.reduce((n, b) => n + b.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}
// YoWASP requests complete resources; assemble verified static chunks on demand.
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input, base);
  const name = url.href.startsWith(base.href)
    ? url.href.slice(base.href.length)
    : '';
  if (/^llvm(?:\.core[234]?\.wasm|-resources\.tar)$/.test(name)) {
    const bytes = await asset(name);
    return new Response(bytes, {
      headers: {
        'content-type': name.endsWith('.wasm')
          ? 'application/wasm'
          : 'application/octet-stream',
        'content-length': String(bytes.length),
      },
    });
  }
  return nativeFetch(input, options);
};
let headers, boostHeaders, lastProgram, currentPch, preparedProgram;
async function buildProgram(source) {
  const data = { source };
  setStage('loading');
  const cacheHit = lastProgram?.source === data.source;
  let binary, compiled;
  if (cacheHit) {
    ({ binary, compiled } = lastProgram);
    tell('output', {
      text: 'コードに変更がないため、前回のWASMを再利用しました。\n',
      stage: 'compiling',
    });
  } else {
    const loaded = await Promise.all([
      runClang(null, {}, { fetchProgress: () => {} }),
      headers
        ? Promise.resolve(headers)
        : asset('headers.json').then((bytes) =>
            JSON.parse(new TextDecoder().decode(bytes)),
          ),
    ]);
    headers = loaded[1];
    const withBoost = usesBoost(data.source);
    if (withBoost && !boostHeaders) {
      boostHeaders = await loadBoostHeaders(await manifest(), asset);
    }
    const profile = selectPch(
      data.source,
      new Set(
        Object.keys((await manifest()).files)
          .filter((n) => n.endsWith('.pch'))
          .map((n) => n.slice(0, -4)),
      ),
    );
    let pchFiles = {},
      pchArgs = [];
    if (profile && (await manifest()).files[`${profile.name}.pch`]) {
      try {
        if (currentPch?.name !== profile.name) {
          const bytes = await asset(`${profile.name}.pch`);
          currentPch = { name: profile.name, bytes };
        }
        pchFiles = {
          'prefix.pch': currentPch.bytes,
          'prefix.h': prefixSource(profile),
        };
        pchArgs = ['-include-pch', 'prefix.pch'];
      } catch {
        // Acceleration is optional: failed PCH downloads must not block compilation.
        tell('output', {
          text: '高速化ヘッダーを取得できないため、通常のコンパイルを行います。\n',
          stage: 'compiling',
        });
      }
    }
    const options = { stdout: outputStream(), stderr: outputStream() };
    setStage('compiling');
    const objects = await runClang(
      [
        'clang++',
        '-std=c++23',
        '-fno-exceptions',
        '-I/mobile/include',
        '-O0',
        ...pchArgs,
        ...(withBoost ? ['-include', 'mobile-boost-no-exceptions.hpp'] : []),
        '-c',
        'main.cpp',
        '-o',
        'main.o',
      ],
      { 'main.cpp': data.source, mobile: { include: withBoost ? { ...headers, boost: boostHeaders } : headers },
        ...(withBoost ? { 'mobile-boost-no-exceptions.hpp': boostNoExceptions } : {}), ...pchFiles },
      options,
    );
    flushOutput();
    setStage('linking');
    const files = await runClang(
      [
        'clang++',
        '-fno-exceptions',
        'main.o',
        '-Wl,-z,stack-size=1048576',
        '-o',
        'main.wasm',
      ],
      { 'main.o': objects['main.o'] },
      options,
    );
    flushOutput();
    binary = files['main.wasm'];
    compiled = await WebAssembly.compile(binary);
    // Cache code, not mutable WASM memory: each run still gets a fresh instance.
    lastProgram = { source: data.source, binary, compiled };
  }
  return { source, binary, compiled, cacheHit };
}
async function executeProgram(
  program,
  stdin,
  started,
  buildElapsed = 0,
  reused = false,
) {
  const { binary, compiled } = program;
  const stdout = outputStream(),
    stderr = outputStream();
  const wasi = new WASI(
    ['main.wasm'],
    [],
    [
      new OpenFile(new File(new TextEncoder().encode(stdin))),
      new ConsoleStdout(stdout),
      new ConsoleStdout(stderr),
    ],
  );
  const instance = await WebAssembly.instantiate(compiled, {
    wasi_snapshot_preview1: wasi.wasiImport,
  });
  setStage('running');
  const runStarted = performance.now();
  const exitCode = wasi.start(instance);
  stdout(null);
  stderr(null);
  flushOutput();
  tell('done', {
    exitCode,
    cacheHit: reused || program.cacheHit,
    elapsed: performance.now() - started,
    buildElapsed,
    runElapsed: performance.now() - runStarted,
    wasmBytes: binary.byteLength,
  });
}
self.onmessage = async ({ data }) => {
  if (!['compile', 'execute', 'run'].includes(data.type) || busy) return;
  busy = true;
  outputSize = 0;
  outputLength = 0;
  outputChunks = [];
  const started = performance.now();
  try {
    if (data.type === 'execute') {
      stage = 'ready';
      if (typeof data.stdin !== 'string' || data.stdin.length > LIMIT)
        throw new Error('標準入力は200,000文字以内にしてください。');
      if (!preparedProgram || data.buildId !== preparedProgram.buildId)
        throw new Error(
          '実行するビルドがありません。もう一度ビルドしてください。',
        );
      // No compiler work while entering stdin; reuse code, never WASM memory.
      await executeProgram(
        preparedProgram.program,
        data.stdin,
        started,
        preparedProgram.buildElapsed,
        true,
      );
    } else {
      // A new build, even one that fails, must invalidate the previous executable.
      preparedProgram = undefined;
      stage = 'loading';
      if (typeof data.source !== 'string' || data.source.length > LIMIT)
        throw new Error('コードは200,000文字以内にしてください。');
      if (data.type === 'compile' && !Number.isSafeInteger(data.buildId))
        throw new Error('ビルドIDが不正です。');
      if (
        data.type === 'run' &&
        (typeof data.stdin !== 'string' || data.stdin.length > LIMIT)
      )
        throw new Error('標準入力は200,000文字以内にしてください。');
      const program = await buildProgram(data.source);
      const buildElapsed = performance.now() - started;
      tell('binary', { bytes: program.binary.slice().buffer });
      if (data.type === 'compile') {
        preparedProgram = { buildId: data.buildId, program, buildElapsed };
        setStage('ready');
        tell('ready', {
          buildId: data.buildId,
          buildElapsed,
          cacheHit: program.cacheHit,
          wasmBytes: program.binary.byteLength,
        });
      } else {
        // Legacy one-shot command is retained for compiler regression tests.
        await executeProgram(program, data.stdin, started, buildElapsed);
      }
    }
  } catch (error) {
    flushOutput();
    tell('error', { message: error?.message || String(error), stage });
  } finally {
    busy = false;
  }
};
