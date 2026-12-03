import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceMapRecord,nextSourceMapRecord,updateMapDecision,mappingPreview,manualMapChoice} from '../src/studio-map-review.mjs';
const binding={sourceSha256:'a',deckSha256:'b',evidenceSha256:'c',sourceType:'docx'};
const mapping={binding,blocks:[{blockId:'b1'},{blockId:'b2'}]};
test('save one separate record and reject stale generations, never reuse decisions on another binding',()=>{
 const review=updateMapDecision(mapping,null,{blockId:'b1',action:'unlinked',reason:'checked'});
 const saved=nextSourceMapRecord(null,review,0);assert.equal(saved.generation,1);assert.deepEqual(sourceMapRecord(saved,binding).review,review);
 assert.equal(sourceMapRecord(saved,{...binding,deckSha256:'new'}).review,null);assert.equal(sourceMapRecord(saved,{...binding,deckSha256:'new'}).differentBinding,true);
 assert.throws(()=>nextSourceMapRecord(saved,review,0));
 assert.throws(()=>updateMapDecision({...mapping,binding:{...binding,deckSha256:'new'}},review,review.decisions[0]));
});
test('replace a decision by exact block identity and preserve other decisions',()=>{
 const first=updateMapDecision(mapping,null,{blockId:'b1',action:'unlinked',reason:'first'});
 const second=updateMapDecision(mapping,first,{blockId:'b2',action:'unlinked',reason:'second'});
 const third=updateMapDecision(mapping,second,{blockId:'b1',action:'unlinked',reason:'third'});
 assert.equal(third.decisions.length,2);assert.equal(third.decisions.find(d=>d.blockId==='b1').reason,'third');assert.equal(first.decisions[0].reason,'first');
 assert.throws(()=>updateMapDecision(mapping,third,{blockId:'unknown'}));
});
test('manual whole-row target and candidate preview preserve offsets without confirming anything',()=>{
 const row={id:'r1',location:'p.2',text:'가사'};
 const candidate=manualMapChoice(row);assert.deepEqual(candidate.refs,[{rowId:'r1',start:0,end:2}]);
 assert.deepEqual(mappingPreview('b1',candidate,3),{key:'reference:b1',revision:3,refs:candidate.refs,rowIds:['r1'],locations:['p.2']});
 assert.equal(manualMapChoice({...row,ocrRequired:true}),null);assert.equal(manualMapChoice({...row,text:' '}),null);assert.equal(mappingPreview('b1',null),null);
});
