# mobile++ — third-party notices

Third-party components retain the licenses listed below.

Human-readable index: [licenses.html](../licenses.html).

## Application JavaScript dependencies

The production build generates a list of bundled JavaScript dependencies and
their license texts at [third-party-licenses.md](../third-party-licenses.md).
The installed @vitejs/plugin-rsc 0.5.34 package lacks its own license file.
The build fills that entry using the retained upstream MIT text at
[vite-plugin-rsc.LICENSE.txt](../vendor/vite-plugin-rsc.LICENSE.txt),
from https://github.com/vitejs/vite-plugin-react/blob/main/LICENSE.
The build fails if any bundled JavaScript dependency still lacks license text.

CSS and copied UI component sources have separate MIT notices:
[shadcn](../vendor/shadcn.LICENSE.txt),
[Tailwind CSS](../vendor/tailwindcss.LICENSE.txt), and
[tw-animate-css](../vendor/tw-animate-css.LICENSE.txt).
The generated list does not replace the separate notices below.

## YoWASP Clang / LLVM / LLD / libc++

Distribution: @yowasp/clang 22.0.0-git20542-10 (LLVM 22 development snapshot).
https://yowasp.org/ — https://github.com/YoWASP/clang
WASM and resource tar are unchanged; stored in <=12 MiB chunks with SHA-256.
See [YoWASP project license](clang22/LICENSE-YoWASP.txt) (Apache-2.0) and
[LLVM license](clang22/LICENSE-LLVM.txt) (Apache-2.0 with LLVM exceptions).
Standard library and compiler runtime notices: [libc++](clang22/LICENSE-libcxx.txt)
and [compiler-rt](clang22/LICENSE-compiler-rt.txt).
YoWASP JavaScript runtime: ISC, [LICENSE-runtime.txt](clang22/LICENSE-runtime.txt).
Its embedded nanotar dependency (0.2.x): MIT, [LICENSE-nanotar.txt](clang22/LICENSE-nanotar.txt).
Source: https://github.com/unjs/nanotar; license obtained from npm nanotar 0.2.0.
Generated component bindings use Bytecode Alliance jco: [LICENSE-jco.txt](clang22/LICENSE-jco.txt).

Local modifications by mobile++ to bundle.js (marked in the file header):
- The fetch_default adapter delegates to globalThis.fetch.
- Virtual-file writes reuse geometrically grown private buffers, preserve input
  arrays, and zero gaps after truncation.
The reproducible changes are in scripts/patch-toolchain.mjs.
The worker assembles and verifies resource chunks, identically in browser and Node tests.
Build scripts: scripts/prepare-toolchain.mjs and scripts/prepare-pch.mjs.
PCH assets are generated with this exact compiler and headers; LLVM/libc++ notices also apply. Compilation uses -std=c++23 -fno-exceptions.
The WASI32/libc++ environment is not fully compatible with Linux GCC/libstdc++.

## WASI libc and execution shim

https://github.com/WebAssembly/wasi-libc
See [wasi-libc notice](clang22/LICENSE-wasi-libc.txt),
[Apache-2.0](clang22/LICENSE-wasi-APACHE.txt), [MIT](clang22/LICENSE-wasi-MIT.txt),
[LLVM exception](clang22/LICENSE-LLVM.txt), [musl](clang22/LICENSE-musl.txt),
[cloudlibc](clang22/LICENSE-cloudlibc.txt), and [musl-fts](clang22/LICENSE-musl-fts.txt).
https://github.com/bjorn3/browser_wasi_shim, version 0.4.2.
Unmodified JavaScript distribution in /vendor/wasi/; MIT OR Apache-2.0,
see [MIT](../vendor/wasi/LICENSE-MIT) and [Apache-2.0](../vendor/wasi/LICENSE-APACHE).

## AtCoder Library

https://github.com/atcoder/ac-library/releases/tag/v1.6
Official v1.6 headers distributed unchanged under CC0: [ACL-LICENSE](clang22/ACL-LICENSE).
The bits/stdc++.h umbrella is a mobile++ compatibility header for libc++,
not GCC's header or an implementation of libstdc++ / PBDS.

## Boost

Boost 1.88.0, header-only use; compiled Boost libraries are not shipped.
https://archives.boost.io/release/1.88.0/source/boost_1_88_0.tar.bz2
Archive SHA-256: `46d9d2c06637b219270877c9e16155cbd015b6dc84349af064c088e9b5b12f7b`.
Headers retain upstream copyright notices and are distributed unchanged as
independently gzip-compressed JSON chunks (about 5 MiB each, <=40 MiB after decompression).
Chunks are fetched and SHA-256-verified sequentially, then parsed one at a time.
[Boost Software License 1.0](clang22/BOOST-LICENSE).
Rebuild with scripts/prepare-boost.mjs after scripts/prepare-toolchain.mjs.
The separate mobile++ exception hooks abort on exceptional paths because
compilation uses -fno-exceptions. WASI limitations still apply.

## SHA-256 fallback

js-sha256 1.0.0, MIT. See [js-sha256.LICENSE.txt](../vendor/js-sha256.LICENSE.txt).
Used when SubtleCrypto is unavailable (for example, LAN HTTP).
