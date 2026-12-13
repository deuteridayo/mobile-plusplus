import { readFile, writeFile, mkdir, readdir, cp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { patchToolchain } from './patch-toolchain.mjs';
const root = new URL('../', import.meta.url);
const out = new URL('public/toolchain/clang22/', root);
await mkdir(out, {recursive:true});
const pkg = new URL('node_modules/@yowasp/clang/', root);
const bundle = patchToolchain(await readFile(new URL('gen/bundle.js', pkg), 'utf8'));
await writeFile(new URL('bundle.js',out),bundle);
const manifest = {version:'yowasp-clang-22.0.0-git20542-10-acl1.6-v1',files:{}};
async function pack(name,bytes){
 const parts=[];
 for(let offset=0,i=0;offset<bytes.length;offset+=12*1024*1024,i++){
  const part=bytes.subarray(offset,offset+12*1024*1024), file=`${name}.${i}.bin`;
  await writeFile(new URL(file,out),part);
  parts.push({file,bytes:part.length,sha256:createHash('sha256').update(part).digest('hex')});
 }
 manifest.files[name]=parts;
}
for(const name of ['llvm.core.wasm','llvm.core2.wasm','llvm.core3.wasm','llvm.core4.wasm','llvm-resources.tar']) await pack(name,await readFile(new URL(`gen/${name}`,pkg)));
async function tree(dir){const result={};for(const e of await readdir(dir,{withFileTypes:true}))result[e.name]=e.isDirectory()?await tree(new URL(`${e.name}/`,dir)):await readFile(new URL(e.name,dir),'utf8');return result;}
await pack('headers.json',Buffer.from(JSON.stringify(await tree(new URL('toolchain/include/',root)))));
await writeFile(new URL('manifest.json',out),JSON.stringify(manifest,null,2)+'\n');
await cp(new URL('toolchain/ACL-LICENSE',root),new URL('ACL-LICENSE',out));
await cp(new URL('node_modules/@bjorn3/browser_wasi_shim/dist/',root),new URL('public/vendor/wasi/',root),{recursive:true});
for(const name of ['LICENSE-MIT','LICENSE-APACHE'])await cp(new URL(`node_modules/@bjorn3/browser_wasi_shim/${name}`,root),new URL(`public/vendor/wasi/${name}`,root));
console.log('Packed Clang 22 + ACL v1.6 + bits/stdc++.h');
