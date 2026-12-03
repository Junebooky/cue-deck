import {validatePackage} from './model.mjs';
import {sourceActorPrefix} from './studio-cast.mjs';
const allowed=new Set(['lyric','dialogue','nar','direction','place','heading','blank']);
const nonblank=s=>typeof s==='string'&&s.trim().length>0;
const lines=s=>s.replace(/\r\n?/g,'\n').split('\n');
const chunks=a=>Array.from({length:Math.ceil(a.length/2)},(_,i)=>a.slice(i*2,i*2+2));
const runFlags=r=>({text:r.text,...(typeof r.format?.bold==='boolean'?{bold:r.format.bold}:{}),...(typeof r.format?.italic==='boolean'?{italic:r.format.italic}:{}),...(r.format?.color&&!r.format?.themeColor?{red:/^(FF0000|C00000|CC0000)$/i.test(r.format.color)}:{})});
export function initialCueDraft(row,kind){
 const match=kind==='lyric'?sourceActorPrefix(row.text):null;
 // All defaults remain drafts; source text is never rewritten.
 return {actor:match?.actor??'',text:match?.text??row.text.trim(),mode:kind==='lyric'?'pending':'place',confirmed:false};
}
export function prepareRows(rows,approval){
 if(approval?.status!=='classification-approved'||!Array.isArray(approval.assignments))throw Error('먼저 대본 분류를 확정하세요.');
 const map=new Map();
 for(const a of approval.assignments){if(map.has(a.id)||!allowed.has(a.kind))throw Error('검수 분류가 올바르지 않습니다.');map.set(a.id,a.kind)}
 if(map.size!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('원본 분류 범위가 일치하지 않습니다.');
 return rows.map(r=>{const kind=map.get(r.id);if(!kind||r.ocrRequired||(kind==='blank'&&r.text.trim())||(kind!=='blank'&&!r.text.trim()))throw Error('확인되지 않은 원본: '+r.id);return {...r,kind}});
}
export function cueProblems(row,draft){
 if(!['lyric','place'].includes(row.kind))return [];
 const d=draft??initialCueDraft(row,row.kind),errors=[];
 if(!nonblank(d.text)||!row.text.includes(d.text))errors.push('송출 문구는 원문에 있는 연속된 텍스트여야 합니다.');
 if(row.kind==='lyric'){
  if(d.mode!=='solo'&&d.mode!=='overlap')errors.push('가창 방식을 선택하세요.');
  if(!nonblank(d.actor))errors.push('배우 이름을 입력하세요.');
  if(d.mode==='overlap'){
   if(!nonblank(d.actor2)||d.actor.trim()===d.actor2.trim())errors.push('서로 다른 두 배우 이름을 입력하세요.');
   if(!nonblank(d.text2)||!row.text.includes(d.text2))errors.push('두 번째 가창 문구도 원문에서 선택하세요.');
   if(nonblank(d.text)&&nonblank(d.text2)&&row.text.includes(d.text)&&row.text.includes(d.text2)){
    const a=row.text.indexOf(d.text),b=row.text.indexOf(d.text2);
    if(a<b+d.text2.length&&b<a+d.text.length)errors.push('두 가창 문구의 원본 범위가 겹칩니다.');
   }
  }
 }
 if(typeof d.text==='string'&&d.text.trim()&&d.mode!=='overlap'&&chunks(lines(d.text)).some(part=>!part.some(nonblank)))errors.push('빈 자막 묶음을 제거하거나 원문에서 송출 범위를 다시 선택하세요.');
 if(!d.confirmed)errors.push('원문과 송출 내용을 확인하세요.');
 return errors;
}
export function previewDraftFrames(row,d){
 if(cueProblems(row,{...d,confirmed:true}).length)return [];
 if(row.kind==='place')return [{kind:'place',columns:[{actor:'',lines:[d.text]}]}];
 if(row.kind!=='lyric')return [];
 if(d.mode==='overlap'){
  const left=lines(d.text),right=lines(d.text2),length=Math.max(left.length,right.length);
  while(left.length<length)left.push('');while(right.length<length)right.push('');
  return chunks(left).map((l,i)=>({kind:'overlap',columns:[{actor:d.actor.trim(),lines:l},{actor:d.actor2.trim(),lines:chunks(right)[i]}]}));
 }
 return chunks(lines(d.text)).map(l=>({kind:'solo',columns:[{actor:d.actor.trim(),lines:l}]}));
}
// Group only adjacent Word body rows with one approved line each, identical actor,
 // no table/page boundary, no manual split. PDF reading order stays unverified.
export function canGroupSoloRows(first,second,a,b,{requireConfirmed=true}={}){
 if(!first||!second||first.kind!=='lyric'||second.kind!=='lyric'||!first.sequenceGroup||first.sequenceGroup!==second.sequenceGroup)return false;
 if(!a||!b||a.mode!=='solo'||b.mode!=='solo'||a.keepSeparate||b.keepSeparate)return false;
 if(requireConfirmed&&(!a.confirmed||!b.confirmed))return false;
 return nonblank(a.actor)&&a.actor.trim()===b.actor?.trim()&&nonblank(a.text)&&nonblank(b.text)&&lines(a.text).length===1&&lines(b.text).length===1&&!cueProblems(first,{...a,confirmed:true}).length&&!cueProblems(second,{...b,confirmed:true}).length;
}
export function buildCaptionDraft({rows,approval,drafts,title,productionId,revision='studio-1',source}){
 if(!nonblank(title)||!nonblank(productionId))throw Error('작품 정보가 필요합니다.');
 const annotated=prepareRows(rows,approval);
 const problems=annotated.flatMap(r=>cueProblems(r,drafts[r.id]).map(message=>({id:r.id,message})));
 if(problems.length) return {problems,deck:null};
 const scenes=[],blocks=[],frames=[];let scene=null,act=1;
 function addScene(label,number){
  scene={id:'scene-'+(scenes.length+1),act,label,...(number?{number}:{})};scenes.push(scene);
 }
 addScene('전체 대본');
 const pushFrame=(block,kind,columns,ordinal,ids)=>{frames.push({id:block.id+'-cue-'+ordinal,blockId:block.id,kind,trigger:columns[0]?.lines.find(nonblank)??'BLACK',columns,...(ids?{sourceBlockIds:ids}:{})})};
 const covered=new Set();
 for(const [rowIndex,row] of annotated.entries()){
  const id='source-'+row.id,kind=row.kind,d=drafts[row.id]??initialCueDraft(row,kind);
  if(kind==='heading'){
   const m=row.text.trim().match(/^([12])\s*막(?:\s|$|[:：])/);if(m)act=Number(m[1]);
   const number=row.text.match(/\bM\d{1,3}\b/i)?.[0]?.toUpperCase();addScene(row.text.trim(),number);
  }
  // Preserve the exact imported row, including speaker labels, punctuation and empty lines.
  const block={id,sceneId:scene.id,kind:kind==='blank'?'direction':kind,actor:kind==='lyric'?(d.mode==='overlap'?d.actor.trim()+' / '+d.actor2.trim():d.actor.trim()):kind==='nar'?'NAR':kind==='dialogue'?(sourceActorPrefix(row.text)?.actor??''):'',text:row.text,sourceRef:{rowId:row.id,location:row.location},...(row.runs?.length?{runs:row.runs.map(runFlags)}:{})};
  blocks.push(block);
  // Drama and NAR stay in the original reader order as BLACK holds.
  if(!['lyric','place'].includes(kind)||covered.has(row.id))continue;
  const following=annotated[rowIndex+1],nextDraft=following&&drafts[following.id];
  if(canGroupSoloRows(row,following,d,nextDraft)){
   pushFrame(block,'solo',[{actor:d.actor.trim(),lines:[d.text,nextDraft.text]}],1,[id,'source-'+following.id]);covered.add(following.id);continue;
  }
  const output=previewDraftFrames(row,d);
  output.forEach((f,i)=>pushFrame(block,f.kind,f.columns,i+1,output.length===1?[id]:undefined));
 }
 if(!frames.length)throw Error('송출할 가사 또는 시간·장소가 없습니다.');
 // Multiple frames on one original row are supported by the v1 schema as legacy anchors,
 // but their source subranges require additional review in the existing source-group UI.
 const deck=validatePackage({schemaVersion:1,productionId,title:title.trim(),revision,scenes,blocks,frames,sourceFiles:source?[source]:[],reviewStatus:'draft-rehearsal'});
 return {problems:[],deck};
}
