import test from 'node:test';
import assert from 'node:assert/strict';
import {mappingQueue,filterMappingSteps,nextMappingUnit,restoreMappingCursor,readMappingCursor,writeMappingCursor} from '../src/studio-map-navigation.mjs';
const mapping={binding:{sourceSha256:'s',deckSha256:'d'},blocks:[{blockId:'a',status:'confirmed'},{blockId:'b',status:'ambiguous'},{blockId:'c',status:'unlinked'},{blockId:'d',status:'not-found'},{blockId:'e',status:'short-text'}],steps:[{frameId:'1',blockIds:['a','b']},{frameId:'2',blockIds:['b','c']},{frameId:'3',blockIds:['d']},{frameId:null,blockIds:['e']}]};
test('queue deduplicates shared blocks and excludes reader-only holds; unlinked counts as decided',()=>{
 assert.deepEqual(mappingQueue(mapping).map(x=>[x.blockId,x.done]),[['a',true],['b',false],['c',true],['d',false]]);
 assert.deepEqual(filterMappingSteps(mapping,'pending').map(s=>s.frameId),['1','2','3']);assert.deepEqual(filterMappingSteps(mapping,'done').map(s=>s.frameId),['1','2']);
});
test('next wraps once, skips confirmed and unlinked, and stops at completion',()=>{
 assert.equal(nextMappingUnit(mapping,'1','b').blockId,'d');assert.equal(nextMappingUnit(mapping,'3','d').blockId,'b');
 const all=structuredClone(mapping);all.blocks.forEach(b=>b.status='confirmed');assert.equal(nextMappingUnit(all,'1','a'),null);
});
test('explicit history entry overrides restored cursor, stale cursor falls back to pending',()=>{
 assert.deepEqual(restoreMappingCursor(mapping,{frameId:'2',blockId:'c',auto:false},'3'),{frameId:'3',blockId:'d',auto:false});
 assert.deepEqual(restoreMappingCursor(mapping,{frameId:'2',blockId:'c',auto:false},null),{frameId:'2',blockId:'c',auto:false});
 assert.equal(restoreMappingCursor(mapping,{frameId:'missing'},null).blockId,'b');
});
test('local cursor is bound to source and deck, handles blocked storage without throwing',()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},cursor={frameId:'2',blockId:'c',auto:false};
 assert.equal(writeMappingCursor(storage,mapping.binding,cursor),true);assert.deepEqual(readMappingCursor(storage,mapping.binding),cursor);
 assert.equal(readMappingCursor(storage,{...mapping.binding,deckSha256:'new'}),null);
 const bad={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};assert.equal(readMappingCursor(bad,mapping.binding),null);assert.equal(writeMappingCursor(bad,mapping.binding,cursor),false);
});
