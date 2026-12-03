import React,{useMemo,useState} from 'react';
import {choices,labels} from './script-profile.mjs';
import {resolveReview,reviewStats,approveReview} from './script-review.mjs';
const reasons={'ocr-required':'원본 텍스트 필요','conflict':'규칙 충돌','no-rule':'일치하는 규칙 없음','unconfirmed-or-manual':'개별 확인 지정'};
export default function ScriptReview({rows,analysis,overrides,onChange,onApprove,onBack}){
 const [filter,setFilter]=useState('pending'),[limit,setLimit]=useState(100);
 const items=useMemo(()=>resolveReview(rows,analysis.assignments,overrides),[rows,analysis,overrides]),stats=reviewStats(items);
 const visible=rows.map((row,i)=>({row,item:items[i]})).filter(({item})=>item.kind!=='blank'&&(filter==='all'||item.kind==='review'));
 return <section className="script-review">
 <header><h3>대본 검수</h3><p role="status">{stats.resolved} / {stats.total}개 분류 · {stats.pending}개 확인 필요</p></header>
 <div className="script-review-tools" role="group" aria-label="검수 범위"><button type="button" aria-pressed={filter==='pending'} onClick={()=>{setFilter('pending');setLimit(100)}}>확인 필요</button><button type="button" aria-pressed={filter==='all'} onClick={()=>{setFilter('all');setLimit(100)}}>전체</button></div>
 {stats.ocr>0&&<p className="review-blocker" role="alert">텍스트 추출이 안 된 페이지가 {stats.ocr}개 있습니다. 텍스트 PDF 또는 DOCX로 다시 가져오세요.</p>}
 <div className="script-review-list" aria-label="검수 문단">{visible.slice(0,limit).map(({row,item})=><article key={row.id}><div className="review-source"><small>{row.location}{item.kind==='review'&&reasons[item.reason]?' · '+reasons[item.reason]:''}</small><p>{row.text}</p></div><select aria-label={row.location+' 분류'} disabled={!!row.ocrRequired} value={item.kind} onChange={e=>onChange(row.id,e.target.value)}>{choices.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></article>)}
 {visible.length===0&&<p className="review-empty">{stats.total?'확인할 문단이 없습니다. 전체에서 분류를 확인하세요.':'분류할 원본 문단이 없습니다.'}</p>}</div>
 {visible.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+100)}>100개 더 보기</button>}
 <p className="review-note">원문은 변경되지 않습니다. 완료 전 전체 분류를 확인하세요.</p>
 <footer><button type="button" onClick={onBack}>이전</button><button type="button" className="primary" disabled={!stats.canApprove} onClick={()=>onApprove(approveReview(rows,analysis.assignments,overrides))}>분류 확정</button></footer>
 </section>
}
