import {Worker} from 'node:worker_threads';
import {readFile} from 'node:fs/promises';
const worker=new Worker(new URL('./test-worker.mjs',import.meta.url));
function run(label,source){return new Promise((resolve,reject)=>{
 const t=performance.now(),stages={};let diagnostics='';
 const timer=setTimeout(()=>{cleanup();reject(new Error('benchmark timeout'));},120000);
 const cleanup=()=>{clearTimeout(timer);worker.off('message',listen);worker.off('error',fail);};
 const fail=error=>{cleanup();reject(error);};
 const listen=m=>{
  if(m.type==='stage')stages[m.stage]=performance.now()-t;
  if(m.type==='output' && m.stage!=='running')diagnostics+=m.text;
  if(m.type==='error')fail(new Error(`${m.message}\n${diagnostics}`));
  if(m.type==='done'){
   cleanup();const ms=x=>Math.round(x);
   const result={label,load:ms((stages.compiling??stages.running)-stages.loading),compile:ms((stages.linking??0)-(stages.compiling??0)),link:ms(stages.linking?stages.running-stages.linking:0),total:ms(m.elapsed),cacheHit:m.cacheHit};
   console.log(JSON.stringify(result));resolve(result);
  }
 };
 worker.on('message',listen);worker.once('error',fail);worker.postMessage({type:'run',source,stdin:'0\n'});
});}
try{
 const cases=[['iostream','#include <iostream>\nint main(){std::cout<<42;}']];
 cases.push(['acl-dsu','#include <bits/stdc++.h>\n#include <atcoder/all>\nint main(){atcoder::dsu d(3);d.merge(0,1);std::cout<<d.same(0,1);}']);
 for(const name of ['cpp23','acl','large-template'])cases.push([name,await readFile(new URL(`./fixtures/${name}.cpp`,import.meta.url),'utf8')]);
 for(const[name,original]of cases){
  const source=(process.argv.includes('--baseline')?'#define MOBILE_BENCH_NO_PCH 1\n':'')+original;
  await run(`${name} first`,source);
  await run(`${name} edit`,source+'\n// edit');
  await run(`${name} rerun`,source+'\n// edit');
 }
}finally{await worker.terminate();}
