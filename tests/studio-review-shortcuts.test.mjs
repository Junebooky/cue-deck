import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewShortcut,nextReviewIssue} from '../src/studio-review-shortcuts.mjs';
const event=(key,extra={})=>({key,target:{closest:()=>null},...extra});
test('scoped shortcuts ignore modifiers, IME, repeat, disabled and editing',()=>{
 assert.equal(reviewShortcut(event('ArrowRight')),'next');assert.equal(reviewShortcut(event('N')),'pending');assert.equal(reviewShortcut(event('E')),'edit');assert.equal(reviewShortcut(event('c')),'compare');
 for(const x of [{repeat:true},{isComposing:true},{keyCode:229},{nativeEvent:{isComposing:true}},{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true},{defaultPrevented:true}])assert.equal(reviewShortcut(event('n',x)),null);
 assert.equal(reviewShortcut(event('n'),{enabled:false}),null);assert.equal(reviewShortcut(event('n'),{editing:true}),null);
});
test('native controls keep their own keys; Enter only confirms on permitted surface',()=>{
 const field={closest:s=>s.includes('input')?{}:null},button={closest:s=>s.startsWith('button,')?{}:null};
 assert.equal(reviewShortcut(event('e',{target:field})),null);assert.equal(reviewShortcut(event('Enter',{target:button}),{allowEnter:true}),null);assert.equal(reviewShortcut(event('Enter')),null);assert.equal(reviewShortcut(event('Enter'),{allowEnter:true}),'confirm');
 assert.equal(reviewShortcut(event('Escape'),{editing:true,canEscape:true}),'escape');assert.equal(reviewShortcut(event('Escape')),null);
 const combo={closest:s=>s.includes('aria-expanded')?{}:null};assert.equal(reviewShortcut(event('Escape',{target:combo}),{canEscape:true}),null);
});
test('issue navigation clamps within filter or wraps explicitly for pending',()=>{
 const items=[{id:'a'},{id:'b'},{id:'c'}];assert.equal(nextReviewIssue(items,'a',-1).id,'a');assert.equal(nextReviewIssue(items,'c',1).id,'c');assert.equal(nextReviewIssue(items,'c',1,true).id,'a');assert.equal(nextReviewIssue(items,'missing',1).id,'a');assert.equal(nextReviewIssue([],'a',1),null);
});
