import {buildCueGroups} from './cue-groups.mjs';
import {setOperatorCue,effectiveFrame} from './universal-cue.mjs';
import {validWidths} from './caption-widths.mjs';
export const insertionTypes=['subtitle','dialogue','nar','black','image','place'];
export const insertionLabels={subtitle:'자막',dialogue:'드라마',nar:'NAR',black:'BLACK',image:'이미지',place:'시간 · 장소'};
const hasText=columns=>columns.some(c=>c.lines.some(l=>l.trim()));
const idOK=id=>typeof id==='string'&&/^operator-[a-zA-Z0-9-]{8,100}$/.test(id);
export function insertionPlan(deck,target){
 const groups=buildCueGroups(deck),positions=new Map(deck.blocks.map((b,i)=>[b.id,i]));
 if(target?.afterFrameId){
  const index=deck.frames.findIndex(f=>f.id===target.afterFrameId);
  if(index<0)throw Error('삽입할 큐가 변경되었습니다.');
  return {index:index+1,anchorId:groups.ranges.get(index).at(-1),split:null};
 }
 const anchorId=target?.afterBlockId,position=positions.get(anchorId);
 if(position===undefined)throw Error('삽입할 대본 위치가 변경되었습니다.');
 const owner=deck.frames.findIndex((f,i)=>!f.operatorInserted&&groups.ranges.get(i).includes(anchorId)&&groups.ranges.get(i).at(-1)!==anchorId);
 if(owner>=0){
  const frame=deck.frames[owner],ids=groups.ranges.get(owner),cut=ids.indexOf(anchorId)+1;
  if(frame.operatorCue||!['solo','overlap'].includes(frame.kind)||frame.columns.some(c=>c.lines.length!==ids.length))throw Error('이 그룹의 원본 카드와 송출 자막 행을 정확히 연결할 수 없습니다. 먼저 큐를 편집해 분리해 주세요.');
  const half=(start,end)=>frame.columns.map(c=>({actor:c.actor,lines:c.lines.slice(start,end)}));
  const left=half(0,cut),right=half(cut,ids.length);
  if(!hasText(left)||!hasText(right))throw Error('빈 자막 구간이 생기는 그룹은 자동 분리할 수 없습니다.');
  if(deck.frames.some((f,i)=>i!==owner&&positions.get(f.blockId)>positions.get(ids[0])&&positions.get(f.blockId)<=positions.get(ids.at(-1))))throw Error('그룹 내부에 다른 큐가 있어 자동 분리할 수 없습니다.');
  return {index:owner+1,anchorId,split:{index:owner,frame,ids,cut,left,right}};
 }
 const index=deck.frames.findIndex(f=>positions.get(f.blockId)>position||(positions.get(f.blockId)===position&&f.operatorInserted));
 return {index:index<0?deck.frames.length:index,anchorId,split:null};
}
function firstLine(columns){return columns.flatMap(c=>c.lines).find(l=>l.trim())?.trim()}
export function insertAtPosition(deck,patch){
 const plan=insertionPlan(deck,patch),type=patch.category;
 if(!insertionTypes.includes(type)||!idOK(patch.frameId)||deck.frames.some(f=>f.id===patch.frameId))throw Error('새 큐 유형 또는 ID 오류');
 const frames=[...deck.frames],source=deck.blocks.find(b=>b.id===plan.anchorId);
 let settings=deck.performanceSettings;
 const widthMap={...settings?.captionWidths},styleMap={...settings?.captionSettings?.overrides};
 if(plan.split){
  if(patch.confirmSplit!==true||!idOK(patch.splitFrameId)||patch.splitFrameId===patch.frameId||frames.some(f=>f.id===patch.splitFrameId))throw Error('기존 자막 그룹 분리를 확인하세요.');
  const {index,frame,ids,cut,left,right}=plan.split;
  const a={...frame,sourceBlockIds:ids.slice(0,cut),columns:left,operatorEdited:true};
  const b={...frame,id:patch.splitFrameId,blockId:ids[cut],sourceBlockIds:ids.slice(cut),columns:right,trigger:firstLine(right)||frame.trigger,operatorEdited:true};
  frames.splice(index,1,a,b);
  if(widthMap[frame.id])widthMap[b.id]=[...widthMap[frame.id]];
  if(styleMap[frame.id])styleMap[b.id]={...styleMap[frame.id]};
 }
 const text=typeof patch.text==='string'?patch.text.trim():'';
 let columns=patch.columns??[],kind='black';
 if(type==='subtitle'||type==='place'){
  if(!Array.isArray(columns)||!columns.length||columns.length>3||columns.some(c=>typeof c?.actor!=='string'||c.actor.length>100||!Array.isArray(c.lines)||c.lines.length<1||c.lines.length>6||c.lines.some(l=>typeof l!=='string'||l.length>1000)))throw Error('자막은 열당 최대 6줄입니다.');
  columns=columns.filter(c=>c.lines.some(l=>l.trim())).map(c=>({actor:c.actor,lines:[...c.lines]}));
  if(!columns.length||type==='place'&&columns.length!==1)throw Error('송출 내용을 입력하세요.');
  if(columns.length===1)columns[0].lines=columns[0].lines.filter(l=>l.trim());
  else if(columns.some(c=>!c.actor.trim()))throw Error('동시 가창 배우 이름을 입력하세요.');
  const rows=Math.max(...columns.map(c=>c.lines.length));
  columns=columns.map(c=>({...c,lines:[...c.lines,...Array(rows-c.lines.length).fill('')]}));
  if(type==='subtitle')kind=columns.length===1?'solo':'overlap';
 }else if(['nar','dialogue'].includes(type)&&(!text||text.length>6000))throw Error('대사 또는 내용을 입력하세요.');
 const trigger=type==='black'?'BLACK':type==='image'?patch.image?.path:firstLine(columns)||text;
 if(typeof trigger!=='string'||!trigger.trim())throw Error('삽입 내용을 확인하세요.');
 let frame={id:patch.frameId,kind,blockId:source.id,sourceBlockIds:[source.id],trigger:trigger.slice(0,4000),columns:kind==='black'?[]:columns,operatorInserted:true,operatorEdited:true};
 if(['nar','dialogue','image','place'].includes(type))frame=setOperatorCue(frame,{category:type,text, ...(type==='image'?{image:patch.image}:{}),...(type==='place'?{columns}:{}),...(type==='dialogue'?{actor:patch.actor??''}:{})},source);
 if(patch.ratios!=null){if(kind!=='overlap'||!validWidths(patch.ratios,columns.length))throw Error('동시 가창 열 비율 오류');widthMap[frame.id]=[...patch.ratios]}
 frames.splice(plan.index,0,frame);
 if(settings)settings={...settings,captionWidths:widthMap,captionSettings:{...settings.captionSettings,overrides:styleMap}};
 return {...deck,frames,...(settings?{performanceSettings:settings}:{})};
}
