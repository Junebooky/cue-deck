import {insertAtPosition,insertionLabels} from './cue-insertion.mjs';
import {setOperatorCue,effectiveFrame} from './universal-cue.mjs';
import {validatePackage} from './model.mjs';
import {buildCueGroups} from './cue-groups.mjs';
import {readPerformance} from './performance-data.mjs';
import {validWidths} from './caption-widths.mjs';
import {readHistory,restoreShowChange} from './show-history.mjs';
import {buildNumbers,validateNumberTitles} from './number-search.mjs';

// A cue edit updates the working copy in the same library slot. Source dialogue, runs and IDs are not rewritten.
export const editCount=deck=>Number.isSafeInteger(deck?.operatorEditCount)&&deck.operatorEditCount>=0?deck.operatorEditCount:0;
export function readWorkingDeck(base,value){
 const next=validatePackage(value);const performance=readPerformance(next);const history=readHistory(next);validateNumberTitles(next);
 if(next.productionId!==base.productionId||next.revision!==base.revision||next.title!==base.title||(!performance&&(!Number.isSafeInteger(next.operatorEditCount)||next.operatorEditCount<1))||(next.operatorEditCount!==undefined&&(!Number.isSafeInteger(next.operatorEditCount)||next.operatorEditCount<0))||JSON.stringify(next.blocks)!==JSON.stringify(base.blocks)||JSON.stringify(next.scenes)!==JSON.stringify(base.scenes)||(!history.entries.length&&(next.frames.length!==base.frames.length||next.frames.some(f=>!base.frames.some(b=>b.id===f.id)))))throw Error('저장된 편집 대본이 원본과 일치하지 않습니다.');
 return next;
}
export function assertEditBase(deck,patch){if(patch?.expectedEditCount!==editCount(deck))throw Error('대본이 이미 수정되었습니다. 다시 열어 주세요.');}
export function editableCueAnchors(deck,frameId){
 const index=deck.frames.findIndex(f=>f.id===frameId);
 if(index<0)throw Error('큐를 찾을 수 없습니다.');
 const frame=deck.frames[index],groups=buildCueGroups(deck),positions=new Map(deck.blocks.map((b,i)=>[b.id,i]));
 const source=deck.blocks[positions.get(frame.blockId)];
 const own=groups.ranges.get(index)??[frame.blockId];
 if(frame.operatorInserted)return {own,anchors:[{id:source.id,text:source.text,actor:source.actor,kind:source.kind}],positions};
 const occupied=new Set([...groups.ranges].filter(([i,ids])=>!deck.frames[i].operatorInserted&&i!==index&&!(deck.frames[i].kind==='black'&&ids.length===1&&own.includes(ids[0]))).flatMap(([,ids])=>ids));
 const allowed=b=>b.sceneId===source.sceneId&&(b.number??'')===(source.number??'')&&(!occupied.has(b.id)||(frame.kind==='black'&&own.includes(b.id)))&&
   (frame.kind==='black'||(frame.kind==='place'?b.kind==='place':b.kind==='lyric'));
 return {own,anchors:deck.blocks.filter(allowed).map(b=>({id:b.id,text:b.text,actor:b.actor,kind:b.kind})),positions};
}
export function editCueRevision(deck,patch){
 const index=deck.frames.findIndex(f=>f.id===patch?.frameId);
 if(index<0)throw Error('큐를 찾을 수 없습니다.');
 const original=deck.frames[index],{own,anchors,positions}=editableCueAnchors(deck,original.id);
 const ids=patch.sourceBlockIds;
 if(!Array.isArray(ids)||!ids.length||ids.length>30)throw Error('대본 연결 범위를 선택하세요.');
 if(!ids.every(id=>typeof id==='string'&&anchors.some(b=>b.id===id))||
    ids.some((id,i)=>positions.get(id)!==positions.get(ids[0])+i))throw Error('같은 장면·넘버의 비어 있는 연속 대본 카드만 연결할 수 있습니다.');
 if(original.kind==='place'&&ids.length!==1)throw Error('장소 화면은 한 카드만 연결하세요.');
 if(original.kind==='black'&&ids.length>1&&ids.some(id=>deck.blocks[positions.get(id)]?.kind!=='lyric'))throw Error('검정 화면은 한 카드 또는 연속 가사 카드만 연결하세요.');
 const trigger=patch.trigger;
 if(typeof trigger!=='string'||!trigger.trim()||trigger.length>4000)throw Error('GO TRIGGER를 입력하세요.');
 let columns=[],kind=original.kind;
 if(kind!=='black'||original.operatorInserted){
  if(!Array.isArray(patch.columns)||patch.columns.length>3)throw Error('가사 열 수를 확인하세요.');
  columns=patch.columns.map(c=>{
   if(typeof c?.actor!=='string'||c.actor.length>100||!Array.isArray(c.lines)||c.lines.length<1||c.lines.length>6||c.lines.some(l=>typeof l!=='string'||l.length>1000))throw Error('가사 열은 최대 6줄입니다.');
   return {actor:c.actor,lines:[...c.lines]};
  }).filter(c=>c.lines.some(l=>l.trim()));
  if(!columns.length){
   kind='black';
  }else{
   if(kind==='place'&&columns.length!==1)throw Error('장소 자막은 한 열만 가능합니다.');
   if(kind!=='place'){
    kind=columns.length===1?'solo':'overlap';
    if(kind==='solo')columns[0].lines=columns[0].lines.filter(l=>l.trim());
   }
   const rows=Math.max(...columns.map(c=>c.lines.length));
   columns=columns.map(c=>({...c,lines:[...c.lines,...Array(rows-c.lines.length).fill('')]}));
  }
 }
 const unchanged=JSON.stringify({kind,columns,trigger,ids})===JSON.stringify({kind:original.kind,columns:original.columns,trigger:original.trigger,ids:own});
 if(unchanged&&!Object.hasOwn(patch,'ratios')&&!(patch.confirmSource===true&&buildCueGroups(deck).unresolvedIndices.includes(index)))throw Error('변경된 내용이 없습니다.');
 const edited={...original,kind,columns,trigger,blockId:ids[0],sourceBlockIds:[...ids],operatorEdited:true};
 const next=structuredClone(deck);
 next.frames[index]=edited;
 if(!original.operatorInserted)next.frames.sort((a,b)=>positions.get(a.blockId)-positions.get(b.blockId));
 // Validate every existing group; a relocation cannot overlap another cue.
 next.operatorEditCount=editCount(deck)+1;
 return validatePackage(next);
}

