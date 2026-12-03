import {validateAnalysisResult} from './analysis-protocol.mjs';
import {retainDecisions} from './analysis-flow.mjs';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const actors=a=>(a.parts??[]).filter(p=>p.role==='caption').map(p=>p.actor??'');
const ranges=a=>(a.parts??[]).map(p=>[p.start,p.end,p.role]);
const reasons=a=>[a.reason??null,...(a.parts??[]).filter(p=>p.reason).map(p=>[p.start,p.end,p.reason])];
export const diffLabels={kind:'문장 유형',voice:'가창 방식',actors:'배우',ranges:'가사·원문 범위',reason:'판단 근거'};
export function cleanComparisonMeta(meta,request){
 const ids=new Set(request.rows.map(r=>r.id));
 if(meta==null)return {replacementCount:0,manualRowIds:[]};
 if(!Number.isSafeInteger(meta.replacementCount)||meta.replacementCount<0||!Array.isArray(meta.manualRowIds)||new Set(meta.manualRowIds).size!==meta.manualRowIds.length||meta.manualRowIds.some(id=>!ids.has(id)))throw Error('AI 변경 기록 형식 오류');
 return {replacementCount:meta.replacementCount,manualRowIds:[...meta.manualRowIds]};
}
export function comparisonRows(request,confirmed,baseline,response,meta,issues=[],decisions=[]){
 const current=validateAnalysisResult(request,confirmed,response).assignments;
 const clean=cleanComparisonMeta(meta,request),manual=new Set(clean.manualRowIds);
 const old=baseline?validateAnalysisResult(request,confirmed,baseline.initial.response).assignments:null;
 const changed=old?current.flatMap((a,i)=>{
  const b=old[i],fields=[];
  if(a.kind!==b.kind)fields.push('kind');
  if(a.voiceMode!==b.voiceMode)fields.push('voice');
  if(!eq(actors(a),actors(b)))fields.push('actors');
  if(!eq(ranges(a),ranges(b)))fields.push('ranges');
  if(!eq(reasons(a),reasons(b)))fields.push('reason');
  return fields.length?[{rowId:a.id,fields,before:b,after:a,direct:manual.has(a.id)}]:[];
 }):[];
 const valid=retainDecisions(issues,decisions),byId=new Map(issues.map(i=>[i.id,i]));
 return {available:!!old,total:current.length,changed,fieldCounts:Object.fromEntries(Object.keys(diffLabels).map(k=>[k,changed.filter(c=>c.fields.includes(k)).length])),replacementCount:clean.replacementCount,directRows:clean.manualRowIds.length,approvals:valid.map(d=>({id:d.id,detail:byId.get(d.id).detail,rowIds:byId.get(d.id).rowIds??[],mode:d.mode??null})),pending:issues.length-valid.length};
}
