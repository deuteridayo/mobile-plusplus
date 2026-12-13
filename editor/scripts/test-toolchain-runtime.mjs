import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {patchToolchain} from './patch-toolchain.mjs';
const upstream=await readFile(new URL('../node_modules/@yowasp/clang/gen/bundle.js',import.meta.url),'utf8');
const patched=patchToolchain(upstream);
assert.equal(await readFile(new URL('../public/toolchain/clang22/bundle.js',import.meta.url),'utf8'),patched);
// Exercise the real packed stream implementation without starting LLVM.
const start=patched.indexOf('var WriteStream =');
const end=patched.indexOf('var Descriptor =',start);
const WriteStream=vm.runInNewContext(`class OutputStream {}\n${patched.slice(start,end)}\nWriteStream`,{Uint8Array});
const input=Uint8Array.of(1,2,3,4),file={data:input};
const writer=new WriteStream(file,1n);
writer.write(Uint8Array.of(9));
assert.deepEqual([...file.data],[1,9,3,4]);
assert.deepEqual([...input],[1,2,3,4],'input bytes remain immutable');
const other=new WriteStream(file,4n);
other.write(Uint8Array.of(5,6));
writer.write(Uint8Array.of(8));
assert.deepEqual([...file.data],[1,9,8,4,5,6],'streams share current file storage');
file.data=file.data.subarray(0,2);
new WriteStream(file,5n).write(Uint8Array.of(7));
assert.deepEqual([...file.data],[1,9,0,0,0,7],'truncated bytes are zeroed in a sparse gap');
file.data=Uint8Array.of(42);
new WriteStream(file,1n).write(Uint8Array.of(43));
assert.deepEqual([...file.data],[42,43],'replacement storage is respected');
const large={data:new Uint8Array()}, stream=new WriteStream(large,0n);
let allocations=0, previous;
const chunk=new Uint8Array(4096).fill(23);
for(let i=0;i<4096;i++){
 stream.write(chunk);
 if(large.data.buffer!==previous)allocations++;
 previous=large.data.buffer;
}
assert.equal(large.data.length,16*1024*1024);
assert.ok(allocations<=13,`expected geometric growth, got ${allocations} allocations`);
assert.ok(large.data.every(b=>b===23));
console.log('PASS packed runtime: shared writes, input isolation, truncate/sparse writes, geometric growth');
