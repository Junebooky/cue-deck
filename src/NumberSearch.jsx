import React,{useMemo,useRef,useState} from 'react';
import EmptyState from './EmptyState.jsx';
import {buildNumbers,searchNumbers} from './number-search.mjs';
const num=i=>String(i+1).padStart(3,'0');
export default function NumberSearch({deck,busy,onLocate,error}){
 const [query,setQuery]=useState(''),inputRef=useRef(null);
 const numbers=useMemo(()=>buildNumbers(deck),[deck]),rows=searchNumbers(numbers,query);
 const groups=[];for(const row of rows){const last=groups.at(-1);if(last?.act===row.act)last.rows.push(row);else groups.push({act:row.act,rows:[row]})}
 const reason=n=>n.catalogOnly?'목차에만 있음 · 송출 위치 미확정':'송출 가사 없음 · 이동 불가';
 return <div className="number-search">
 <p className="number-search-hint">넘버 선택 · 대본 위치 이동 (송출 유지)</p>
 <input ref={inputRef} autoFocus type="search" aria-label="넘버 제목 또는 번호 검색" placeholder="넘버 제목 또는 M번호" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();const first=rows.find(n=>n.first!==null);if(first&&!busy)onLocate(first.first)}}}/>
 <div className="number-search-count" role="status">{rows.length} / {numbers.length}개</div>
 <div className="number-results">{groups.map((g,i)=><section className="number-result-group" key={g.act+':'+i}><h3>ACT {String(g.act).padStart(2,'0')}</h3>{g.rows.map(n=><button key={n.key} disabled={busy||n.first===null} title={n.scene+' · '+(n.first===null?reason(n):'가사 큐 '+n.count+'개')} aria-label={n.label+' · '+(n.first===null?reason(n):'CUE '+num(n.first)+' 위치로 이동 · 가사 큐 '+n.count+'개')} onClick={()=>onLocate(n.first)}><b>{n.label}</b><span className="number-result-target">{n.first===null?reason(n):'CUE '+num(n.first)}</span>{n.first!==null&&<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>}</button>)}</section>)}</div>
 {!rows.length&&<EmptyState kind={error?'error':'search'} title={error?'넘버를 확인할 수 없어요':!numbers.length?'등록된 넘버가 없어요':'일치하는 넘버가 없어요'} description={error?'아래 오류 내용을 확인해 주세요.':!numbers.length?'현재 대본에 등록된 넘버가 없습니다.':'넘버 제목이나 M번호를 다시 확인해 주세요.'} actionLabel={query&&!error?'검색어 지우기':undefined} disabled={busy} onAction={()=>{setQuery('');inputRef.current?.focus()}}/>}
 {error&&<p role="alert">{error}</p>}
 </div>
}
