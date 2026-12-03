import {validatePackage} from './model.mjs';
import {effectiveFrame} from './universal-cue.mjs';
import {buildReaderSteps} from './reader-steps.mjs';
import {auditOperatorEdits,sourceDifferenceStatus} from './studio-operator-audit.mjs';

const count=(items,key)=>{const result={};for(const item of items){const k=key(item);result[k]=(result[k]??0)+1}return result};
const strict=f=>JSON.stringify([f.kind,f.columns.map(c=>[c.actor,c.lines]),f.kind==='image'?f.image:null]);
const textKey=f=>JSON.stringify([f.kind==='place'?'place':'lyric',f.columns.map(c=>c.lines.join(''))]);
const visible=f=>['solo','overlap','place'].includes(f.kind);
const project=d=>d.frames.map((f,i)=>({...effectiveFrame(f),position:i+1}));
const normalize=s=>s.normalize('NFC').replace(/[\s\u0000-\u001f\u007f-\u009f\u200b-\u200d\u2060\uFEFF,.]/gu,'');
const describe=f=>({id:f.id,position:f.position,kind:f.kind});
export function summarizeBenchmark(deck){
 const d=validatePackage(deck),frames=project(d),reader=buildReaderSteps(d).steps,blocks=new Map(d.blocks.map(b=>[b.id,b]));
 return {title:d.title,productionId:d.productionId,revision:d.revision,scenes:d.scenes.length,blocks:d.blocks.length,frames:frames.length,frameKinds:count(frames,f=>f.kind),blockKinds:count(d.blocks,b=>b.kind),readerHolds:count(reader.filter(s=>s.kind==='hold'),s=>blocks.get(s.blockId).kind),visibleFrames:frames.filter(visible).length,visibleLines:frames.filter(visible).reduce((n,f)=>n+f.columns.flatMap(c=>c.lines).filter(l=>l.trim()).length,0)};
}
// Order-aware exact matching with an explicit size limit. Repeated phrases are
// aligned monotonically, not claimed to be the same source identity.
function align(before,after,key){
 const n=before.length,m=after.length,w=m+1;
 if((n+1)*w>4_000_000)throw Error('비교 범위가 너무 큽니다. 막 또는 장면별로 분리하세요.');
 const a=before.map(key),b=after.map(key),dp=new Uint32Array((n+1)*w);
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i*w+j]=a[i]===b[j]?1+dp[(i+1)*w+j+1]:Math.max(dp[(i+1)*w+j],dp[i*w+j+1]);
 const matches=[],missing=[],extra=[];let i=0,j=0;
 while(i<n&&j<m){if(a[i]===b[j]){matches.push([i++,j++]);continue}if(dp[(i+1)*w+j]>=dp[i*w+j+1])missing.push(i++);else extra.push(j++)}
 while(i<n)missing.push(i++);while(j<m)extra.push(j++);
 return {matched:matches.length,referenceUnmatched:missing.map(i=>describe(before[i])),candidateUnmatched:extra.map(j=>describe(after[j])),matches};
}
const stripMatches=({matches,...rest})=>rest;
export function compareBenchmark(reference,candidate){
 const a=validatePackage(reference),b=validatePackage(candidate),old=project(a),next=project(b),v1=old.filter(visible),v2=next.filter(visible);
 const strictVisible=align(v1,v2,strict),content=align(v1,v2,textKey),all=align(old,next,strict);
 const layoutOrActorDifferences=content.matches.filter(([i,j])=>strict(v1[i])!==strict(v2[j])).map(([i,j])=>({reference:describe(v1[i]),candidate:describe(v2[j]),actorChanged:JSON.stringify(v1[i].columns.map(c=>c.actor))!==JSON.stringify(v2[j].columns.map(c=>c.actor)),lineOrLayoutChanged:JSON.stringify([v1[i].kind,v1[i].columns.map(c=>c.lines)])!==JSON.stringify([v2[j].kind,v2[j].columns.map(c=>c.lines)])}));
 const reader=d=>{const blocks=new Map(d.blocks.map(x=>[x.id,x]));return buildReaderSteps(d).steps.flatMap(s=>{const b=blocks.get(s.blockId),f=s.kind==='cue'?effectiveFrame(d.frames[s.index]):null;return ['dialogue','nar'].includes(b.kind)&&(s.kind==='hold'||f.kind==='black')?[{id:b.id,position:d.blocks.indexOf(b)+1,kind:b.kind,text:b.text,actor:b.actor}]:[]})};
 const blackReader=align(reader(a),reader(b),x=>JSON.stringify([x.kind,x.actor,x.text]));
 const refAudit=auditOperatorEdits(a),candidateAudit=auditOperatorEdits(b);
 const refEdits=new Map(refAudit.cues.map(c=>[c.id,c])),candidateEdits=new Map(candidateAudit.cues.map(c=>[c.id,c]));
 const withEvidence=(entry,map)=>({...entry,operatorEdit:map.get(entry.id)});
 const operatorReview={referenceUnmatched:all.referenceUnmatched.map(e=>withEvidence(e,refEdits)),candidateUnmatched:all.candidateUnmatched.map(e=>withEvidence(e,candidateEdits)),referenceDeleted:refAudit.deleted,candidateDeleted:candidateAudit.deleted};
 return {reference:summarizeBenchmark(a),candidate:summarizeBenchmark(b),sameProductionId:a.productionId===b.productionId,visibleExact:stripMatches(strictVisible),visibleContent:stripMatches(content),allAudienceFrames:stripMatches(all),blackReader:stripMatches(blackReader),layoutOrActorDifferences,operatorReview,notes:['Exact sequence matches are not a semantic accuracy score. Unmatched frames can be revisions, split/merge, moved or edited cues.','Visible content ignores line breaks within a lane but preserves lane order and place/lyric distinction.','Numbered BLACK frames and unnumbered reader holds are counted separately. No automatic overwrite or activation.']};
}
// Presence probe is deliberately weaker than alignment: a repeated phrase may
// match anywhere and extracted text order may be incorrect. Never label absence
// as a proven error or a match as verified timing.
export function probeExtractedText(deck,raw){
 if(typeof raw!=='string'||!raw.trim())throw Error('추출 텍스트가 필요합니다.');
 const d=validatePackage(deck),marked=raw.split(/<PARSED TEXT FOR PAGE: \d+ \/ \d+>/);
 const pages=(marked.length>1?marked.slice(1):raw.split('\f')).map(p=>normalize(p.replaceAll('배포금지｜본 대본의 무단 복제·외부 유출을 금함','')));
 const all=pages.join(''),frames=project(d).filter(visible),byKind={},unmatched=[];
 const audit=auditOperatorEdits(d),byId=new Map(audit.cues.map(c=>[c.id,c]));
 let lines=0,linesFound=0,allLinesFound=0,fullColumnsFound=0,emptyNormalizedLines=0;
 for(const f of frames){
  const columns=f.columns.map(c=>c.lines.flatMap((l,i)=>l.trim()?[{line:i+1,value:normalize(l)}]:[]));
  let frameHit=true;
  for(const [column,items] of columns.entries())for(const {line,value} of items){if(!value){emptyNormalizedLines++;frameHit=false;continue}lines++;if(all.includes(value))linesFound++;else{frameHit=false;const edit=byId.get(f.id);unmatched.push({...describe(f),column:column+1,line,status:sourceDifferenceStatus(edit),operatorEdit:edit})}}
  const full=columns.every(c=>c.length&&c.every(x=>x.value)&&pages.some(p=>p.includes(c.map(x=>x.value).join(''))));
  const group=byKind[f.kind]??={frames:0,allLinesFound:0,fullColumnsFound:0};group.frames++;group.allLinesFound+=Number(frameHit);group.fullColumnsFound+=Number(full);
  allLinesFound+=Number(frameHit);fullColumnsFound+=Number(full);
 }
 return {pageSegments:pages.length,visibleFrames:frames.length,lines,linesFound,linesUnmatched:lines-linesFound,emptyNormalizedLines,allLinesFound,fullColumnsFound,byKind,unmatched,reviewCounts:count(unmatched,x=>x.status),operatorAudit:audit,notes:['Whitespace, ASCII commas and periods, control characters and the known watermark are ignored.','Line presence is anywhere in extracted text; column presence requires contiguous normalized text within a single page segment. Neither verifies speaker, timing or source order.','Missing text may result from revision differences or extraction artifacts. Operator-edited means relevant cue-level history, not verified line-level approval; no discrepancy is a structural error by itself.']};
}
