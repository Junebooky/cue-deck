import test from 'node:test';import assert from 'node:assert/strict';
import {layoutWordTable,wordRunStyle,wordAlignment,wordSections} from '../src/word-original.mjs';
const para=(id,text='')=>({kind:'paragraph',id,text,runs:[]});
const cell=(id,text='',gridSpan=null,vMerge=null)=>({gridSpan,vMerge,blocks:[para(id,text)]});
test('horizontal and vertical merges preserve all empty continuation anchors and physical columns',()=>{
 const table={kind:'table',id:'t',gridColumns:3,rows:[{cells:[cell('a','가사','2','restart'),cell('b','오른쪽')]},{cells:[cell('c','','2','continue'),cell('d','')]},{cells:[cell('e','다음','3')]}]};
 const p=layoutWordTable(table);assert.equal(p.uncertain,false);assert.equal(p.columns,3);assert.equal(p.rows[0][0].colSpan,2);assert.equal(p.rows[0][0].rowSpan,2);assert.deepEqual(p.rows[0][0].continuations.map(b=>b.id),['c']);assert.equal(p.rows[1].length,1);assert.equal(p.rows[1][0].cell.blocks[0].id,'d');assert.equal(p.rows[2][0].colSpan,3);
});
test('ambiguous, orphaned or nonempty continuation is never silently hidden',()=>{
 for(const rows of [[{cells:[cell('a','가사',null,'restart')]},{cells:[cell('b','다른 가사',null,'continue')]}],[{cells:[cell('a','',null,'continue')]}],[{cells:[cell('a','가사','2','restart')]},{cells:[cell('b','',null,'continue')]}]]){
 const p=layoutWordTable({rows});assert.equal(p.uncertain,true);assert.equal(p.rows.flat().filter(e=>e.cell).length,rows.flatMap(r=>r.cells).length);assert.ok(p.rows.flat().every(e=>e.rowSpan===1));
 }
});
test('omitted grid positions and whole tables retain source structure across viewer sections',()=>{
 const table={kind:'table',id:'t',gridColumns:3,rows:[{gridBefore:'1',gridAfter:'1',cells:[cell('b','가사')]}]};
 const p=layoutWordTable(table);assert.equal(p.uncertain,false);assert.deepEqual(p.rows[0].map(e=>[e.start,e.colSpan,!!e.gap]),[[0,1,true],[1,1,false],[2,1,true]]);
 assert.deepEqual(wordSections([para('a'),table,para('c')],1).map(s=>s.map(b=>b.id)),[['a'],['t'],['c']]);
});
test('only known RGB and supported formats are projected; no theme color guessed',()=>{
 assert.deepEqual(wordRunStyle({bold:true,italic:true,underline:true,color:'FF0000',sizePt:22}),{fontWeight:700,fontStyle:'italic',textDecoration:'underline',color:'#FF0000',fontSize:'2em'});
 assert.equal(wordRunStyle({color:'FF0000',themeColor:'accent1'}).color,undefined);assert.equal(wordRunStyle({color:'url(x)'}).color,undefined);assert.equal(wordAlignment('center'),'center');
});
