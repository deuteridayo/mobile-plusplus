// Only inject a PCH when the source starts with precisely the same headers.
// Leading macros/conditionals/other declarations use ordinary compilation.
export const profiles = [
  {name:'bits-acl',headers:['bits/stdc++.h','atcoder/all']},
  {name:'iostream',headers:['iostream']},
  {name:'bits',headers:['bits/stdc++.h']},
  {name:'cpp23',headers:['expected','print','ranges','vector']}
];
export const prefixSource = profile => profile.headers.map(h=>`#include <${h}>\n`).join('');
export function selectPch(source, availableNames) {
  // Line splicing happens before comment processing in C++; leave it to Clang.
  if (/\\\r?\n/.test(source)) return undefined;
  let rest=source; const headers=[];
  while(rest.length) {
    const trivia=/^(?:\s+|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)/.exec(rest);
    if(trivia){rest=rest.slice(trivia[0].length);continue;}
    const include=/^#[ \t]*include[ \t]*<([^>\n]+)>[ \t]*(?=\r?\n|\/\/|\/\*|$)/.exec(rest);
    if(!include)break;
    headers.push(include[1]);rest=rest.slice(include[0].length);
  }
  return profiles.find(p=>(!availableNames || availableNames.has(p.name)) && p.headers.every((h,i)=>headers[i]===h));
}
