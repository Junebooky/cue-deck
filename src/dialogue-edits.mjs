// Keep the imported source immutable; these are working-copy reader edits.
import {buildCueGroups} from './cue-groups.mjs';
const idPattern=/^operator-dialogue-[a-zA-Z0-9-]{8,100}$/;
const fail=()=>{throw Error('드라마 편집 정보 오류')};
export function dialogueEdits(deck){
 const value=deck.dialogueEdits;
 if(value===undefined)return {added:[],hidden:[]};
 if(!value||!Array.isArray(value.added)||!Array.isArray(value.hidden))fail();
 const blocks=new Map(deck.blocks.map(b=>[b.id,b]));
 for(const a of value.added){
  if(!a||typeof a.id!=='string'||!idPattern.test(a.id)||blocks.has(a.id)||!blocks.has(a.afterId)||typeof a.actor!=='string'||a.actor.length>100||typeof a.text!=='string'||!a.text.trim()||a.text.length>4000)fail();
  blocks.set(a.id,{kind:'dialogue'});
 }
 const hidden=new Set(value.hidden);
 if(hidden.size!==value.hidden.length||value.hidden.some(id=>blocks.get(id)?.kind!=='dialogue'))fail();
 if(deck.frames.some(f=>!f.operatorInserted&&hidden.has(f.blockId)))fail();
 return value;
}
export function dialogueReader(deck){
 const {added,hidden}=dialogueEdits(deck),blocks=[...deck.blocks];
 for(const a of added){
  const i=blocks.findIndex(b=>b.id===a.afterId);
  if(i<0)fail();
  const anchor=blocks[i];
  blocks.splice(i+1,0,{id:a.id,sceneId:anchor.sceneId,number:anchor.number,kind:'dialogue',actor:a.actor,text:a.text,operatorDialogue:true});
 }
 return {...deck,blocks:blocks.filter(b=>!hidden.includes(b.id))};
}
export function applyDialogueEdit(deck,patch){
 const current=dialogueEdits(deck),visible=dialogueReader(deck).blocks;
 if(patch.action==='add-dialogue'){
  const anchor=visible.find(b=>b.id===patch.afterBlockId);
  if(!anchor||typeof patch.blockId!=='string'||!idPattern.test(patch.blockId)||visible.some(b=>b.id===patch.blockId)||typeof patch.actor!=='string'||patch.actor.length>100||typeof patch.text!=='string'||!patch.text.trim()||patch.text.length>4000)fail();
  if([...buildCueGroups(deck).ranges.values()].some(ids=>ids.includes(anchor.id)&&ids.at(-1)!==anchor.id))throw Error('가사 그룹 마지막 카드 뒤에 드라마를 추가하세요.');
  return {...deck,dialogueEdits:{...current,added:[...current.added,{id:patch.blockId,afterId:anchor.id,actor:patch.actor.trim(),text:patch.text.trim()}]}};
 }
 if(patch.action==='delete-dialogue'){
  const target=visible.find(b=>b.id===patch.blockId&&b.kind==='dialogue');
  if(!target)throw Error('드라마 카드를 찾을 수 없습니다.');
  // A source-owned BLACK belongs to the removed dialogue; independent inserted cues stay.
  const frames=deck.frames.filter(f=>f.operatorInserted||f.blockId!==target.id);
  if(!frames.length)throw Error('마지막 송출 큐가 연결된 드라마는 삭제할 수 없습니다.');
  return {...deck,frames,dialogueEdits:{...current,hidden:[...current.hidden,target.id]}};
 }
 fail();
}
