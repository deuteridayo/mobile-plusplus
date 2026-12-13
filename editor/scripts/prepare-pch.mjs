import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runClang} from '@yowasp/clang';
import {profiles,prefixSource} from '../public/toolchain/pch-profiles.js';
const base=new URL('../public/toolchain/clang22/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'));
const headerBytes=Buffer.concat(await Promise.all(manifest.files['headers.json'].map(p=>readFile(new URL(p.file,base)))));
const headers=JSON.parse(headerBytes);
await runClang(null,{}, {fetchProgress:()=>{}});
const requested=process.argv.slice(2);
if(requested.some(name=>!profiles.some(p=>p.name===name)))throw new Error('Unknown PCH profile');
for(const profile of profiles.filter(p=>!requested.length||requested.includes(p.name))){
 const start=performance.now();
 const files=await runClang(['clang++','-std=c++23','-fno-exceptions','-I/mobile/include','-O0','-x','c++-header','prefix.h','-o','prefix.pch'],{'prefix.h':prefixSource(profile),mobile:{include:headers}});
 const bytes=files['prefix.pch'],name=`${profile.name}.pch`,parts=[];
 for(let offset=0,i=0;offset<bytes.length;offset+=12*1024*1024,i++){
  const part=bytes.subarray(offset,offset+12*1024*1024),file=`${name}.${i}.bin`;
  await writeFile(new URL(file,base),part);
  parts.push({file,bytes:part.length,sha256:createHash('sha256').update(part).digest('hex')});
 }
 manifest.files[name]=parts;
 console.log(`PCH ${profile.name}: ${(bytes.length/1048576).toFixed(1)} MiB, ${((performance.now()-start)/1000).toFixed(1)}s`);
}
// Key PCH entries by their actual digest without invalidating existing compiler chunks.
await writeFile(new URL('manifest.json',base),JSON.stringify(manifest,null,2)+'\n');
