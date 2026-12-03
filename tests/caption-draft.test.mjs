import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCaptionDraft,initialCueDraft,cueProblems,previewDraftFrames} from '../src/caption-draft.mjs';
import {buildReaderSteps} from '../src/reader-steps.mjs';
const rows=[{id:'a',text:'1930년 경성',location:'1',runs:[]},{id:'b',text:'지수: 한 줄\n두 줄\n세 줄',location:'2',runs:[]},{id:'c',text:'대사',location:'3',runs:[]},{id:'d',text:'NAR. 설명',location:'4',runs:[]}];
const approval={status:'classification-approved',assignments:['place','lyric','dialogue','nar'].map((kind,i)=>({id:rows[i].id,kind}))};
const drafts={a:{text:rows[0].text,confirmed:true},b:{actor:'지수',text:'한 줄\n두 줄\n세 줄',mode:'solo',confirmed:true}};
const args={rows,approval,drafts,title:'작품',productionId:'test'};
test('source exactness, two-line default and read-only BLACK holds',()=>{
 const result=buildCaptionDraft(args);assert.deepEqual(result.problems,[]);const d=result.deck;
 assert.deepEqual(d.frames.map(f=>f.kind),['place','solo','solo']);assert.deepEqual(d.frames[1].columns[0].lines,['한 줄','두 줄']);assert.deepEqual(d.frames[2].columns[0].lines,['세 줄']);
 assert.deepEqual(d.blocks.map(b=>b.text),rows.map(r=>r.text));assert.deepEqual(buildReaderSteps(d).steps.map(s=>s.kind),['cue','cue','cue','hold','hold']);
});
test('unconfirmed, invented text, and ambiguous voice mode block output',()=>{
 assert.equal(initialCueDraft(rows[1],'lyric').mode,'pending');
 assert.equal(buildCaptionDraft({...args,drafts:{...drafts,b:{...drafts.b,confirmed:false}}}).deck,null);
 assert.equal(buildCaptionDraft({...args,drafts:{...drafts,b:{...drafts.b,text:'없는 문장'}}}).deck,null);
 assert.throws(()=>buildCaptionDraft({...args,approval:{status:'draft'}}));
});
test('explicit two-lane ranges preserve text and reject overlaps',()=>{
 const r={id:'x',text:'왼쪽 가사\n오른쪽 가사',location:'x',runs:[]};
 const d={actor:'A',actor2:'B',text:'왼쪽 가사',text2:'오른쪽 가사',mode:'overlap',confirmed:true};
 const output=buildCaptionDraft({...args,rows:[r],approval:{status:'classification-approved',assignments:[{id:'x',kind:'lyric'}]},drafts:{x:d}}).deck;
 assert.equal(output.frames[0].kind,'overlap');assert.deepEqual(output.frames[0].columns.map(c=>c.lines),[['왼쪽 가사'],['오른쪽 가사']]);
 assert.ok(cueProblems({...r,kind:'lyric'},{...d,text2:'가사'}).length);
});

test('editing preview and compiled audience frames share the exact line splitting',()=>{const row={...rows[1],kind:'lyric'};const preview=previewDraftFrames(row,drafts.b);const compiled=buildCaptionDraft(args).deck.frames.slice(1).map(({kind,columns})=>({kind,columns}));assert.deepEqual(preview,compiled);});
