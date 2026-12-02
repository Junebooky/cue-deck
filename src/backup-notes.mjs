import {EMPTY_LOG,NOTE_LABELS} from './rehearsal.mjs';
const str=v=>typeof v==='string';
const strings=v=>Array.isArray(v)&&v.every(str);
const time=v=>Number.isFinite(v)&&v>=0&&v<=8640000000000000;
export function backupLogFor(log,active,productionId){
 if(!log||log.schemaVersion!==1||!Array.isArray(log.sessions)||!Array.isArray(log.notes))throw Error('오류 기록 형식 오류');
 const sessions=log.sessions.filter(s=>s?.active===active&&s.productionId===productionId);
 const ids=new Set(sessions.map(s=>s.id));
 const notes=log.notes.filter(n=>n?.active===active&&n.productionId===productionId&&ids.has(n.sessionId));
 return validateBackupLog({schemaVersion:1,sessions,notes},active,productionId);
}
export function validateBackupLog(log,active,productionId){
 if(!log||log.schemaVersion!==1||!Array.isArray(log.sessions)||!Array.isArray(log.notes))throw Error('백업 오류 기록 형식 오류');
 const ids=new Set(),noteIds=new Set();
 for(const s of log.sessions){
  if(!s||!str(s.id)||ids.has(s.id)||s.active!==active||s.productionId!==productionId||!str(s.title)||!str(s.revision)||!time(s.startedAt)||!(s.endedAt===null||time(s.endedAt)))throw Error('백업 회차 형식 오류');
  ids.add(s.id);
 }
 for(const n of log.notes){
  if(!n||!str(n.id)||noteIds.has(n.id)||!ids.has(n.sessionId)||n.active!==active||n.productionId!==productionId||!str(n.key)||!Object.hasOwn(NOTE_LABELS,n.kind)||!str(n.scene)||!str(n.revision)||!strings(n.actors)||!strings(n.sourceBlockIds)||!str(n.original)||!str(n.memo)||!str(n.actual)||!str(n.detail)||typeof n.resolved!=='boolean'||!Array.isArray(n.source)||n.source.some(b=>!b||!str(b.id)||!str(b.actor)||!str(b.text)||!(b.cells==null||strings(b.cells)))||!Array.isArray(n.events)||!n.events.length||n.events.some(v=>!v||!str(v.id)||!time(v.at)||!time(v.elapsedMs)))throw Error('백업 오류 기록 항목 형식 오류');
  noteIds.add(n.id);
 }
 return structuredClone(log);
}
export function mergeBackupLog(existing=EMPTY_LOG,restored,active,makeId,now){
 const ids=new Map(restored.sessions.map(s=>[s.id,makeId()]));
 return {...existing,sessions:[...existing.sessions,...restored.sessions.map(s=>({...s,id:ids.get(s.id),active,endedAt:s.endedAt??Math.max(s.startedAt,now)}))],notes:[...existing.notes,...restored.notes.map(n=>({...n,id:makeId(),active,sessionId:ids.get(n.sessionId),events:n.events.map(v=>({...v,id:makeId()}))}))]};
}
