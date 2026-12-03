import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewOverview} from '../src/studio-review-overview.mjs';
const issue=(id,code,blocking=false)=>({id,code,blocking});
const a=issue('a','source-annotation'),b=issue('b','unresolved',true),c=issue('c','pdf-order'),d=issue('d','pdf-layout');
test('counts all pending issues regardless of selected category and counts only current approved issues',()=>{
 const v=reviewOverview([a,b,c,d],[b,c,d],'voice','b');
 assert.equal(v.total,4);assert.equal(v.approved,1);assert.equal(v.pending,3);assert.equal(v.blocking,1);assert.equal(v.selected.id,'d');assert.deepEqual(v.filtered,[d]);
 assert.deepEqual(v.groups.map(g=>g.count),[3,1,1,1,0]);
});
test('empty filter falls back to all, selection remains valid, and corrected issues disappear from denominator',()=>{
 const v=reviewOverview([a,c],[a,c],'correction','c');assert.equal(v.activeFilter,'all');assert.equal(v.selected.id,'c');assert.equal(v.total,2);assert.equal(v.approved,0);
 const done=reviewOverview([a],[],'annotation','a');assert.equal(done.approved,1);assert.equal(done.selected,null);assert.equal(done.activeFilter,'all');
});
test('unknown issue codes remain visible and blocking issues cannot be counted as approved',()=>{
 const x=issue('x','future-code'),v=reviewOverview([b,x],[x],'annotation');assert.equal(v.approved,0);assert.equal(v.selected.id,'x');
});
