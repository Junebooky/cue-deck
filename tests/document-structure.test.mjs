import test from 'node:test';import assert from 'node:assert/strict';
import {pdfStructure,wordStructure} from '../src/document-structure.mjs';
const row=(id,x,y,index=0)=>({id,text:'가사',pageRef:{number:1,rotation:0},pdfItems:[{text:'가사',transform:[12,0,0,12,x,y],width:30,height:12}]});
test('PDF bands retain original order and distinguish safe candidate from column-major order',()=>{
 const a=row('a',50,500),b=row('b',300,500),c=row('c',50,470),d=row('d',300,470);
 const s=pdfStructure([a,b,c,d]);assert.deepEqual(s.bands.map(b=>b.rowIds),[['a','b'],['c','d']]);assert.ok(s.bands.every(b=>b.overlapCandidate));
 assert.ok(pdfStructure([a,c,b,d]).bands.every(b=>!b.overlapCandidate));assert.equal(pdfStructure([b,a]).bands[0].leftToRight,false);
 assert.equal(pdfStructure([a,row('near',75,500)]).bands.length,0);
});
test('inline gaps are evidence only and unsupported coordinates are skipped',()=>{
 const a=row('a',50,500);a.pdfItems.push(row('b',300,500).pdfItems[0]);assert.equal(pdfStructure([a]).inline.length,1);
 a.pageRef.rotation=90;assert.equal(pdfStructure([a]).inline.length,0);
});
test('Word structure preserves nested table paths, omitted grid positions and repeated paragraphs in one cell',()=>{
 const p={tableId:'t',row:0,cell:0,gridSpan:'2',vMerge:'restart',gridColumns:3,gridBefore:'1'};
 const s=wordStructure([{id:'a',tablePath:[p]},{id:'b',tablePath:[p]},{id:'c',tablePath:[p,{tableId:'nested',row:0,cell:0}]}]);assert.deepEqual(s.tables[0].rows[0].cells[0].rowIds,['a','b','c']);assert.equal(s.tables[0].rows[0].gridBefore,'1');assert.equal(s.tables[1].id,'nested');
});
