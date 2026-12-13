// Conservative detection also covers macro includes containing a Boost path.
// Sharing this with the download estimate keeps the consent size accurate.
export function usesBoost(source) {
  return /\bboost\s*\//.test(source);
}

export function boostAssets(index) {
  const names = index.boostHeaders?.files;
  if (!Array.isArray(names) || !names.length || names.some(name => !index.files[name]))
    throw new Error('Boostヘッダーの一覧が不完全です。ページを再読み込みしてください。');
  return names;
}

// Fetch, decompress and parse ONE small chunk at a time. Never concatenate the
// entire compressed archive or create a ~154 MB JSON string in the worker.
export async function loadBoostHeaders(index, asset) {
  const headers = {};
  for (const name of boostAssets(index)) {
    const bytes = await asset(name);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const entries = JSON.parse(await new Response(stream).text());
    for (const [path, text] of entries) {
      const parts = path.split('/');
      let directory = headers;
      for (const part of parts.slice(0, -1)) directory = directory[part] ??= {};
      directory[parts.at(-1)] = text;
    }
  }
  return headers;
}

// The compiler runs without C++ exceptions. Boost's required user hooks abort
// on exceptional paths rather than leaving unresolved throw_exception symbols.
export const boostNoExceptions = `
#include <boost/throw_exception.hpp>
#include <cstdlib>
namespace boost {
BOOST_NORETURN inline void throw_exception(std::exception const&) { std::abort(); }
BOOST_NORETURN inline void throw_exception(std::exception const&, boost::source_location const&) { std::abort(); }
}
`;
