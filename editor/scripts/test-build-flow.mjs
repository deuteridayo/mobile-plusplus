import { Worker } from 'node:worker_threads';
import assert from 'node:assert/strict';

const worker = new Worker(new URL('./test-worker.mjs', import.meta.url));
const allMessages = [];
worker.on('message', message => allMessages.push(message));
function request(command) {
 return new Promise((resolve, reject) => {
  const messages = [];
  const cleanup = () => { clearTimeout(timer); worker.off('message', onMessage); worker.off('error', onError); };
  const onError = error => { cleanup(); reject(error); };
  const timer = setTimeout(() => onError(new Error('Build flow test timeout')), 90000);
  function onMessage(message) {
   messages.push(message);
   if (!['ready','done','error'].includes(message.type)) return;
   cleanup();
   resolve({...message, messages, stdout:messages.filter(m=>m.type==='output' && m.stage==='running').map(m=>m.text).join('')});
  }
  worker.on('message', onMessage); worker.once('error', onError); worker.postMessage(command);
 });
}
const source = '#include <iostream>\n#include <string>\nint count=0; int main(){std::string s;if(!std::getline(std::cin,s))s="EOF";std::cout<<++count<<":"<<s;}';
try {
 let r = await request({type:'compile',buildId:1,source});
 assert.equal(r.type,'ready'); assert.equal(r.buildId,1); assert.ok(r.wasmBytes>8); assert.ok(r.buildElapsed>0);
 assert.ok(r.messages.some(m=>m.type==='binary'));
 await new Promise(resolve=>setTimeout(resolve,100));
 assert.ok(!allMessages.some(m=>m.type==='done' || (m.type==='stage' && m.stage==='running')));
 console.log('PASS build waits for input without executing');
 for (const [stdin,expected] of [['世界🌏\n','1:世界🌏'],['new input\n','1:new input'],['','1:EOF']]) {
  r = await request({type:'execute',buildId:1,stdin});
  assert.equal(r.type,'done'); assert.equal(r.stdout,expected); assert.equal(r.exitCode,0);
  assert.ok(!r.messages.some(m=>m.type==='asset' || (m.type==='stage' && ['loading','compiling','linking'].includes(m.stage))));
 }
 console.log('PASS repeated execution: new UTF-8 input, empty EOF, fresh memory, no compiler work');
 r = await request({type:'execute',buildId:999,stdin:''}); assert.equal(r.type,'error');
 r = await request({type:'execute',buildId:1,stdin:'still valid'}); assert.equal(r.stdout,'1:still valid');
 console.log('PASS stale build IDs rejected');
 r = await request({type:'compile',buildId:2,source:'int main(){broken syntax;}'});
 assert.equal(r.type,'error'); assert.equal(r.stage,'compiling');
 r = await request({type:'execute',buildId:1,stdin:''}); assert.equal(r.type,'error');
 console.log('PASS failed build cannot run an older executable');
 r = await request({type:'compile',buildId:3,source}); assert.equal(r.type,'ready'); assert.equal(r.cacheHit,true);
 r = await request({type:'execute',buildId:3,stdin:'retry'}); assert.equal(r.stdout,'1:retry');
 console.log('PASS rebuild reuses unchanged code and accepts a new build ID');
 r = await request({type:'compile',buildId:4,source:'int main(){__builtin_trap();}'}); assert.equal(r.type,'ready');
 for(let i=0;i<2;i++) {
  r = await request({type:'execute',buildId:4,stdin:''}); assert.equal(r.type,'error'); assert.equal(r.stage,'running');
 }
 console.log('PASS runtime failure can be retried without rebuilding');
} finally { await worker.terminate(); }
