// Exercise the UI controller without a browser or downloading the compiler.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const root = resolve(import.meta.dirname, '..');
const fields = 'source,editorDocument,stdin,setStdin,saveError,screen,stage,buildStep,buildInfo,events,stdout,diagnostics,notice,assetLabel,result,wasm,canExecute,editor,busy,setSource,startBuild,execute,returnToEditor,terminate';
function harness(baseline, saved = null, storageKey = 'mobile-cpp-draft-v1', legacySaved = null, download = {bytes: 0}) {
  let cursor = 0, dirty = false, nextTimer = 1;
  const slots = [], effects = [], timers = new Map(), workers = [], calls = [], storage = new Map();
  if (saved !== null) storage.set(storageKey, saved);
  if (legacySaved !== null) storage.set('pocket-cpp-draft-v1', legacySaved);
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], value => {
        const next = typeof value === 'function' ? value(slots[index]) : value;
        if (!Object.is(next, slots[index])) { slots[index] = next; dirty = true; }
      }];
    },
    useRef(value) {
      const index = cursor++;
      return slots[index] ??= {current:value};
    },
    useEffect(fn, deps) {
      const index = cursor++, old = slots[index];
      if (!old || deps.some((d,i) => !Object.is(d, old.deps[i]))) {
        effects.push(() => { old?.cleanup?.(); slots[index] = {deps,cleanup:fn()}; });
      }
    },
  };
  class Worker {
    constructor(url, options) { calls.push(['worker',url,options]); workers.push(this); }
    postMessage(message) { calls.push(['post',message]); }
    terminate() { calls.push(['terminate']); }
  }
  const classes = new Set();
  const context = vm.createContext({
    Worker, WebAssembly, HTMLElement:class {}, performance:{now:()=>1000},
    document:{activeElement:null,documentElement:{classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),remove:k=>classes.delete(k)}}},
    window:{scrollTo:options=>calls.push(['scroll',options])},
    localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
    setTimeout:(fn,ms)=>{const id=nextTimer++;timers.set(id,{fn,ms});return id;},
    clearTimeout:id=>timers.delete(id),
  });
  const modules = new Map();
  function load(file) {
    if (modules.has(file)) return modules.get(file);
    let source = readFileSync(file,'utf8');
    if (file === baseline) {
      // The pre-refactor page embeds the controller before its JSX return.
      source = source.slice(0,source.indexOf(' return <main')) + ` return {${fields}}; }`;
    }
    const output = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
    const loaded = {exports:{}};
    const require = spec => {
      if (spec === 'react') return react;
      if (spec === '@/lib/download-estimate') return {estimateCompilerDownload: async () => { if (download.error) throw download.error; return download.bytes; }};
      if (spec.startsWith('@/components') || spec === 'lucide-react') return {};
      const target = spec.startsWith('@/') ? resolve(root,spec.slice(2)) : resolve(dirname(file),spec);
      return load(target + '.ts');
    };
    vm.runInContext(`(function(require,module,exports){${output}\n})`,context)(require,loaded,loaded.exports);
    modules.set(file,loaded.exports);
    return loaded.exports;
  }
  const controller = baseline ? load(baseline).default : load(resolve(root,'hooks/use-workspace.ts')).useWorkspace;
  let state;
  function render() {
    let attempts = 0;
    do {
      assert.ok(++attempts < 20,'render must settle'); dirty = false; cursor = 0;
      state = controller();
      effects.splice(0).forEach(effect=>effect());
    } while (dirty);
    return state;
  }
  render();
  return {
    render, get state(){return state;}, calls, workers, storage, timers,
    async act(fn){await fn(state);return render();},
    message(data, worker=workers.at(-1)){worker.onmessage({data});return render();},
    tick(ms){for(const [id,t] of Array.from(timers))if(t.ms===ms){timers.delete(id);t.fn();}return render();},
    snapshot(){return JSON.parse(JSON.stringify({state:Object.fromEntries(Object.entries(state).filter(([k,v])=>typeof v!=='function'&&k!=='editor')),calls,storage:[...storage],timers:[...timers.values()].map(t=>t.ms),classes:[...classes]}));},
    close(){slots.forEach(slot=>slot?.cleanup?.());},
  };
}

