import assert from 'node:assert/strict';
import { EditorState, EditorSelection } from '@codemirror/state';
import { selectLineEnd, cursorLineStart } from '@codemirror/commands';
import { prepareNavigation, keepEditorFocused } from '../lib/editor-navigation.ts';

const source='alpha beta\nsecond line';
let focused=true,focuses=0;
const view={
 state:EditorState.create({doc:source,selection:EditorSelection.range(2,5)}),compositionStarted:false,
 dom:{ownerDocument:{}}, contentDOM:{},
 lineBlockAt(position){return this.state.doc.lineAt(position);},
 dispatch(transaction){this.state=this.state.update(transaction).state;},
 get hasFocus(){return focused;},
 focus(){focuses++;focused=true;}
};
view.dispatch=view.dispatch.bind(view);
assert.equal(prepareNavigation(view,true),true);
assert.equal(focused,true);assert.equal(focuses,0);
assert.equal(view.state.selection.main.anchor,2);assert.equal(view.state.selection.main.head,5);
keepEditorFocused(view,()=>selectLineEnd(view));
assert.equal(view.state.selection.main.anchor,2);assert.equal(view.state.selection.main.head,10);
// Releasing/restarting the selection pad preserves the original anchor.
assert.equal(prepareNavigation(view,true),true);assert.equal(view.state.selection.main.anchor,2);
assert.equal(prepareNavigation(view,false),true);
assert.equal(view.state.selection.main.empty,true);assert.equal(view.state.selection.main.head,10);
keepEditorFocused(view,()=>cursorLineStart(view));assert.equal(view.state.selection.main.head,0);
assert.equal(view.state.doc.toString(),source);
focused=false;assert.equal(prepareNavigation(view,false),true);assert.equal(focuses,1);
console.log('PASS selection-pad anchor, movement-pad collapse, retained focus, unchanged source');

view.compositionStarted=true;
const beforeFocus=focuses, beforeState=view.state;
assert.equal(prepareNavigation(view,false),false);
assert.equal(keepEditorFocused(view,()=>{throw new Error('Must not run during IME composition');}),false);
assert.equal(focuses,beforeFocus);assert.equal(view.state,beforeState);
console.log('PASS unfinished IME input is neither refocused nor modified');

// Geometry is supplied by CodeMirror; emulate two displayed rows to exercise
// clamping and caret affinity without requiring a browser layout engine.
const { moveHorizontallyWithinLine }=await import('../lib/editor-navigation.ts');
const { Direction }=await import('@codemirror/view');
const { findClusterBreak }=await import('@codemirror/state');
view.compositionStarted=false;
view.textDirectionAt=()=>Direction.LTR;
let wrap=null;
view.moveToLineBoundary=function(start,forward,includeWrap){
 assert.equal(includeWrap,true);
 const line=this.state.doc.lineAt(start.head);
 let from=line.from,to=line.to;
 if(wrap!==null){
  if(start.head<wrap || (start.head===wrap && start.assoc<0))to=wrap;
  else from=wrap;
 }
 return EditorSelection.cursor(forward?to:from,forward?-1:1);
};
view.moveByChar=function(start,forward){
 return EditorSelection.cursor(findClusterBreak(this.state.doc.toString(),start.head,forward),forward?1:-1);
};
function reset(doc,anchor,head=anchor,assoc=0){
 view.state=EditorState.create({doc,selection:EditorSelection.create([EditorSelection.range(anchor,head,undefined,undefined,assoc)])});
}
function swipe(right,extend=false){for(let i=0;i<20;i++)moveHorizontallyWithinLine(view,right,extend);}
reset('ab\ncd',1);swipe(true);assert.equal(view.state.selection.main.head,2);
// Empty columns past a short line are retained, so reversing the same swipe
// returns to the original logical column instead of consuming extra movement.
swipe(false);assert.equal(view.state.selection.main.head,1);
reset('ab\ncd',4);swipe(false);assert.equal(view.state.selection.main.head,3);
swipe(true);assert.equal(view.state.selection.main.head,5);
reset('ab\n\ncd',3);swipe(false);swipe(true);assert.equal(view.state.selection.main.head,3);
reset('',0);swipe(false);swipe(true);assert.equal(view.state.selection.main.head,0);
reset('a🌏b\nc',1);moveHorizontallyWithinLine(view,true,false);assert.equal(view.state.selection.main.head,3);
swipe(true);assert.equal(view.state.selection.main.head,4);
console.log('PASS both line edges, blank lines, document bounds, and whole emoji movement');
reset('abcd\nef',2);swipe(true,true);assert.equal(view.state.selection.main.anchor,2);assert.equal(view.state.selection.main.head,4);
swipe(false,true);assert.equal(view.state.selection.main.anchor,2);assert.equal(view.state.selection.main.head,2);
assert.equal(view.state.doc.toString(),'abcd\nef');
wrap=3;reset('abcdef',1);swipe(true);assert.equal(view.state.selection.main.head,3);assert.equal(view.state.selection.main.assoc,-1);
reset('abcdef',5);swipe(false,true);assert.equal(view.state.selection.main.head,3);assert.equal(view.state.selection.main.assoc,1);
assert.equal(view.state.selection.main.anchor,5);
swipe(true,true);assert.equal(view.state.selection.main.head,6);
console.log('PASS selection anchors and soft-wrap edges stay on the current displayed row');
