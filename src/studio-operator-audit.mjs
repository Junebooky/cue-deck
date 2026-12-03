import {validatePackage} from './model.mjs';
import {effectiveFrame} from './universal-cue.mjs';
import {readHistory} from './show-history.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hasText=c=>c.lines.some(l=>l.trim());
const fields=f=>{
 const v=effectiveFrame(f);
 return {category:[v.kind,f.operatorCue?.category??null],actors:v.columns.map(c=>c.actor),lyrics:v.columns.map(c=>c.lines),source:[f.blockId,f.sourceBlockIds??null],trigger:f.trigger,image:v.image??null};
};
function changed(before,after){
 if(!before)return ['added'];
 if(!after)return ['deleted'];
 const a=fields(before),b=fields(after);
 return Object.keys(a).filter(k=>!same(a[k],b[k]));
}
// Only active, continuous history whose last snapshot equals the current frame
// can establish a field-level change. A legacy flag is protection, not proof.
export function auditOperatorEdits(deck){
 const d=validatePackage(deck),h=readHistory(d),active=new Map(),current=new Map(d.frames.map(f=>[f.id,f]));
 for(const i of h.undo)for(const delta of h.entries[i].frames){
  const list=active.get(delta.id)??[];list.push(delta);active.set(delta.id,list);
 }
 const evidence=id=>{
  const frame=current.get(id)??null,chain=active.get(id)??[];
  const marker=frame?.operatorEdited===true||frame?.operatorInserted===true;
  if(!chain.length)return {status:marker?'legacy-marker':'none',protected:marker,changedFields:[],before:null};
  const before=chain[0].before,last=chain.at(-1).after;
  if(!same(last,frame)||chain.some((x,i)=>i>0&&!same(chain[i-1].after,x.before)))return {status:'history-conflict',protected:true,changedFields:[],before:null};
  try{
   const changedFields=before===null&&frame===null?[]:changed(before,frame);
   return {status:'recorded',protected:true,changedFields,before};
  }catch{return {status:'history-conflict',protected:true,changedFields:[],before:null}}
 };
 const cues=d.frames.map((f,i)=>{
  const e=evidence(f.id),v=effectiveFrame(f);
  const blanks=v.kind==='overlap'?v.columns.flatMap((c,j)=>hasText(c)?[]:[j]):[];
  const prior=e.before?effectiveFrame(e.before):null;
  const blankLanes=blanks.map(j=>{
   const confirmed=e.status==='recorded'&&(e.changedFields.includes('added')||prior?.columns.some(c=>c.actor===v.columns[j].actor&&hasText(c)));
   return {column:j+1,status:confirmed?'operator-edited':e.status==='history-conflict'?'history-conflict':e.status==='legacy-marker'?'legacy-edit-unverified':'review'};
  });
  return {id:f.id,position:i+1,kind:v.kind,evidence:e.status,protected:e.protected,changedFields:e.changedFields,blankLanes};
 });
 const deleted=[...active.keys()].filter(id=>!current.has(id)).map(id=>{const e=evidence(id);return {id,evidence:e.status,protected:e.protected,changedFields:e.changedFields}});
 return {historyEntries:h.entries.length,activeChanges:h.undo.length,cues,deleted,notes:['Read-only audit; invalid package or malformed history fails validation.','Recorded fields are net active changes, not proof of director approval or of every missing line. Legacy flags protect the cue without proving the edited field.','Blank alignment rows in otherwise active lanes are not flagged. No automatic rewriting or activation.']};
}
export function sourceDifferenceStatus(cue){
 if(cue.evidence==='history-conflict')return 'history-conflict';
 if(cue.evidence==='legacy-marker')return 'legacy-edit-unverified';
 if(cue.changedFields.some(k=>['lyrics','category','added'].includes(k)))return 'operator-edited';
 return 'review';
}
