import assert from 'node:assert/strict';
import {selectPch} from '../public/toolchain/pch-profiles.js';
assert.equal(selectPch('// comment\n/* copyright */\n#include <bits/stdc++.h>\nint main(){}')?.name,'bits');
assert.equal(selectPch('#include <bits/stdc++.h>\n#include <atcoder/all>\n')?.name,'bits-acl');
assert.equal(selectPch('#include <bits/stdc++.h>\n#include <atcoder/all>\n',new Set(['bits']))?.name,'bits');
assert.equal(selectPch('#include<iostream> // comment\nint main(){}')?.name,'iostream');
assert.equal(selectPch('#include <expected>\n#include <print>\n#include <ranges>\n#include <vector>\n')?.name,'cpp23');
for(const source of [
 '#define int long long\n#include <bits/stdc++.h>\n',
 '#if 0\n#include <bits/stdc++.h>\n#endif',
 'const char *s="// #include <iostream>";',
 '#include <vector>\n#include <iostream>\n',
 '#include <expected>\n#define CUSTOM 1\n#include <print>\n#include <ranges>\n#include <vector>\n',
 '#include <iostream> garbage\n',
 '#include "iostream"\n'
])assert.equal(selectPch(source),undefined,source);
assert.equal(selectPch('// continued comment' + String.fromCharCode(92) + '\n#include <iostream>\n'),undefined);
console.log('PASS PCH selection preserves macro/conditional/include-order semantics');
