import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {demo} from '../src/demo.mjs';
import {recordShowChange,restoreShowChange} from '../src/show-history.mjs';
import {auditOperatorEdits} from '../src/studio-operator-audit.mjs';
import {probeExtractedText,compareBenchmark} from '../src/studio-benchmark.mjs';
const copy=()=>structuredClone(demo);
const raw=demo.frames.flatMap(f=>f.columns.flatMap(c=>c.lines)).join('\n');
const cue=(d,id='c4')=>auditOperatorEdits(d).cues.find(c=>c.id===id);
const change=(before,edit)=>{const after=structuredClone(before);edit(after);return recordShowChange(before,after,'operator edit','2026-01-01T00:00:00Z')};
test('whole empty lane with confirmed removal is protected; ordinary blank rows are not issues',()=>{
 const before=copy();assert.deepEqual(cue(before).blankLanes,[]);
 const after=change(before,d=>{d.frames[3].columns[1].lines=['',''];d.frames[3].operatorEdited=true});
 const snapshot=JSON.stringify(after),c=cue(after);
 assert.equal(c.evidence,'recorded');assert.deepEqual(c.changedFields,['lyrics']);
 assert.deepEqual(c.blankLanes,[{column:2,status:'operator-edited'}]);assert.equal(c.protected,true);
 assert.equal(JSON.stringify(after),snapshot);
 const undone=restoreShowChange(after,'undo');assert.deepEqual(cue(undone).blankLanes,[]);assert.equal(cue(undone).evidence,'none');
 const redone=restoreShowChange(undone,'redo');assert.equal(cue(redone).blankLanes[0].status,'operator-edited');
});
test('unrecorded blank lane and legacy marker are distinguished without guessing',()=>{
 const d=copy();d.frames[3].columns[1].lines=['',''];
 assert.equal(cue(d).blankLanes[0].status,'review');d.frames[3].operatorEdited=true;
 assert.equal(cue(d).blankLanes[0].status,'legacy-edit-unverified');assert.equal(cue(d).protected,true);
});
test('source differences keep raw counts and exact row positions; unrelated edit does not approve content',()=>{
 const before=copy(),after=change(before,d=>{d.frames[2].columns[0].lines[0]='새로운 수정 문구';d.frames[2].operatorEdited=true});
 const p=probeExtractedText(after,raw);assert.equal(p.linesUnmatched,1);assert.equal(p.unmatched[0].status,'operator-edited');assert.equal(p.reviewCounts['operator-edited'],1);
 const legacy=copy();legacy.frames[2].columns[0].lines[0]='없는 문구';legacy.frames[2].operatorEdited=true;
 assert.equal(probeExtractedText(legacy,raw).unmatched[0].status,'legacy-edit-unverified');
 const baseline=copy();baseline.frames[3].columns[1].lines=['','없는 문구'];
 const triggerOnly=change(baseline,d=>{d.frames[3].trigger='새 트리거';d.frames[3].operatorEdited=true});
 const m=probeExtractedText(triggerOnly,raw).unmatched[0];assert.equal(m.status,'review');assert.equal(m.line,2);
 const cmp=compareBenchmark(before,after);assert.ok(cmp.operatorReview.candidateUnmatched.some(x=>x.id==='c3'&&x.operatorEdit.protected));
});
test('net reverted fields and mismatched snapshots are not treated as verified edits',()=>{
 const before=copy(),a=change(before,d=>{d.frames[2].columns[0].lines[0]='변경';d.frames[2].operatorEdited=true});
 const b=change(a,d=>{d.frames[2].columns[0].lines[0]=before.frames[2].columns[0].lines[0]});
 assert.deepEqual(cue(b,'c3').changedFields,[]);
 a.frames[2].columns[0].lines[0]='기록 없는 변경';assert.equal(cue(a,'c3').evidence,'history-conflict');
 assert.equal(probeExtractedText(a,raw).unmatched[0].status,'history-conflict');
});
test('deleted cue is tracked separately; undo and redo preserve deletion evidence',()=>{
 const a=change(copy(),d=>{d.frames.splice(2,1)});
 assert.deepEqual(auditOperatorEdits(a).deleted,[{id:'c3',evidence:'recorded',protected:true,changedFields:['deleted']}]);
 assert.deepEqual(auditOperatorEdits(restoreShowChange(a,'undo')).deleted,[]);
 assert.equal(auditOperatorEdits(restoreShowChange(restoreShowChange(a,'undo'),'redo')).deleted.length,1);
});
test('structural errors and invalid history never pass because of an operator marker',()=>{
 const d=copy();d.frames[2].operatorEdited=true;d.frames[2].blockId='missing';
 assert.throws(()=>auditOperatorEdits(d));
 const h=copy();h.showHistory={version:1,entries:[],undo:[0],redo:[]};assert.throws(()=>auditOperatorEdits(h));
});
const real=new URL('../private/decadence-gyeongseong_1130_program.cuedeck.json',import.meta.url);
test('production reference is read-only and every cue is classified',{skip:!existsSync(real)},()=>{
 const d=JSON.parse(readFileSync(real,'utf8')),before=JSON.stringify(d),report=auditOperatorEdits(d);
 assert.equal(report.cues.length,d.frames.length);assert.equal(JSON.stringify(d),before);
 assert.equal(report.cues.filter(c=>c.evidence==='history-conflict').length,0);
 assert.ok(report.cues.some(c=>c.protected));assert.ok(report.deleted.length>0);
});
