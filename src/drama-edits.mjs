// Reader-only overlay keeps the imported source immutable and supports undo/redo.
const validId=id=>typeof id==='string'&&/^drama-[a-zA-Z0-9-]{8,100}$/.test(id);
export function readDramaEdits(deck){
 const e=deck.dramaEdits;
 if(e===undefined)return {added:[],removed:[]};
 if(!e||!Array.isArray(e.added)||!Array.isArray(e.removed))throw Error('드라마 편집 형식 오류');
 const known=new Map(deck.blocks.map(b=>[b.id,b]));
 for(const a of e.added){
  if(!a||!validId(a.id)||known.has(a.id)||!known.has(a.afterBlockId)||typeof a.actor!=='string'||!a.actor.trim()||a.actor.length>100||typeof a.text!=='string'||!a.text.trim()||a.text.length>4000)throw Error('추가 드라마 데이터 오류');
  known.set(a.id,{kind:'dialogue'});
 }
 if(new Set(e.removed).size!==e.removed.length||e.removed.some(id=>known.get(id)?.kind!=='dialogue'))throw Error('삭제 드라마 데이터 오류');
 const removed=new Set(e.removed);
 if(deck.frames.some(f=>!f.operatorInserted&&(removed.has(f.blockId)||f.sourceBlockIds?.some(id=>removed.has(id)))))throw Error('삭제 드라마에 연결된 송출 큐가 있습니다.');
 return e;
}
export function applyDramaEdit(deck,patch){
 const e=structuredClone(readDramaEdits(deck));
 const known=new Map([...deck.blocks,...e.added.map(a=>({...a,kind:'dialogue'}))].map(b=>[b.id,b]));
 if(patch.action==='add-drama'){
  if(!known.has(patch.afterBlockId)||e.removed.includes(patch.afterBlockId)||!validId(patch.blockId)||known.has(patch.blockId))throw Error('드라마 삽입 위치 오류');
  e.added.push({id:patch.blockId,afterBlockId:patch.afterBlockId,actor:typeof patch.actor==='string'?patch.actor.trim():patch.actor,text:typeof patch.text==='string'?patch.text.trim():patch.text});
  return {...deck,dramaEdits:e};
 }
 if(known.get(patch.blockId)?.kind!=='dialogue'||e.removed.includes(patch.blockId))throw Error('삭제할 드라마를 찾을 수 없습니다.');
 const anchored=deck.frames.filter(f=>!f.operatorInserted&&(f.blockId===patch.blockId||f.sourceBlockIds?.includes(patch.blockId)));
 if(anchored.some(f=>f.kind!=='black'||(f.sourceBlockIds?.length??1)!==1))throw Error('복합 큐에 연결된 드라마는 먼저 송출 큐를 확인하세요.');
 const ids=new Set(anchored.map(f=>f.id)),frames=deck.frames.filter(f=>!ids.has(f.id));
 if(!frames.length)throw Error('마지막 송출 큐는 삭제할 수 없습니다.');
 e.removed.push(patch.blockId);
 return {...deck,dramaEdits:e,frames};
}
export function projectDrama(deck,display,ranges){
 if(!deck.dramaEdits)return display;
 const {added,removed}=readDramaEdits(deck),hidden=new Set(removed),after=new Map(),known=new Map(deck.blocks.map(b=>[b.id,b]));
 const boundary=new Map();
 for(const ids of ranges.values())if(ids.length>1)for(const id of ids)boundary.set(id,ids.at(-1));
 for(const a of added){
  const source=known.get(a.afterBlockId);
  const b={id:a.id,sceneId:source.sceneId,number:source.number,kind:'dialogue',actor:a.actor,text:a.text,operatorDrama:true};
  known.set(b.id,b);
  const anchor=boundary.get(a.afterBlockId)??a.afterBlockId;
  const list=after.get(anchor)??[];list.push(b);after.set(anchor,list);
 }
 const blocks=[];
 const emit=b=>{if(!hidden.has(b.id))blocks.push(b);for(const child of after.get(b.id)??[])emit(child)};
 for(const b of display.blocks)emit(b);
 return {...display,blocks};
}
