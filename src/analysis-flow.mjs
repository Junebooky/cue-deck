import {validateAnalysisResult} from './analysis-protocol.mjs';
import {analysisReviewItems} from './analysis-compiler.mjs';
import {sourceActorPrefix} from './studio-cast.mjs';
export const MAX_RESPONSE_BYTES=30*1024*1024;
export async function readAnalysisFile(file){
 if(!file||file.size>MAX_RESPONSE_BYTES)throw Error('30 MB 이하 JSON 파일을 선택하세요.');
 try{return JSON.parse(await file.text())}catch{throw Error('올바른 JSON 파일을 선택하세요.')}
}
export function makeReviewRecord(request,decisions){
 return {sourceSha256:request.sourceSha256,masterRulesVersion:request.masterRulesVersion,decisions};
}
export function retainDecisions(issues,decisions){
 return decisions.filter(d=>issues.some(i=>i.id===d.id&&i.signature===d.signature&&!i.blocking&&(!i.modes||i.modes.includes(d.mode))));
}
export function replaceAssignment(evidence,request,confirmed,response,assignment,decisions){
 if(!request.rows.some(r=>r.id===assignment.id))throw Error('원본 문단을 찾을 수 없습니다.');
 const next={...response,assignments:response.assignments.map(a=>a.id===assignment.id?assignment:a)};
 validateAnalysisResult(request,confirmed,next);
 const issues=analysisReviewItems(evidence,confirmed,next).issues;
 return {response:next,decisions:retainDecisions(issues,decisions)};
}
export function correctionDraft(row,previous,kind){
 if(!['lyric','place'].includes(kind))return {id:row.id,kind,...(kind==='review'?{reason:'사용자 확인 필요'}:{})};
 if(previous.kind===kind&&previous.parts?.length)return {id:row.id,kind,parts:previous.parts.map(p=>({...p})),...(kind==='lyric'?{voiceMode:previous.voiceMode??'solo'}:{})};
 const prefix=kind==='lyric'?sourceActorPrefix(row.text):null;
 const start=prefix?row.text.length-prefix.text.length:0;
 const parts=[...(start?[{start:0,end:start,role:'speaker',reason:'화자 표기'}]:[]),{start,end:row.text.length,role:'caption',...(kind==='lyric'?{actor:prefix?.actor??''}:{})}];
 return {id:row.id,kind,parts,...(kind==='lyric'?{voiceMode:'solo'}:{})};
}
export function downloadAnalysis(value,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
