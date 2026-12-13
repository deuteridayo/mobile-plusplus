import { readFile, writeFile, access } from 'node:fs/promises';

// Vite inventories bundled JS; CSS, copied UI code and the prebuilt compiler
// need their separate notices. Fail publication if a bundled JS text is absent.
const root = new URL('../', import.meta.url);
const terms = await readFile(new URL('../LICENSE', root), 'utf8');
for (const name of ['LICENSE', '../packages/flick-keyboard/LICENSE', 'dist/client/mobile-license.txt']) {
  if (await readFile(new URL(name, root), 'utf8') !== terms) {
    throw new Error(`License differs from the repository LICENSE: ${name}`);
  }
}
const supplement = await readFile(new URL('public/vendor/vite-plugin-rsc.LICENSE.txt', root), 'utf8');
for (const name of ['dist/client/third-party-licenses.md', 'dist/server/third-party-licenses.md', 'dist/server/ssr/third-party-licenses.md']) {
  const file = new URL(name, root);
  let text = await readFile(file, 'utf8');
  text = text.replace(/(^## @vitejs\/plugin-rsc - 0\.5\.34 \(MIT\)\n)\s*(?=^## |$(?![\s\S]))/gm, `$1\n${supplement}\n`);
  const entries = text.split(/(?=^## )/m).filter(section => section.startsWith('## '));
  for (const entry of entries) {
    if (!/copyright|permission|redistribution|terms and conditions/i.test(entry.split('\n').slice(1).join('\n'))) {
      throw new Error(`Missing license text in ${name}: ${entry.split('\n')[0]}`);
    }
  }
  if (!entries.length) throw new Error(`Empty license inventory: ${name}`);
  await writeFile(file, text);
  console.log(`Verified ${entries.length} bundled dependency licenses: ${name}`);
}

// Check that every local link from both published notice documents is present.
for (const name of ['dist/client/licenses.html', 'dist/client/toolchain/NOTICE.md']) {
  const file = new URL(name, root);
  const text = await readFile(file, 'utf8');
  const links = [...text.matchAll(/href="([^"]+)"|\]\(([^)]+)\)/g)].map(match => match[1] ?? match[2]);
  for (const link of links) {
    if (/^(https?:|#)/.test(link) || link === '/') continue;
    const target = link.startsWith('/') ? new URL(`dist/client${link}`, root) : new URL(link, file);
    await access(target);
  }
}
console.log('Verified third-party notice links');
