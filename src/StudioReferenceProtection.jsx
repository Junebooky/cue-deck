import React,{useMemo,useState} from 'react';
import {referenceProtection,editFieldLabels,evidenceLabels} from './studio-reference-protection.mjs';
const types={solo:'단독 가창',overlap:'동시 가창',place:'시간·장소',black:'BLACK',image:'이미지'};
function Snapshot({title,value}){
 return <div className="studio-history-snapshot"><small>{title}</small>{!value?<span>없음</span>:<><small>{types[value.kind]??value.kind}{value.category?' · '+value.category:''}</small>{value.columns.length?value.columns.map((c,i)=><div key={i} className="studio-history-column"><small>{c.actor}</small><span>{c.lines.join('\n')||'빈 가창 영역'}</span></div>):<span>{value.kind==='image'?value.image?.path:value.operatorText||'BLACK'}</span>}<small>GO · {value.trigger}</small><small>원본 연결 · {value.sourceBlockIds.join(' · ')}</small></>}</div>;
}
function Entry({cue,deleted=false,onMap}){
 const conflict=cue.evidence==='history-conflict';
 return <details className="studio-protection-entry">
  <summary><span>{deleted?'삭제된 큐':'CUE '+String(cue.position).padStart(3,'0')} · {deleted?'삭제':types[cue.kind]??cue.kind}</span><span className="studio-protection-label" data-conflict={conflict||undefined}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg>{evidenceLabels[cue.evidence]}</span></summary>
  <div className="studio-protection-detail">
   {cue.evidence==='recorded'?<><small>{cue.changedFields.length?cue.changedFields.map(k=>editFieldLabels[k]??k).join(' · '):'현재 적용 기록이 있으나 순변경 항목 없음'}</small><div className="studio-history-pair"><Snapshot title="기록상 수정 전" value={cue.before}/><Snapshot title="현재 공연" value={cue.current}/></div></>:<><small>{conflict?'현재 데이터와 수정 기록이 일치하지 않아요. 기존 자막은 유지해요.':'직접 수정 표시는 있지만 수정 전 기록은 없어요.'}</small><Snapshot title="현재 공연" value={cue.current}/></>}
   {!deleted&&onMap&&<button type="button" onClick={()=>onMap(cue.id)}>원본 연결 확인</button>}
  </div>
 </details>;
}
export default function StudioReferenceProtection({deck,onMap}){
 const result=useMemo(()=>{try{return {data:referenceProtection(deck)}}catch(e){return {error:e.message}}},[deck]);
 const [showDeleted,setShowDeleted]=useState(false),[limit,setLimit]=useState(50);
 if(result.error)return <div className="studio-protection-header"><p role="alert">수정 이력을 확인할 수 없어요. 기존 공연 자막은 변경하지 않습니다.</p><small>{result.error}</small></div>;
 const d=result.data,list=showDeleted?d.deleted:d.cues;
 return <>
  <div className="studio-protection-header"><strong>{d.title}</strong><small>{d.revision} · {d.total}개 큐 · 현재 공연 기준</small><p>{d.cues.length}개 수정 보호 · {d.deleted.length}개 삭제 이력</p><small>기존 공연을 읽기 전용으로 확인해요. 원본 연결은 별도로 확인할 수 있어요.</small></div>
  <div className="studio-review-filters" role="group" aria-label="수정 이력 유형"><button type="button" aria-pressed={!showDeleted} onClick={()=>{setShowDeleted(false);setLimit(50)}}>현재 자막 {d.cues.length}</button><button type="button" aria-pressed={showDeleted} onClick={()=>{setShowDeleted(true);setLimit(50)}}>삭제 이력 {d.deleted.length}</button></div>
  <div className="studio-protection-list" aria-label="보호 대상 자막">{list.length?list.slice(0,limit).map(c=><Entry key={c.id} cue={c} deleted={showDeleted} onMap={onMap}/>):<small>표시할 수정 이력이 없어요.</small>}{list.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+50)}>50개 더 보기</button>}</div>
 </>;
}
