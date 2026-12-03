import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveReview,reviewStats,approveReview} from '../src/script-review.mjs';
const rows=[{id:'a',text:'원문 가사'},{id:'b',text:'대사'},{id:'c',text:'  '}];
const assignments=[{id:'a',kind:'lyric',reason:'profile-match'},{id:'b',kind:'review',reason:'conflict'}];
test('manual review preserves source and covers all IDs including blank rows',()=>{
 const before=JSON.stringify(rows),items=resolveReview(rows,assignments,{b:'dialogue'});
 assert.deepEqual(items.map(i=>i.kind),['lyric','dialogue','blank']);
 assert.equal(items[1].origin,'manual');assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(reviewStats(items),{total:2,pending:0,ocr:0,resolved:2,canApprove:true});
 assert.equal(approveReview(rows,assignments,{b:'dialogue'}).status,'classification-approved');
});
test('unresolved and OCR-required evidence cannot be approved or bypassed',()=>{
 assert.throws(()=>approveReview(rows,assignments,{}));
 const ocr=[{id:'o',text:'[OCR]',ocrRequired:true}];
 assert.equal(resolveReview(ocr,[],{o:'lyric'})[0].reason,'ocr-required');
 assert.throws(()=>approveReview(ocr,[],{o:'lyric'}));
 assert.throws(()=>approveReview([{id:'x',text:' '}],[],{}));
});
test('unknown values do not override classifications; duplicate IDs fail closed',()=>{
 assert.equal(resolveReview(rows,assignments,{b:'unknown'})[1].kind,'review');
 assert.throws(()=>resolveReview([rows[0],rows[0]],[],{}));
 assert.throws(()=>resolveReview(rows,[assignments[0],assignments[0]],{}));
});
