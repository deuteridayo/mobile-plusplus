import assert from 'node:assert/strict';
import { containEditorSwipe } from '../lib/contain-editor-swipe.ts';
const scroller = Object.assign(new EventTarget(),{scrollTop:0,scrollHeight:300,clientHeight:300,scrollLeft:0,scrollWidth:200,clientWidth:200});
const cleanup = containEditorSwipe(scroller);
function touch(type,x,y) {
 const event = new Event(type,{cancelable:true});
 Object.defineProperty(event,'touches',{value:type==='touchend'?[]:[{clientX:x,clientY:y}]});
 scroller.dispatchEvent(event);
 return event.defaultPrevented;
}
function swipe(x,y) { assert.equal(touch('touchstart',100,100),false); return touch('touchmove',x,y); }
assert.equal(swipe(100,60),true);
assert.equal(swipe(100,140),true);
assert.equal(swipe(60,100),true);
assert.equal(swipe(140,100),true);
assert.equal(touch('touchend',100,100),false);
scroller.scrollHeight=900;
assert.equal(swipe(100,60),false); // scroll into long code
assert.equal(swipe(100,140),true); // outward drag at top
scroller.scrollTop=300;
assert.equal(swipe(100,60),false);
assert.equal(swipe(100,140),false);
scroller.scrollTop=600;
assert.equal(swipe(100,60),true); // outward drag at EOF
assert.equal(touch('touchmove',100,100),false); // reverse without lifting
assert.equal(swipe(100,140),false);
cleanup(); assert.equal(swipe(60,100),false);
console.log('PASS short document, horizontal drags, long document scrolling, edges, reversal, taps and cleanup');
