import { Worker } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const worker = new Worker(new URL('./test-worker.mjs', import.meta.url));
function run(source, stdin = '') {
 return new Promise((resolve, reject) => {
  const messages = []; const timer = setTimeout(() => { cleanup(); reject(new Error('Compiler test timeout')); }, 90000);
  const cleanup = () => { clearTimeout(timer); worker.off('message', onMessage); worker.off('error', reject); };
  function onMessage(message) { messages.push(message); if (['done','error'].includes(message.type)) { cleanup(); resolve({ ...message, messages, stdout:messages.filter(x=>x.type==='output' && x.stage==='running').map(x=>x.text).join(''), diagnostics:messages.filter(x=>x.type==='output' && x.stage!=='running').map(x=>x.text).join('') }); } }
  worker.on('message', onMessage); worker.once('error', reject); worker.postMessage({type:'run',source,stdin});
 });
}
try {
 let r = await run('#include <iostream>\nint main(){std::cout << "Hello, WebAssembly!\\n";}');
 assert.equal(r.type, 'done', JSON.stringify(r)); assert.equal(r.stdout,'Hello, WebAssembly!\n'); assert.equal(r.exitCode,0); assert.ok(r.wasmBytes>8); assert.ok(r.messages.some(m=>m.type==='asset' && m.name==='iostream.pch')); console.log('PASS iostream → real WASM → stdout');
 r = await run('#include <vector>\n#include <numeric>\n#include <iostream>\nint main(){std::vector<int> v{1,2,3,4,5};std::cout<<std::accumulate(v.begin(),v.end(),0);}');
 assert.equal(r.stdout,'15'); console.log('PASS libc++ vector / numeric');
 r = await run('#include <iostream>\n#include <string>\nint main(){std::string s;std::getline(std::cin,s);std::cout<<"こんにちは "<<s;}', '世界🌏\n');
 assert.equal(r.stdout,'こんにちは 世界🌏'); console.log('PASS UTF-8 source / stdin / stdout');
 r = await run('int main() { this is broken; }');
 assert.equal(r.type,'error'); assert.equal(r.stage,'compiling'); assert.match(r.diagnostics,/main.cpp.*error/); console.log('PASS compile error and source location');
 r = await run('extern int missing(); int main(){return missing();}');
 assert.equal(r.type,'error'); assert.equal(r.stage,'linking'); console.log('PASS link error');
 r = await run('int main(){return 7;}'); assert.equal(r.exitCode,7); console.log('PASS nonzero exit status');
 r = await run('int main(){__builtin_trap();}'); assert.equal(r.type,'error'); assert.equal(r.stage,'running'); console.log('PASS runtime trap');
 r = await run('#include <iostream>\nint main(){std::cout<<42;}'); assert.equal(r.stdout,'42'); console.log('PASS fresh filesystem / successful retry after errors');
 for (const [name, expected] of [['cpp23','C++23 3 202302\n'],['acl','ACL v1.6 + bits OK\n']]) {
  r = await run(await readFile(new URL(`./fixtures/${name}.cpp`,import.meta.url),'utf8'));
  assert.equal(r.type,'done',JSON.stringify({...r,messages:r.messages.filter(m=>m.type!=='binary')}));
  assert.equal(r.exitCode,0,r.stdout); assert.equal(r.stdout,expected);
  assert.ok(r.messages.some(m=>m.type==='asset' && m.name===(name==='acl'?'bits-acl.pch':'cpp23.pch')));
  console.log(`PASS ${name}: compile + link + execute`);
 }
 r = await run('#include <bits/stdc++.h>\nint main(){std::vector<int> a{3,1,2};std::sort(a.begin(),a.end());std::cout<<a[0];}');
 assert.equal(r.stdout,'1'); assert.ok(r.messages.some(m=>m.type==='asset' && m.name==='bits.pch'));
  console.log('PASS standalone bits PCH');
  r = await run(await readFile(new URL('./fixtures/boost.cpp', import.meta.url), 'utf8'));
  assert.equal(r.type, 'done', r.diagnostics || JSON.stringify(r));
  assert.equal(r.stdout, '1_88\n340282366920938463463374607431768211456\n5/6 boost\n');
  assert.ok(r.messages.filter(m => m.type === 'asset' && m.name.startsWith('boost-headers-')).length > 1);
  console.log('PASS Boost 1.88 multiprecision, rational and string algorithms with bits PCH');
  r = await run('#include <boost/multiprecision/cpp_int.hpp>\n#include <iostream>\nint main(){boost::multiprecision::cpp_int n=1; n<<=100; std::cout<<n;}');
  assert.equal(r.type, 'done', r.diagnostics || JSON.stringify(r));
  assert.equal(r.stdout, '1267650600228229401496703205376');
  console.log('PASS Boost without PCH');
  r = await run('#include <boost/rational.hpp>\nint main(){boost::rational<int> r(1,0); return r.numerator();}');
  assert.equal(r.type, 'error', JSON.stringify(r));
  assert.equal(r.stage, 'running', r.diagnostics);
  console.log('PASS Boost exception path aborts at runtime instead of failing to link');
 r = await run(await readFile(new URL('./fixtures/large-template.cpp',import.meta.url),'utf8'),'1\n2 1\n1 2\n');
 assert.equal(r.type,'done',r.diagnostics); assert.equal(r.exitCode,0); assert.equal(r.stdout,'');
 console.log(`PASS reported template with 160 MB global array (${r.buildElapsed.toFixed(0)}ms build)`);
 r = await run('#include <iostream>\nlong long a[20000001]; int main(){std::cout<<a[0]<<" "<<a[20000000]; a[20000000]=42; std::cout<<" "<<a[20000000];}');
 assert.equal(r.type,'done',r.diagnostics); assert.equal(r.stdout,'0 0 42');
 console.log('PASS large array zero initialization and last-element writes');
 const inputProgram = '#include <iostream>\nint main(){static int count=0;int n;std::cin>>n;std::cout<<n+ ++count;}';
 r = await run(inputProgram,'4'); assert.equal(r.stdout,'5'); assert.equal(r.cacheHit,false);
 r = await run(inputProgram,'9'); assert.equal(r.stdout,'10'); assert.equal(r.cacheHit,true);
 assert.ok(!r.messages.some(m=>m.type==='stage' && m.stage==='compiling'));
 console.log(`PASS unchanged code skips compiler; new stdin and fresh memory (${r.elapsed.toFixed(1)}ms)`);
 r = await run(inputProgram.replace('n+ ++count','n+10'),'9');
 assert.equal(r.stdout,'19'); assert.equal(r.cacheHit,false);
 console.log('PASS source edits invalidate WASM cache');
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Infinite-loop test never reached execution')),90000);
  const listen = m => {if(m.type==='stage' && m.stage==='running'){clearTimeout(timer);worker.off('message',listen);setTimeout(async()=>{await worker.terminate();console.log('PASS worker termination interrupts infinite C++ loop');resolve();},100);}};
  worker.on('message',listen); worker.postMessage({type:'run',source:'int main(){volatile int x=0;while(true){x=1;}}',stdin:''});
 });
} finally { await worker.terminate(); }