export function freeCueAnchors(deck){
 const occupied=new Set([...buildCueGroups(deck).ranges].filter(([i])=>!deck.frames[i].operatorInserted).flatMap(([,ids])=>ids));
 return deck.blocks.filter(b=>!occupied.has(b.id));
}
export function applyShowEdit(deck,patch){
 const next=applyShowEditBase(deck,patch);
 if(![undefined,'edit-cue','convert-cue'].includes(patch.action)||!Object.hasOwn(patch,'ratios'))return next;
 if(!next.performanceSettings)throw Error('공연 설정이 없습니다.');
 const frame=effectiveFrame(next.frames.find(f=>f.id===patch.frameId));
 if(patch.ratios!==null&&(!frame||frame.kind!=='overlap'||!validWidths(patch.ratios,frame.columns.length)))throw Error('동시 가창 열 비율 오류');
 const captionWidths={...next.performanceSettings.captionWidths};
 if(patch.ratios===null)delete captionWidths[patch.frameId];else Object.defineProperty(captionWidths,patch.frameId,{value:[...patch.ratios],enumerable:true,writable:true,configurable:true});
 return validatePackage({...next,performanceSettings:{...next.performanceSettings,captionWidths}});
}
function applyShowEditBase(deck,patch){
 assertEditBase(deck,patch);
 if(patch.action==='undo'||patch.action==='redo')return restoreShowChange(deck,patch.action);
 if(patch.action==='insert-at')return validatePackage({...insertAtPosition(deck,patch),operatorEditCount:editCount(deck)+1});
 if(patch.action==='convert-cue'){
  const index=deck.frames.findIndex(f=>f.id===patch.frameId);if(index<0)throw Error('큐를 찾을 수 없습니다.');
  const frame=deck.frames[index],source=deck.blocks.find(b=>b.id===frame.blockId);
  const frames=[...deck.frames];frames[index]=setOperatorCue(frame,patch.operatorCue,source);
  return validatePackage({...deck,frames,operatorEditCount:editCount(deck)+1});
 }
 if(patch.action==='add-cue'&&patch.operatorCue!==undefined){
  const {operatorCue,...legacy}=patch;
  const next=applyShowEdit(deck,{...legacy,kind:'black',columns:[],ratios:null});
  const index=next.frames.findIndex(f=>f.id===patch.frameId),frame=next.frames[index];
  next.frames[index]=setOperatorCue(frame,operatorCue,next.blocks.find(b=>b.id===frame.blockId));
  return validatePackage(next);
 }
 if(patch.action==='rename-number'){
  const number=buildNumbers(deck).find(n=>n.key===patch.key);if(!number)throw Error('넘버를 찾을 수 없습니다.');
  const title=typeof patch.title==='string'?patch.title.trim():'';
  if(title.length>200||/[\r\n]/.test(title))throw Error('넘버 제목은 한 줄, 최대 200자입니다.');
  const titles={...deck.numberTitles};if(title)Object.defineProperty(titles,number.key,{value:title,enumerable:true,writable:true,configurable:true});else delete titles[number.key];
  const next={...deck,numberTitles:titles,operatorEditCount:editCount(deck)+1};validateNumberTitles(next);return validatePackage(next);
 }
 if(patch.action==='delete-cue'){
  if(deck.frames.length<=1||!deck.frames.some(f=>f.id===patch.frameId))throw Error('마지막 큐 또는 없는 큐는 삭제할 수 없습니다.');
  return validatePackage({...deck,frames:deck.frames.filter(f=>f.id!==patch.frameId),operatorEditCount:editCount(deck)+1});
 }
 if(patch.action==='add-cue'){
  if(typeof patch.frameId!=='string'||!/^operator-[a-zA-Z0-9-]{8,100}$/.test(patch.frameId)||deck.frames.some(f=>f.id===patch.frameId))throw Error('새 큐 ID를 다시 확인하세요.');
  if(typeof patch.trigger!=='string'||!patch.trigger.trim()||patch.trigger.length>4000)throw Error('GO TRIGGER를 입력하세요.');
  if(patch.afterFrameId!==undefined){
   if(!['solo','overlap','black'].includes(patch.kind))throw Error('추가 큐 유형 오류');
   const afterIndex=deck.frames.findIndex(f=>f.id===patch.afterFrameId);
   if(afterIndex<0)throw Error('기준 큐를 찾을 수 없습니다.');
   const afterIds=buildCueGroups(deck).ranges.get(afterIndex)??[deck.frames[afterIndex].blockId];
   const anchorId=afterIds.at(-1);
   let columns=[],kind=patch.kind;
   if(kind!=='black'){
    if(!Array.isArray(patch.columns)||patch.columns.length<1||patch.columns.length>2||patch.columns.some(c=>typeof c?.actor!=='string'||c.actor.length>100||!Array.isArray(c.lines)||c.lines.length<1||c.lines.length>6||c.lines.some(l=>typeof l!=='string'||l.length>1000)))throw Error('가사 열은 최대 6줄입니다.');
    columns=patch.columns.filter(c=>c.lines.some(l=>l.trim())).map(c=>({actor:c.actor,lines:[...c.lines]}));
    if(!columns.length)throw Error('가사를 입력하세요.');
    kind=columns.length===1?'solo':'overlap';
    if(kind==='solo')columns[0].lines=columns[0].lines.filter(l=>l.trim());
    else if(columns.some(c=>!c.actor.trim()))throw Error('동시 가창 배우 이름을 입력하세요.');
    const rows=Math.max(...columns.map(c=>c.lines.length));
    columns=columns.map(c=>({...c,lines:[...c.lines,...Array(rows-c.lines.length).fill('')]}));
   }
   const frame={id:patch.frameId,kind,blockId:anchorId,sourceBlockIds:[anchorId],trigger:patch.trigger.trim(),columns,operatorEdited:true,operatorInserted:true};
   const frames=[...deck.frames];
   // Older inserted BLACKs at this same boundary must follow the new card
   // visually too. Promote only known operator BLACKs, not source owners.
   for(let i=afterIndex+1;i<frames.length&&frames[i].blockId===anchorId;i++){
    const old=frames[i];
    if(old.kind==='black'&&old.operatorEdited&&old.sourceBlockIds?.length===1&&/^operator-[a-zA-Z0-9-]{8,100}$/.test(old.id))frames[i]={...old,operatorInserted:true};
   }
   frames.splice(afterIndex+1,0,frame);
   let next={...deck,frames,operatorEditCount:editCount(deck)+1};
   if(patch.ratios!=null){
    if(kind!=='overlap'||!validWidths(patch.ratios,columns.length))throw Error('동시 가창 열 비율 오류');
    if(next.performanceSettings)next={...next,performanceSettings:{...next.performanceSettings,captionWidths:{...next.performanceSettings.captionWidths,[frame.id]:[...patch.ratios]}}};
   }
   return validatePackage(next);
  }
  const source=freeCueAnchors(deck).find(b=>b.id===patch.blockId);
  if(!source)throw Error('비어 있는 대본 위치를 다시 선택하세요.');
  const kind=patch.kind;if(!['solo','overlap','black','place'].includes(kind)||(kind==='place'&&source.kind!=='place')||(['solo','overlap'].includes(kind)&&source.kind!=='lyric'))throw Error('큐 유형과 원본 카드가 일치하지 않습니다.');
  let columns=kind==='black'?[]:patch.columns;
  if(!Array.isArray(columns)||columns.some(c=>typeof c?.actor!=='string'||c.actor.length>100||!Array.isArray(c.lines)||c.lines.some(l=>typeof l!=='string'||l.length>1000)))throw Error('가사 내용 오류');
  const frame={id:patch.frameId,kind,blockId:source.id,sourceBlockIds:[source.id],trigger:patch.trigger.trim(),columns,operatorEdited:true};
  const positions=new Map(deck.blocks.map((b,i)=>[b.id,i]));
  return validatePackage({...deck,frames:[...deck.frames,frame].sort((a,b)=>positions.get(a.blockId)-positions.get(b.blockId)||(Number(!!a.operatorInserted)-Number(!!b.operatorInserted))),operatorEditCount:editCount(deck)+1});
 }
 if(patch.action!==undefined&&patch.action!=='edit-cue')throw Error('지원하지 않는 대본 편집 명령');
 return editCueRevision(deck,patch);
}
export function showEditLabel(deck,patch){
 const n=deck.frames.findIndex(f=>f.id===patch.frameId),cue=n<0?'': 'CUE '+String(n+1).padStart(3,'0')+' · ';
 if(patch.action==='insert-at')return '큐 추가 · '+(insertionLabels[patch.category]??'')+(patch.confirmSplit?' · 그룹 분리':'');
 if(patch.action==='convert-cue')return cue+'카테고리 변경';
 if(patch.action==='delete-cue')return cue+'큐 삭제';
 if(patch.action==='add-cue'){
  if(patch.kind==='black'&&patch.afterFrameId){
   const afterIndex=deck.frames.findIndex(f=>f.id===patch.afterFrameId);
   if(afterIndex>=0)return 'BLACK 추가 · CUE '+String(afterIndex+1).padStart(3,'0')+' 다음';
  }
  return '큐 추가 · '+patch.trigger;
 }
 if(patch.action==='rename-number')return '넘버 제목 · '+(buildNumbers(deck).find(n=>n.key===patch.key)?.label??'');
 return cue+'자막 및 송출 위치 수정';
}
