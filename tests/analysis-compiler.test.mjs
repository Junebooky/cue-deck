import test from 'node:test';
import assert from 'node:assert/strict';
import {MASTER_RULES_VERSION} from '../src/master-rules.mjs';
import {buildAnalysisRequest,confirmAnalysisAnswers,validateAnalysisResult} from '../src/analysis-protocol.mjs';
import {compileAnalysis,analysisReviewItems,auditGeneratedDeck} from '../src/analysis-compiler.mjs';
import {buildReaderSteps} from '../src/reader-steps.mjs';
const para=(id,text)=>({kind:'paragraph',id,text,runs:[]});
const source={sha256:'a'.repeat(64)};
const evidence=blocks=>({artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source,blocks});
const header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:MASTER_RULES_VERSION,sourceSha256:source.sha256});
const lyric=(id,text,actor='지수')=>({id,kind:'lyric',voiceMode:'solo',parts:[{start:0,end:text.length,role:'caption',actor}]});
const place=(id,text)=>({id,kind:'place',parts:[{start:0,end:text.length,role:'caption'}]});
function fixture(blocks,assignments,questions=[],choices={}){
 const ev=evidence(blocks),request=buildAnalysisRequest(ev),answers=confirmAnalysisAnswers(request,{...header('cue-deck-analysis-questions'),questions},choices),response={...header('cue-deck-analysis-result'),answers:answers.answers,assignments};
 const options={title:'작품',productionId:'test',revision:'1'};
 return {ev,request,answers,response,options,run:review=>compileAnalysis(ev,answers,response,{...options,review})};
}
function approve(f,mode='overlap'){
 const {issues}=analysisReviewItems(f.ev,f.answers,f.response);
 return {...header('review'),decisions:issues.map(i=>({id:i.id,signature:i.signature,approved:true,...(i.modes?{mode}:{})}))};
}
test('automatically groups consecutive solo rows and preserves all original BLACK holds',()=>{
 const f=fixture([para('a','첫 줄'),para('b','둘째 줄'),para('c','대사'),para('d','NAR 설명'),para('e','경성'),para('f','셋째 줄')],[lyric('a','첫 줄'),lyric('b','둘째 줄'),{id:'c',kind:'dialogue'},{id:'d',kind:'nar'},place('e','경성'),lyric('f','셋째 줄')]);
 const out=f.run();assert.equal(out.status,'draft-rehearsal');assert.equal(out.audit.ok,true);
 assert.deepEqual(out.deck.frames.map(x=>x.columns[0].lines),[['첫 줄','둘째 줄'],['경성'],['셋째 줄']]);
 assert.deepEqual(buildReaderSteps(out.deck).steps.map(x=>x.kind),['cue','hold','hold','cue','cue']);
 assert.deepEqual(out.deck.frames[0].sourceBlockIds,['source-a','source-b']);
});
test('human confirmation is bound to exclusions; unresolved and answer conflicts cannot be clicked through',()=>{
 const f=fixture([para('a','지수: 가사,')],[{id:'a',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:4,role:'speaker',reason:'화자'},{start:4,end:6,role:'caption',actor:'지수'},{start:6,end:7,role:'exclude-review',reason:'쉼표 제외'}]}]);
 assert.equal(f.run().status,'review-required');assert.equal(f.run(approve(f)).deck.frames[0].columns[0].lines[0],'가사');
 const stale=approve(f);stale.decisions[0].signature+='x';assert.equal(f.run(stale).deck,null);
 const conflict=fixture([para('a','가사')],[lyric('a','가사')],[{id:'q',pattern:'일반 글씨',prompt:'무엇인가요?',exampleRowIds:['a'],options:['lyric','dialogue','review']}],{q:'dialogue'});
 assert.equal(conflict.run(approve(conflict)).issues[0].code,'answer-conflict');
 const u=fixture([para('a','가사')],[{id:'a',kind:'review',reason:'모호'}]);assert.equal(u.run(approve(u)).deck,null);
});
test('table overlap requires explicit row decision; blank lane collapses, exact identical lyrics collapse only after approval',()=>{
 const t={kind:'table',id:'t',rows:[{cells:[{blocks:[para('a','왼쪽')]},{blocks:[para('b','오른쪽')]}]},{cells:[{blocks:[para('c','혼자')]},{blocks:[para('d','')]}]},{cells:[{blocks:[para('e','함께')]},{blocks:[para('f','함께')]}]}]};
 const f=fixture([t],[lyric('a','왼쪽','A'),lyric('b','오른쪽','B'),lyric('c','혼자','A'),{id:'d',kind:'blank'},lyric('e','함께','A'),lyric('f','함께','B')]);
 assert.equal(f.run().issues.length,3);
 const out=f.run(approve(f));assert.equal(out.audit.ok,true);assert.deepEqual(out.deck.frames.map(x=>x.kind),['overlap','solo','solo']);
 assert.deepEqual(out.deck.blocks[1].sourceCells,['혼자','']);assert.equal(out.deck.frames[2].columns[0].actor,'A / B');assert.equal(out.deck.frames[2].sourceTrace.length,2);
 assert.equal(f.run(approve(f,'sequential')).deck.frames.length,5);
});
test('multiline source and overlapping singers retain all source text and one active lane after other singer ends',()=>{
 const text='첫째\n둘째\n셋째\n다른';
 const f=fixture([para('a',text)],[{id:'a',kind:'lyric',voiceMode:'overlap',parts:[{start:0,end:8,role:'caption',actor:'A'},{start:8,end:9,role:'whitespace'},{start:9,end:11,role:'caption',actor:'B'}]}]);
 // Derive exact boundaries from source, independent of Korean UTF-16 length assumptions.
 f.response.assignments[0].parts=[{start:0,end:text.lastIndexOf('\n'),role:'caption',actor:'A'},{start:text.lastIndexOf('\n'),end:text.lastIndexOf('\n')+1,role:'whitespace'},{start:text.lastIndexOf('\n')+1,end:text.length,role:'caption',actor:'B'}];
 const out=f.run(approve(f));assert.deepEqual(out.deck.frames.map(x=>x.kind),['overlap','solo']);assert.equal(out.audit.ok,true);
 assert.equal(out.deck.blocks[0].text,text);
});
test('independent coverage audit rejects mutated text, missing/duplicate ranges and missing holds',()=>{
 const f=fixture([para('a','첫 줄'),para('b','둘째 줄'),para('c','대사')],[lyric('a','첫 줄'),lyric('b','둘째 줄'),{id:'c',kind:'dialogue'}]);
 const out=f.run(),v=validateAnalysisResult(f.request,f.answers,f.response);
 const check=mutate=>{const d=structuredClone(out.deck);mutate(d);assert.equal(auditGeneratedDeck(f.request,v,d).ok,false)};
 check(d=>d.frames[0].columns[0].lines[0]='새 가사');
 check(d=>{d.frames[0].sourceTrace[0].lines.pop();d.frames[0].columns[0].lines.pop()});
 check(d=>{d.frames[0].sourceTrace[0].lines.push(d.frames[0].sourceTrace[0].lines[0]);d.frames[0].columns[0].lines.push('첫 줄')});
 check(d=>{d.frames[0].sourceTrace[0].lines.reverse();d.frames[0].columns[0].lines.reverse()});
 check(d=>d.blocks.pop());
});

test('exact literal actor labels do not require redundant individual confirmation',()=>{
 const f=fixture([para('a','지수: 가사')],[{id:'a',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:4,role:'speaker',reason:'화자'},{start:4,end:6,role:'caption',actor:'지수'}]}]);
 assert.equal(f.run().status,'draft-rehearsal');assert.equal(f.run().deck.frames[0].columns[0].lines[0],'가사');
 const wrong=structuredClone(f.response);wrong.assignments[0].parts[1].actor='다른 배우';
 assert.equal(compileAnalysis(f.ev,f.answers,wrong,f.options).status,'review-required');
});
