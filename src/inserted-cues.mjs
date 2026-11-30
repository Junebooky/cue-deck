// Canonical frames use a real source boundary; virtual reader cards are never saved.
export const readerBlockId=frame=>frame?.operatorInserted?'operator-view:'+frame.id:frame?.blockId;
export function readerDeck(deck){
 if(!deck.frames.some(f=>f.operatorInserted))return deck;
 const after=new Map(),used=new Set(deck.blocks.map(b=>b.id)),byId=new Map(deck.blocks.map(b=>[b.id,b]));
 for(const f of deck.frames){
  if(!f.operatorInserted)continue;
  const source=byId.get(f.blockId),id=readerBlockId(f);
  if(used.has(id))throw Error('추가 큐 화면 ID 충돌');
  used.add(id);
  const b={id,sceneId:source.sceneId,number:source.number,kind:'lyric',actor:f.columns.map(c=>c.actor).filter(Boolean).join(' / '),text:f.kind==='black'?f.trigger:f.columns.map(c=>c.lines.join('\n')).join('\n'),insertedFrameId:f.id};
  const list=after.get(source.id)??[];list.push(b);after.set(source.id,list);
 }
 return {...deck,blocks:deck.blocks.flatMap(b=>[b,...(after.get(b.id)??[])]),frames:deck.frames.map(f=>f.operatorInserted?{...f,operatorInserted:undefined,blockId:readerBlockId(f),sourceBlockIds:[readerBlockId(f)]}:f)};
}