async function scenario(baseline, saved) {
  const h = harness(baseline,saved), snapshots = [];
  const record = () => snapshots.push(h.snapshot());
  record(); h.tick(350); record();
  await h.act(s=>s.setSource('')); await h.act(s=>s.startBuild());
  assert.equal(h.workers.length,0); record();
  await h.act(s=>s.setSource('x'.repeat(200001))); await h.act(s=>s.startBuild());
  assert.equal(h.workers.length,0); record();
  await h.act(async s=>{s.editor.current={getSource:()=> 'int main(){}'};await Promise.all([s.startBuild(),s.startBuild()]);});
  assert.equal(h.workers.length,1); assert.equal(h.state.screen,'run'); record();
  h.message({type:'asset',name:'headers.json',cached:true,bytes:1048576});
  h.message({type:'stage',stage:'compiling'});
  h.message({type:'output',stage:'compiling',text:'warning\n'}); record();
  await h.act(s=>s.setStdin('hello'));
  h.message({type:'ready',buildId:1,cacheHit:false,buildElapsed:100,wasmBytes:8});
  assert.equal(h.state.canExecute,true); record();
  await h.act(s=>s.execute()); h.message({type:'output',stage:'running',text:'hello\n'});
  h.message({type:'done',exitCode:0,elapsed:120,runElapsed:20,wasmBytes:8});
  assert.equal(h.state.stdout,'hello\n'); record();
  await h.act(s=>s.execute()); h.message({type:'error',stage:'running',message:'trap'});
  assert.equal(h.state.canExecute,true); record();
  await h.act(s=>s.execute()); h.tick(5000);
  assert.equal(h.state.stage,'stopped'); record();
  const stale=h.workers[0];
  await h.act(s=>s.returnToEditor()); await h.act(s=>s.startBuild());
  h.message({type:'output',stage:'running',text:'STALE'},stale);
  assert.equal(h.state.stdout,''); record();
  h.message({type:'error',stage:'compiling',message:'syntax'});
  assert.equal(h.state.canExecute,false); record();
  await h.act(s=>s.startBuild()); h.tick(240000);
  assert.equal(h.state.stage,'stopped'); record();
  await h.act(s=>s.startBuild()); await h.act(s=>s.returnToEditor());
  assert.equal(h.state.screen,'editor'); record();
  h.close(); assert.equal(h.timers.size,0); record();
  return snapshots;
}
const baseline=process.env.MOBILE_BASELINE_PAGE;
for(const saved of [null,JSON.stringify({source:'restored',stdin:'42'}),'bad json']) {
  const actual=await scenario(undefined,saved);
  if(baseline)assert.deepEqual(actual,await scenario(baseline,saved));
}
console.log('PASS draft restore/save, input validation, duplicate build guard, build/run/retry, stale messages, timeouts and cleanup');
if(baseline)console.log('PASS all controller states and side effects match the pre-refactor page');

// Verify old drafts migrate once, and a newer draft takes priority.
const legacyKey = 'pocket-cpp-draft-v1';
const currentKey = 'mobile-cpp-draft-v1';
const migrated = harness(undefined, JSON.stringify({source:'legacy code',stdin:'legacy input'}), legacyKey);
assert.equal(migrated.state.source, 'legacy code');
assert.equal(migrated.state.stdin, 'legacy input');
migrated.tick(350);
assert.deepEqual(JSON.parse(migrated.storage.get(currentKey)), {source:'legacy code',stdin:'legacy input'});
assert.equal(migrated.storage.has(legacyKey), false);
migrated.close();
const current = harness(undefined, JSON.stringify({source:'current code',stdin:'new input'}), currentKey, JSON.stringify({source:'older code',stdin:''}));
assert.equal(current.state.source, 'current code');
current.tick(350);
assert.equal(JSON.parse(current.storage.get(currentKey)).source, 'current code');
assert.equal(current.storage.has(legacyKey), false);
current.close();
console.log('PASS legacy draft migration and current draft preservation');

// Consent must gate Worker construction and compile messages, including shortcuts.
const download = {bytes: 10485760};
const h = harness(undefined, null, undefined, null, download);
let pending = h.state.startBuild();
await new Promise(setImmediate); h.render();
assert.equal(h.state.downloadBytes, 10485760);
assert.equal(h.state.checkingDownload, true);
assert.equal(h.workers.length, 0);
await h.act(s => s.startBuild()); // Duplicate while the dialog is open.
await h.act(s => s.respondToDownload(false));
await pending; h.render();
assert.equal(h.workers.length, 0);
assert.equal(h.state.checkingDownload, false);
assert.equal(h.state.downloadBytes, null);
pending = h.state.startBuild();
await new Promise(setImmediate); h.render();
await h.act(s => s.respondToDownload(true));
await pending; h.render();
assert.equal(h.workers.length, 1);
assert.equal(h.calls.filter(c => c[0] === 'post' && c[1].type === 'compile').length, 1);
h.message({type:'ready',buildId:1,wasmBytes:8});
await h.act(s => s.returnToEditor());
download.bytes = 0; // Persisted cache: a future visit needs no consent flag.
await h.act(s => s.startBuild());
assert.equal(h.state.downloadBytes, null);
assert.equal(h.calls.filter(c => c[0] === 'post').length, 2);
h.message({type:'ready',buildId:3,wasmBytes:8});
await h.act(s => s.returnToEditor());
download.bytes = 10485760; // Eviction or a new PCH requires fresh consent.
pending = h.state.startBuild();
await new Promise(setImmediate); h.render();
assert.equal(h.state.downloadBytes, 10485760);
await h.act(s => s.returnToEditor());
await pending; h.render();
assert.equal(h.calls.filter(c => c[0] === 'post').length, 2);
download.error = new Error('offline');
await h.act(s => s.startBuild());
assert.match(h.state.notice, /容量を確認できません/);
assert.equal(h.calls.filter(c => c[0] === 'post').length, 2);
delete download.error;
pending = h.state.startBuild();
await new Promise(setImmediate); h.render();
h.close(); await pending;
assert.equal(h.calls.filter(c => c[0] === 'post').length, 2);
console.log('PASS explicit consent, cancel, duplicate guard, cached retry, eviction, stale preflight, fetch failure and unmount');
