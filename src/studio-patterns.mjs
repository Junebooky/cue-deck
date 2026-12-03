import {rules as localRules,choices} from './script-profile.mjs';
import {MASTER_RULES_VERSION} from './master-rules.mjs';
export const PATTERN_VERSION=1;
const local=id=>localRules.find(r=>r.id===id).test;
const meaningful=r=>!r.ocrRequired&&r.text.trim();
const runs=r=>(r.runs??[]).filter(x=>x.text.trim());
const allRuns=(r,p)=>runs(r).length>0&&runs(r).every(p);
const color=(r,values)=>allRuns(r,x=>!x.format?.themeColor&&values.includes(x.format?.color?.toUpperCase()));
// Only directly supported evidence; unknown bold is not regular, PDF is not Word.
export const PATTERNS=Object.freeze([
 {id:'bold',label:'굵은 글씨',word:true,test:local('bold')},
 {id:'regular',label:'명시적으로 굵지 않은 글씨',word:true,test:r=>allRuns(r,x=>x.format?.bold===false)},
 {id:'red',label:'빨간 글씨',word:true,test:local('red')},
 {id:'blue',label:'파란 글씨',word:true,test:r=>color(r,['0000FF','0070C0','4472C4'])},
 {id:'nar',label:'NAR 표기',test:local('nar')},
 {id:'before-nar',label:'NAR 바로 위 문단',word:true,test:(r,i,rows)=>!!r.sequenceGroup&&r.sequenceGroup===rows[i+1]?.sequenceGroup&&!r.tablePath&&!rows[i+1]?.tablePath&&local('before-nar')(r,i,rows)},
 ...['parentheses','song-marker','place-marker','dialogue-marker'].map(id=>({id,label:localRules.find(r=>r.id===id).label,test:local(id)}))
]);
export function observedPatterns(rows,sourceType){
 return PATTERNS.flatMap(p=>{
  if(p.word&&sourceType!=='docx')return [];
  const ids=rows.filter((r,i)=>meaningful(r)&&p.test(r,i,rows)).map(r=>r.id);
  return ids.length?[{id:p.id,label:p.label,rowIds:ids,exampleRowIds:ids.slice(0,3),count:ids.length}]:[];
 });
}
export function patternEvidence(request){return new Map(observedPatterns(request.rows,request.sourceType).map(p=>[p.id,p]))}
export function cleanProfile(value){
 if(!value||typeof value.name!=='string'||!value.name.trim()||value.name.length>100||!Number.isSafeInteger(value.revision)||value.revision<1||!['docx','pdf'].includes(value.sourceType)||value.patternVersion!==PATTERN_VERSION||value.masterRulesVersion!==MASTER_RULES_VERSION)return null;
 const known=new Set(PATTERNS.map(p=>p.id));
 return {name:value.name.trim(),revision:value.revision,sourceType:value.sourceType,patternVersion:PATTERN_VERSION,masterRulesVersion:MASTER_RULES_VERSION,mapping:Object.fromEntries(Object.entries(value.mapping??{}).filter(([id,k])=>known.has(id)&&choices.includes(k)&&k!=='review'))};
}
export function profileHints(request,profile){
 const clean=cleanProfile(profile);if(!clean||clean.sourceType!==request.sourceType)return [];
 return observedPatterns(request.rows,request.sourceType).filter(p=>clean.mapping[p.id]).map(p=>({patternId:p.id,kind:clean.mapping[p.id],count:p.count,exampleRowIds:p.exampleRowIds}));
}
export function suggestAnswers(request,questions,profile){
 const hints=new Map(profileHints(request,profile).map(h=>[h.patternId,h.kind]));
 return Object.fromEntries(questions.filter(q=>q.patternId&&hints.has(q.patternId)&&q.options.includes(hints.get(q.patternId))).map(q=>[q.id,hints.get(q.patternId)]));
}
export function updateProfile(request,confirmed,name,prior){
 const clean=cleanProfile(prior),title=name.trim();
 if(!title||title.length>100)throw Error('작품 이름을 확인하세요.');
 const evidence=patternEvidence(request),answers=new Map(confirmed.answers.map(a=>[a.id,a.kind]));
 const mapping=clean?.sourceType===request.sourceType?{...clean.mapping}:{};
 let count=0;
 for(const q of confirmed.questions){
  if(!q.patternId||!evidence.has(q.patternId))continue;
  const kind=answers.get(q.id);if(!choices.includes(kind))continue;
  count++;if(kind==='review')delete mapping[q.patternId];else mapping[q.patternId]=kind;
 }
 if(!count)return null;
 return {name:title,revision:(clean?.revision??0)+1,sourceType:request.sourceType,patternVersion:PATTERN_VERSION,masterRulesVersion:MASTER_RULES_VERSION,mapping};
}
