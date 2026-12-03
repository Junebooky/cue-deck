import test from 'node:test';
import assert from 'node:assert/strict';
import {documentType,pdfPageEvidence,pdfLines,evidenceRows} from '../src/document-evidence.mjs';
test('file signature is checked independently of extension',()=>{
 assert.equal(documentType('x.pdf',new TextEncoder().encode('%PDF-1.7')),'pdf');
 assert.equal(documentType('x.DOCX',new Uint8Array([80,75,3,4])),'docx');
 assert.throws(()=>documentType('x.pdf',new Uint8Array([80,75,3,4])));
});
test('PDF evidence retains order and coordinates, never invents formatting',()=>{
 const p=pdfPageEvidence(2,{width:600,height:800,rotation:0},{styles:{f:{fontFamily:'serif'}},items:[{str:'가사 ',fontName:'f',transform:[1,0,0,1,10,20],hasEOL:false},{str:'대사',hasEOL:true}]});
 assert.equal(p.items[0].fontSizeHint,1);assert.equal(p.items[0].bold,null);assert.equal(p.items[0].color,null);assert.deepEqual(p.items[0].transform,[1,0,0,1,10,20]);assert.equal(pdfLines(p)[0].text,'가사 대사');assert.equal(p.needsOCR,false);
 const empty=pdfPageEvidence(3,{width:1,height:1},{styles:{},items:[]});assert.equal(empty.needsOCR,true);assert.match(evidenceRows({type:'pdf',pages:[empty]})[0].text,/OCR/);
});
test('Word nested table evidence preserves order and exact paragraph text',()=>{
 const paragraph=(id,text)=>({kind:'paragraph',id,text,runs:[{text}]});
 const doc={type:'docx',blocks:[paragraph('a','  가사 '),{kind:'table',rows:[{cells:[{blocks:[paragraph('b','왼쪽')]},{blocks:[paragraph('c','오른쪽')]}]}]},paragraph('d','끝')]};
 assert.deepEqual(evidenceRows(doc).map(r=>r.text),['  가사 ','왼쪽','오른쪽','끝']);
});

test('analysis evidence retains table identity and native PDF item positions',()=>{
 const para=(id,text)=>({kind:'paragraph',id,text,runs:[]});
 const rows=evidenceRows({type:'docx',blocks:[{kind:'table',id:'t',rows:[{cells:[{blocks:[para('l','왼쪽')]},{blocks:[para('r','오른쪽')],gridSpan:'2'}]}]}]});
 assert.deepEqual(rows.map(r=>r.tablePath[0]),[{tableId:'t',row:0,cell:0,gridSpan:null,vMerge:null},{tableId:'t',row:0,cell:1,gridSpan:'2',vMerge:null}]);
 const p=pdfPageEvidence(1,{width:600,height:800,rotation:0},{styles:{},items:[{str:'가사',transform:[1,0,0,1,10,20],hasEOL:true}]});
 assert.deepEqual(evidenceRows({type:'pdf',pages:[p]})[0].pdfItems[0].transform,[1,0,0,1,10,20]);
});
