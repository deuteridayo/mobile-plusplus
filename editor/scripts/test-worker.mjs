import { parentPort } from 'node:worker_threads';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
const cache = new Map();
globalThis.caches = {open:async()=>({match:async p=>cache.get(p)?.clone(),put:async(p,r)=>cache.set(p,r.clone()),delete:async p=>cache.delete(p)})};
globalThis.fetch = async input => {
 const url = new URL(input);
 try {return new Response(await readFile(url),{headers:{'content-type':url.pathname.endsWith('.wasm')?'application/wasm':'application/octet-stream'}});}
 catch {return new Response('Not found',{status:404});}
};
globalThis.self = globalThis;
globalThis.postMessage = message => parentPort.postMessage(message);
if(process.env.MOBILE_TEST_HTTP === '1') {
 Object.defineProperty(globalThis,'crypto',{value:{getRandomValues:webcrypto.getRandomValues.bind(webcrypto)},configurable:true});
 delete globalThis.caches;
}
await import('../public/compiler.worker.js');
parentPort.on('message',data=>self.onmessage({data}));
