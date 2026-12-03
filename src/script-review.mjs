import {choices} from './script-profile.mjs';
const kinds=choices.filter(k=>k!=='review');
// Classifications annotate immutable source IDs. They are not subtitle text.
export function resolveReview(rows,assignments,overrides={}){
 const byId=new Map();
 for(const a of assignments??[]){if(byId.has(a.id))throw Error('중복 분류 ID: '+a.id);byId.set(a.id,a)}
 const seen=new Set();
 return rows.map(r=>{
  if(seen.has(r.id))throw Error('중복 원본 ID: '+r.id);seen.add(r.id);
  const a=byId.get(r.id);
  if(r.ocrRequired)return {id:r.id,kind:'review',reason:'ocr-required',origin:'source'};
  if(!r.text.trim())return {id:r.id,kind:'blank',reason:'blank',origin:'source'};
  const override=Object.hasOwn(overrides,r.id)?overrides[r.id]:undefined;
  if(override==='review'||kinds.includes(override))return {id:r.id,kind:override,reason:'manual',origin:'manual'};
  return {id:r.id,kind:kinds.includes(a?.kind)?a.kind:'review',reason:a?.reason??'no-rule',origin:'profile'};
 });
}
export function reviewStats(items){
 const total=items.filter(x=>x.kind!=='blank').length,pending=items.filter(x=>x.kind==='review').length,ocr=items.filter(x=>x.reason==='ocr-required').length;
 return {total,pending,ocr,resolved:total-pending,canApprove:total>0&&pending===0};
}
export function approveReview(rows,assignments,overrides){
 const items=resolveReview(rows,assignments,overrides);
 if(!reviewStats(items).canApprove)throw Error('개별 확인이 남아 있습니다.');
 return {schemaVersion:1,status:'classification-approved',assignments:items};
}
