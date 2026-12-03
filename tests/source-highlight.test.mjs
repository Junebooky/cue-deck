import test from 'node:test';import assert from 'node:assert/strict';
import {sourceHighlightRanges,highlightedWordRuns,pdfHighlightRects,pdfHighlightIncomplete} from '../src/source-highlight.mjs';
test('Word exact ranges preserve styled runs, punctuation, whitespace and UTF-16 boundaries',()=>{
 const b={id:'a',text:'지수: 너를 기억해, 😀',runs:[{text:'지수: ',format:{}},{text:'너를 ',format:{bold:true}},{text:'기억해, 😀',format:{color:'FF0000'}}]};
 const t={rowIds:['a'],refs:[{rowId:'a',start:4,end:10}]};
 const out=highlightedWordRuns(b,t);assert.deepEqual(out.map(r=>r.segments.map(s=>s.text).join('')),b.runs.map(r=>r.text));assert.equal(out.flatMap(r=>r.segments).filter(s=>s.highlight).map(s=>s.text).join(''),'너를 기억해');assert.equal(out[2].format.color,'FF0000');
 assert.deepEqual(sourceHighlightRanges(b.text,'a',{rowIds:['a'],refs:[{rowId:'a',start:b.text.length-1,end:b.text.length}]}),[]);
 assert.deepEqual(sourceHighlightRanges(b.text,'a',null),[]);assert.deepEqual(sourceHighlightRanges(b.text,'other',t),[]);
});
test('multiple lanes, overlapping ranges and row-only issues are handled without widening exact ranges',()=>{
 const t={rowIds:['a','b'],refs:[{rowId:'a',start:0,end:2},{rowId:'a',start:1,end:3},{rowId:'a',start:4,end:5},{rowId:'b',start:1,end:2}]};
 assert.deepEqual(sourceHighlightRanges('가나다라마','a',t),[{start:0,end:3},{start:4,end:5}]);assert.deepEqual(sourceHighlightRanges('가나','b',t),[{start:1,end:2}]);assert.deepEqual(sourceHighlightRanges('가나','a',{rowIds:['a'],refs:[]}),[{start:0,end:2}]);
});
test('PDF rectangles scale and clip without guessing unavailable positions',()=>{
 const boxes=[{rowId:'a',itemId:'i',start:0,end:2,x:10,y:20,width:30,height:8},{rowId:'a',itemId:'j',start:2,end:3,x:-3,y:95,width:8,height:10}];
 const rects=pdfHighlightRects(boxes,2,200,200);assert.deepEqual(rects.map(r=>[r.left,r.top,r.width,r.height]),[[20,40,60,16],[0,190,10,10]]);
 const rows=[{id:'a',text:'가나다',pageRef:{number:1}}],t={rowIds:['a'],refs:[{rowId:'a',start:0,end:3}]};
 assert.equal(pdfHighlightIncomplete(rows,1,t,boxes),false);assert.equal(pdfHighlightIncomplete(rows,1,t,boxes.slice(0,1)),true);assert.equal(pdfHighlightIncomplete(rows,2,t,[]),false);
});
