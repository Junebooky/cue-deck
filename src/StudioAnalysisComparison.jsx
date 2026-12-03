import React,{useEffect,useMemo,useState} from 'react';
import {verifyFrozen} from './studio-trial.mjs';
import {comparisonRows,diffLabels} from './studio-analysis-comparison.mjs';
import {labels} from './script-profile.mjs';
const voice={solo:'단독 가창',overlap:'동시 가창',unresolved:'미확정'};
const roles={caption:'송출',speaker:'배우 표기',marker:'작성 표기',whitespace:'공백','exclude-review':'제외 제안'};
function Assignment({value,row}){
 return <div className="studio-history-snapshot"><strong>{labels[value.kind]??value.kind}</strong>{value.voiceMode&&<small>{voice[value.voiceMode]}</small>}{value.reason&&<small>{value.reason}</small>}{value.parts?.map((p,i)=><div key={i} className="studio-history-column"><small>{roles[p.role]}{p.actor?' · '+p.actor:''}</small><span>{row.text.slice(p.start,p.end)||'빈 범위'}</span>{p.reason&&<small>{p.reason}</small>}</div>)}</div>;
}
export default function StudioAnalysisComparison({evidence,request,confirmed,baseline,response,meta,issues,decisions,onPreview}){
 const [verified,setVerified]=useState(null),[failure,setFailure]=useState(''),[filter,setFilter]=useState('all'),[limit,setLimit]=useState(50),[active,setActive]=useState(null);
 useEffect(()=>{let alive=true;setVerified(null);setFailure('');if(baseline)verifyFrozen(evidence,baseline).then(v=>{if(alive)setVerified({source:baseline,value:v})}).catch(e=>{if(alive)setFailure(e.message)});return()=>{alive=false}},[evidence,baseline]);
 const report=useMemo(()=>comparisonRows(request,confirmed,verified?.source===baseline?verified.value:null,response,meta,issues,decisions),[request,confirmed,verified,baseline,response,meta,issues,decisions]);
 const rows=useMemo(()=>new Map(request.rows.map(r=>[r.id,r])),[request]);
 const filtered=report.changed.filter(c=>filter==='all'||c.fields.includes(filter));
 useEffect(()=>{const row=rows.get(active);onPreview(row?{key:'comparison:'+row.id,rowIds:[row.id],refs:[]}:null);return()=>onPreview(null)},[active,rows,onPreview]);
 const pick=id=>setActive(id===active?null:id);
 return <><div className="studio-protection-header"><strong>AI 최초 결과와 현재 검수 비교</strong>{failure?<small role="alert">최초 기록을 확인할 수 없어요. {failure}</small>:baseline&&!report.available?<small>최초 기록 확인 중…</small>:report.available?<p>{report.changed.length}/{report.total}개 문단 변경</p>:<small>이 작업본에는 최초 AI 기록이 없어요. 현재 결과를 최초 결과로 추정하지 않아요.</small>}<small>직접 수정 기록 {report.directRows}개 · 분석 파일 교체 {report.replacementCount}회</small><small>유효한 확인 {report.approvals.length}개 · 남은 확인 {report.pending}개</small><small>변경 수는 AI 오류율이 아니에요. 파일 교체와 직접 수정, 확인 결정을 구분해요.</small></div>
 {report.available&&<div className="studio-review-filters" role="group" aria-label="AI 변경 유형"><button type="button" aria-pressed={filter==='all'} onClick={()=>{setFilter('all');setLimit(50);setActive(null)}}>전체 {report.changed.length}</button>{Object.entries(diffLabels).map(([k,label])=><button key={k} type="button" aria-pressed={filter===k} onClick={()=>{setFilter(k);setLimit(50);setActive(null)}}>{label} {report.fieldCounts[k]}</button>)}</div>}
 <div className="studio-protection-list" aria-label="AI 분석 변경 내역">
 {report.available&&(!filtered.length?<small>이 유형의 변경이 없어요.</small>:filtered.slice(0,limit).map(c=><div key={c.rowId} className="studio-protection-entry studio-analysis-change"><button type="button" aria-expanded={active===c.rowId} onClick={()=>pick(c.rowId)}><span>{rows.get(c.rowId).location} · {c.fields.map(k=>diffLabels[k]).join(' · ')}</span><small>{c.direct?'직접 수정 기록 있음':report.replacementCount?'파일 교체 포함 가능':'최초 결과와 다름'}</small></button>{active===c.rowId&&<div className="studio-protection-detail"><div className="studio-history-pair"><div><small>AI 최초</small><Assignment value={c.before} row={rows.get(c.rowId)}/></div><div><small>현재 검수</small><Assignment value={c.after} row={rows.get(c.rowId)}/></div></div></div>}</div>))}
 {filtered.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+50)}>50개 더 보기</button>}
 {report.approvals.length>0&&<details><summary>확인 결정 {report.approvals.length}개 보기</summary>{report.approvals.map(a=><div className="studio-map-current" key={a.id}><small>{a.detail}</small>{a.mode&&<span>{a.mode==='overlap'?'동시 가창':'순차 가창'}</span>}<small>{a.rowIds.map(id=>rows.get(id)?.location).filter(Boolean).join(' · ')}</small></div>)}</details>}
 </div></>;
}
