import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceActorPrefix,sourceCast} from '../src/studio-cast.mjs';
test('source cast uses labelled lyrics and dialogue, excludes narrator and location',()=>{
 const rows=[{id:'a',kind:'lyric',text:'[가사] 지수: 가사'},{id:'b',kind:'dialogue',text:'경성\t대사'},{id:'c',kind:'nar',text:'NAR: 내레이션'},{id:'d',kind:'place',text:'장소: 경성'},{id:'e',kind:'lyric',text:'1930: 설명'},{id:'f',kind:'lyric',text:'다시 만나요'}];
 assert.deepEqual(new Set(sourceCast(rows)),new Set(['지수','경성']));
 assert.equal(sourceActorPrefix(rows[0].text).text,'가사');
 assert.equal(sourceActorPrefix('NAR: 설명'),null);assert.equal(sourceActorPrefix('장소: 경성'),null);
 assert.ok(sourceCast(rows,{f:{actor:'합창',confirmed:true}}).includes('합창'));
 assert.ok(!sourceCast(rows,{f:{actor:'미확정',confirmed:false}}).includes('미확정'));
});
