import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverRules,classifyEvidence,saveProfile,readProfiles,PROFILE_KEY} from '../src/script-profile.mjs';
const row=(id,text,format={})=>({id,text,runs:[{text,format}]});
test('detects only observed patterns and does not silently assign suggestions',()=>{
 const rows=[row('a','1930년 경성'),row('b','NAR. 어둠'),row('c','가사',{bold:true}),row('d','일반 문장')];
 assert.deepEqual(discoverRules(rows).map(r=>r.id),['bold','nar','before-nar']);
 assert.ok(classifyEvidence(rows,{}).every(r=>r.kind==='review'));
 assert.deepEqual(classifyEvidence(rows,{bold:'lyric',nar:'nar','before-nar':'review'}).map(r=>r.kind),['review','nar','lyric','review']);
});
test('conflicting and unconfirmed rules remain review-only; OCR rows never classify',()=>{
 const rows=[row('a','NAR. 장면',{bold:true}),{...row('b','[가사]'),ocrRequired:true}];
 assert.equal(classifyEvidence(rows,{bold:'lyric',nar:'nar'})[0].reason,'conflict');
 assert.equal(classifyEvidence(rows,{bold:'lyric'})[0].kind,'review');
 assert.equal(classifyEvidence(rows,{'song-marker':'lyric'})[1].reason,'ocr-required');
});
test('profiles persist per explicit name and reject unknown mappings',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 saveProfile(storage,'작품 A',{bold:'lyric',random:'lyric'});saveProfile(storage,'작품 B',{bold:'dialogue'});
 assert.deepEqual(readProfiles(storage).map(x=>x.mapping),[{bold:'lyric'},{bold:'dialogue'}]);
 saveProfile(storage,'작품 A',{bold:'review'});assert.equal(readProfiles(storage).length,2);
 store.set(PROFILE_KEY,'invalid');assert.deepEqual(readProfiles(storage),[]);
});
