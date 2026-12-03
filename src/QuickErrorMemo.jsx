import React,{useState,useRef,useLayoutEffect} from 'react';
import {NOTE_LABELS} from './rehearsal.mjs';

export default function QuickErrorMemo({note,onSave,onClose,error}){
 const [memo,setMemo]=useState('');
 const input=useRef(null),composing=useRef(false);
 useLayoutEffect(()=>{input.current?.focus()},[]);
 const addReason=reason=>{setMemo(old=>{const parts=old.split(' / ');return parts.includes(reason)?old:(old.trim()?old+' / '+reason:reason).slice(0,10000)});input.current?.focus()};
 const save=()=>{if(!memo.trim()){onClose();return}if(onSave(note.id,memo))onClose()};
 return <form className="quick-error-memo" onSubmit={e=>{e.preventDefault();save()}} onKeyDown={e=>{
  if(composing.current||e.nativeEvent.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose()}
 }}>
  <div className="quick-memo-meta"><b>{note.cueNumber?'CUE '+String(note.cueNumber).padStart(3,'0'):'READ'} · {NOTE_LABELS[note.kind]}</b><span>{note.events.length}회</span></div>
  <div className="quick-memo-context"><div className="quick-memo-source-meta">{note.scene}{note.actors.length?' · '+note.actors.join(' / '):''}</div><p>{note.original}</p></div>
  {note.memo&&<details><summary>기존 메모 보기</summary><p className="quick-memo-context">{note.memo}</p></details>}
  <div className="quick-memo-reasons" role="group" aria-label="빠른 오류 메모">{['가사 불일치','가사 누락','순서 오류','송출 지연','배우 이름 오류','미가창'].map(reason=><button type="button" key={reason} aria-pressed={memo.split(' / ').includes(reason)} onClick={()=>addReason(reason)}>{reason}</button>)}</div>
  <label className="sr-only" htmlFor="quick-error-reason">오류 메모</label>
  <textarea id="quick-error-reason" ref={input} value={memo} maxLength={10000} rows={3} placeholder="오류 내용을 입력하세요" onChange={e=>setMemo(e.target.value)} onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false}} onKeyDown={e=>{
   if(e.key==='Enter'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!composing.current&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();if(!e.repeat)save()}
  }}/>
  {error&&<p role="alert" className="import-error">{error}</p>}
  <div className="review-actions quick-memo-actions"><span className="quick-memo-saved" title="오류 표시는 이미 저장되었습니다. 관객 화면 유지"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>오류 기록됨</span><button type="button" className="editor-secondary-action" onClick={onClose}>건너뛰기 <kbd>ESC</kbd></button><button type="submit" className="primary" aria-label="저장 · Enter">저장 <kbd aria-hidden="true">↵</kbd></button></div>
  <small className="quick-memo-hint">Shift+Enter 줄바꿈 · 관객 화면 유지</small>
 </form>
}
