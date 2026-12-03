import {buildAnalysisRequest,validateAnalysisResult} from './analysis-protocol.mjs';
import {analysisReviewItems,compileAnalysis} from './analysis-compiler.mjs';
import {compareBenchmark,summarizeBenchmark} from './studio-benchmark.mjs';
import {sha256Bytes} from './studio-original.mjs';

const fail=m=>{throw Error(m)};
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const fingerprint=v=>sha256Bytes(new TextEncoder().encode(JSON.stringify(canonical(v))));
const count=(items,key)=>{const result=Object.create(null);for(const item of items){const k=key(item);result[k]=(result[k]??0)+1}return result};
const metrics=a=>({rows:a.request.rows.length,assignments:count(a.validated.assignments,x=>x.kind),issues:a.issues.length,blocking:a.issues.filter(x=>x.blocking).length,issueKinds:count(a.issues,x=>x.code)});

// Source only. Never accepts a reference show, edit history or comparison report.
export async function prepareTrial(evidence){
 const request=buildAnalysisRequest(evidence);
 return {request,manifest:{artifactType:'cue-deck-trial-manifest',schemaVersion:1,requestSha256:await fingerprint(request),sourceSha256:request.sourceSha256,masterRulesVersion:request.masterRulesVersion}};
}
// An immutable-by-convention local checkpoint; the digest detects changed
// content, not malicious replacement or actual blindness of an AI session.
export async function freezeTrial(evidence,answers,response){
 const {manifest,request}=await prepareTrial(evidence);
 validateAnalysisResult(request,answers,response);
 const a=analysisReviewItems(evidence,answers,response);
 const initial={answers:structuredClone(answers),response:structuredClone(response)};
 return {artifactType:'cue-deck-trial-initial',schemaVersion:1,manifest,initial,initialSha256:await fingerprint(initial),initialMetrics:metrics(a)};
}
export async function verifyFrozen(evidence,frozen){
 if(frozen?.artifactType!=='cue-deck-trial-initial'||frozen.schemaVersion!==1||!frozen.initial)fail('AI 초안 기록이 필요합니다.');
 const check=await freezeTrial(evidence,frozen.initial.answers,frozen.initial.response);
 if(await fingerprint(check.manifest)!==await fingerprint(frozen.manifest)||check.initialSha256!==frozen.initialSha256||await fingerprint(check.initialMetrics)!==await fingerprint(frozen.initialMetrics))fail('원본·제작 규칙 또는 AI 초안 기록이 변경되었습니다.');
 return check;
}
export async function evaluateTrial(evidence,frozen,final,{reference=null,title='AI 검수용',productionId='studio-trial',revision='trial-1'}={}){
 const initial=await verifyFrozen(evidence,frozen),start=initial.initial;
 if(final?.artifactType!=='cue-deck-trial-final'||final.schemaVersion!==1||final.initialSha256!==initial.initialSha256||!final.response)fail('AI 초안에 연결된 최종 검수 기록이 필요합니다.');
 // Keep confirmed writer rules fixed for this trial. A different answer set
 // requires a new initial checkpoint, not silent reclassification of baseline.
 const before=analysisReviewItems(evidence,start.answers,start.response),after=analysisReviewItems(evidence,start.answers,final.response);
 const old=new Map(before.validated.assignments.map(a=>[a.id,a]));
 const changed=[];
 for(const a of after.validated.assignments){
  const b=old.get(a.id);
  if(await fingerprint(b)!==await fingerprint(a))changed.push({rowId:a.id,classificationChanged:b.kind!==a.kind,voiceModeChanged:b.voiceMode!==a.voiceMode,partsChanged:JSON.stringify(b.parts??null)!==JSON.stringify(a.parts??null)});
 }
 const output=compileAnalysis(evidence,start.answers,final.response,{review:final.review,title,productionId,revision});
 const pending=output.issues??[],pendingIds=new Set(pending.map(x=>x.id));
 const approved=after.issues.filter(i=>!pendingIds.has(i.id)&&!i.blocking).length;
 const report={artifactType:'cue-deck-trial-report',schemaVersion:1,manifest:initial.manifest,initialSha256:initial.initialSha256,initial:metrics(before),final:metrics(after),workload:{changedRows:changed.length,changedClassificationRows:changed.filter(x=>x.classificationChanged).length,changedVoiceRows:changed.filter(x=>x.voiceModeChanged).length,changedPartRows:changed.filter(x=>x.partsChanged).length,changed,approvedIssues:approved,pendingIssues:pending.length,pendingIssueKinds:count(pending,x=>x.code)},status:output.status,candidate:output.deck?summarizeBenchmark(output.deck):null,coverageAudit:output.audit??null,comparison:output.deck&&reference?compareBenchmark(reference,output.deck):null,notes:['Source-only request does not contain the reference. A local checkpoint cannot prove a fresh or blind model session.','Correction rows and accepted issues are workload proxies, not elapsed time or click counts.','Compiler coverage proves declared source ranges, not semantic classification or actual timing.','Reference comparison is descriptive; operator edits, deletions and source revision differences are not AI errors. No automatic activation or overwrite.']};
 return {report,deck:output.deck};
}
