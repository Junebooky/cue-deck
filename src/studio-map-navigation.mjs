// Review units are source blocks, not cues. A shared block is reviewed once.
const resolved=b=>['confirmed','unlinked'].includes(b?.status);
export function mappingQueue(mapping){
 const blocks=new Map(mapping.blocks.map(b=>[b.blockId,b])),seen=new Set(),out=[];
 for(const step of mapping.steps){
  if(!step.frameId)continue;
  for(const blockId of step.blockIds){
   if(seen.has(blockId))continue;seen.add(blockId);
   const b=blocks.get(blockId);if(b)out.push({frameId:step.frameId,blockId,status:b.status,done:resolved(b)});
  }
 }
 return out;
}
export function filterMappingSteps(mapping,filter){
 const blocks=new Map(mapping.blocks.map(b=>[b.blockId,b]));
 return mapping.steps.filter(s=>s.frameId&&(filter==='all'||s.blockIds.some(id=>filter==='pending'?!resolved(blocks.get(id)):resolved(blocks.get(id)))));
}
export function nextMappingUnit(mapping,frameId,blockId){
 const queue=mappingQueue(mapping),at=queue.findIndex(u=>u.blockId===blockId);
 // Start after the saved block, wrap once, never return resolved blocks.
 const ordered=at<0?queue:[...queue.slice(at+1),...queue.slice(0,at)];
 return ordered.find(u=>!u.done)??null;
}
export function restoreMappingCursor(mapping,stored,initialFrameId){
 const steps=mapping.steps.filter(s=>s.frameId);
 const chosen=steps.find(s=>s.frameId===initialFrameId)??steps.find(s=>s.frameId===stored?.frameId);
 if(chosen)return {frameId:chosen.frameId,blockId:!initialFrameId&&chosen.blockIds.includes(stored?.blockId)?stored.blockId:chosen.blockIds[0],auto:stored?.auto!==false};
 const first=mappingQueue(mapping).find(u=>!u.done)??mappingQueue(mapping)[0];
 return {frameId:first?.frameId??'',blockId:first?.blockId??'',auto:stored?.auto!==false};
}
const key='cue-deck-source-map-navigation';
export function readMappingCursor(storage,binding){
 try{const value=JSON.parse(storage.getItem(key));return JSON.stringify(value?.binding)===JSON.stringify(binding)?value.cursor:null}catch{return null}
}
export function writeMappingCursor(storage,binding,cursor){
 try{storage.setItem(key,JSON.stringify({binding,cursor}));return true}catch{return false}
}
