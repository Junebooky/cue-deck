import {useEffect,useRef,useState} from 'react';
import {EMPTY_LOG,readLog,startSession,endSession,markNote,undoMark,editNote,appendNoteMemo} from './rehearsal.mjs';
import {mergeBackupLog} from './backup-notes.mjs';
const KEY='cue-deck.rehearsal-notes.v1';
const id=()=>crypto.randomUUID();
const latestSession=(log,active)=>[...log.sessions].reverse().find(s=>s.active===active&&!s.endedAt)?.id??null;
export function useRehearsal(active){
 const [initial]=useState(()=>{try{return {log:readLog(localStorage.getItem(KEY)),error:''}}catch(e){return {log:structuredClone(EMPTY_LOG),error:e.message}}});
 const [log,setLog]=useState(initial.log),[error,setError]=useState(initial.error),[message,setMessage]=useState('');
 const blocked=useRef(!!initial.error),current=useRef(initial.log),timer=useRef(null);
 const flash=text=>{setMessage(text);clearTimeout(timer.current);timer.current=setTimeout(()=>setMessage(''),2500)};
 const save=fn=>{
  if(blocked.current){setError('기존 오류 기록을 읽을 수 없어 저장이 차단되었습니다.');return false}
  try{const next=fn(readLog(localStorage.getItem(KEY)));localStorage.setItem(KEY,JSON.stringify(next));current.current=next;setLog(next);setError('');return true}
  catch(e){setError('오류 기록 저장 실패: '+e.message);return false}
 };
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>{const sync=e=>{if(e.key===KEY){try{const next=readLog(e.newValue);current.current=next;setLog(next)}catch(err){blocked.current=true;setError(err.message)}}};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync)},[]);
 const sessionId=latestSession(log,active),enabled=!blocked.current;
 const mark=target=>{
  if(!target||target.active!==active)return false;
  let sid=null;
  if(!save(l=>{const now=Date.now();sid=latestSession(l,active);if(!sid){sid=id();l=startSession(l,target,active,sid,now)}return markNote(l,sid,target,id(),now)}))return false;
  flash('⚑ 오류 기록 완료 · 송출 유지');return current.current.notes.find(n=>n.sessionId===sid&&n.key===target.key)??false;
 };
 const undo=()=>{const sid=latestSession(current.current,active);if(!sid)return false;const ok=save(l=>undoMark(l,sid));if(ok)flash('최근 오류 기록 취소');return ok};
 const start=(deck,activeId)=>{if(activeId!==active)return false;const ok=save(l=>{const now=Date.now(),sid=latestSession(l,active);if(sid)l=endSession(l,sid,now);return startSession(l,deck,active,id(),now)});if(ok)flash('새 오류 기록 회차 시작');return ok};
 const edit=(noteId,patch)=>save(l=>editNote(l,noteId,patch));
 const appendMemo=(noteId,value)=>save(l=>appendNoteMemo(l,noteId,value));
 const restoreBackup=(restored,restoredActive)=>save(existing=>mergeBackupLog(existing,restored,restoredActive,id,Date.now()));
 return {log,error,sessionId,enabled,message,start,mark,undo,edit,appendMemo,restoreBackup};
}
