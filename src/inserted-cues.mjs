import {projectDrama} from './drama-edits.mjs';
import {buildCueGroups} from './cue-groups.mjs';
// Canonical frames use a real source boundary; virtual reader cards are never saved.
export function readerBlockId(frame,deck){
 if(!frame)return undefined;
 const earlier=deck?.frames.slice(0,deck.frames.findIndex(f=>f.id===frame.id))??[];
 // Legacy packages can contain multiple canonical cues at the same source.
 // If an insertion splits them, give the later one its own reader card too.
 return frame.operatorInserted||earlier.some(f=>f.operatorInserted&&f.blockId===frame.blockId)?'operator-view:'+frame.id:frame.blockId;
}
export function readerDeck(deck){
 if(!deck.frames.some(f=>f.operatorInserted))return deck.dramaEdits?projectDrama(deck,deck,buildCueGroups(deck).ranges):deck;
 const after=new Map(),used=new Set(deck.blocks.map(b=>b.id)),byId=new Map(deck.blocks.map(b=>[b.id,b]));
 for(const f of deck.frames){
  const id=readerBlockId(f,deck);
  if(id===f.blockId)continue;
  const source=byId.get(f.blockId);
  if(used.has(id))throw Error('추가 큐 화면 ID 충돌');
  used.add(id);
  const b={id,sceneId:source.sceneId,number:source.number,kind:'lyric',actor:f.columns.map(c=>c.actor).filter(Boolean).join(' / '),text:f.kind==='black'?f.trigger:f.columns.map(c=>c.lines.join('\n')).join('\n'),insertedFrameId:f.id};
  const list=after.get(source.id)??[];list.push(b);after.set(source.id,list);
 }
 const display={...deck,blocks:deck.blocks.flatMap(b=>[b,...(after.get(b.id)??[])]),frames:deck.frames.map(f=>{const id=readerBlockId(f,deck);return id!==f.blockId?{...f,operatorInserted:undefined,blockId:id,sourceBlockIds:[id]}:f})};
 return deck.dramaEdits?projectDrama(deck,display,buildCueGroups(deck).ranges):display;
}
