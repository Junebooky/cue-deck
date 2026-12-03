import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {demo} from '../src/demo.mjs';
import {summarizeBenchmark,compareBenchmark,probeExtractedText} from '../src/studio-benchmark.mjs';
test('comparison ignores unrelated cue IDs, but detects actor and line-layout changes without calling them missing lyrics',()=>{
 const before=structuredClone(demo),after=structuredClone(demo);
 const original=after.frames.find(f=>f.kind==='solo');original.columns[0].actor='새 배우';original.id='new-id';
 const report=compareBenchmark(before,after);assert.equal(report.visibleExact.referenceUnmatched.length,1);assert.equal(report.visibleContent.referenceUnmatched.length,0);assert.equal(report.layoutOrActorDifferences[0].actorChanged,true);
 assert.equal(report.blackReader.referenceUnmatched.length,0);
 const copy=structuredClone(demo);copy.frames.forEach((f,i)=>f.id='copy-'+i);assert.equal(compareBenchmark(demo,copy).allAudienceFrames.referenceUnmatched.length,0);
});
test('actual audience text changes and omissions remain unmatched; source probe is presence not accuracy',()=>{
 const d=structuredClone(demo),f=d.frames.find(f=>f.kind==='solo');f.columns[0].lines[0]='전혀 다른 문장';
 const report=compareBenchmark(demo,d);assert.equal(report.visibleContent.referenceUnmatched.length,1);assert.equal(report.visibleContent.candidateUnmatched.length,1);
 const raw=demo.frames.filter(f=>f.kind!=='black').flatMap(f=>f.columns.flatMap(c=>c.lines)).join('\n');
 const probe=probeExtractedText(demo,raw);assert.equal(probe.linesUnmatched,0);assert.ok(probe.linesFound>0);assert.equal(probeExtractedText(demo,'없는 원문').linesFound,0);
});
const real=new URL('../private/decadence-gyeongseong_1130_program.cuedeck.json',import.meta.url);
test('existing production reference can be validated and compared to itself without modifying it',{skip:!existsSync(real)},()=>{
 const d=JSON.parse(readFileSync(real,'utf8')),s=summarizeBenchmark(d),r=compareBenchmark(d,d);
 assert.equal(s.frames,d.frames.length);assert.equal(s.blocks,d.blocks.length);assert.ok(s.visibleFrames>0);assert.equal(r.visibleExact.matched,s.visibleFrames);assert.equal(r.allAudienceFrames.matched,s.frames);assert.equal(r.blackReader.referenceUnmatched.length,0);assert.equal(r.visibleExact.referenceUnmatched.length,0);
});
