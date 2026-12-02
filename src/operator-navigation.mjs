// Navigation is read-only: no playback commands or audience state here.
import {DEFAULT_STYLE,validStyle} from './caption-style.mjs';
export const MIN_READER_FONT=9,MAX_READER_FONT=28;
export const defaultPrefs={sceneOpen:true,sceneWidth:200,monitorWidth:430,fontSize:17,follow:true,followAnchor:'top',motionEnabled:true,motionSpeed:280,motionEffects:true,programFireworks:true,monitorMode:'readable',monitorStyle:{...DEFAULT_STYLE}};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function cleanPrefs(p={}){
 const n=(x,d,min,max)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,min,max):d;
 return {sceneOpen:p?.sceneOpen!==false,sceneWidth:n(p?.sceneWidth,200,150,340),monitorWidth:n(p?.monitorWidth,defaultPrefs.monitorWidth,260,600),fontSize:n(p?.fontSize,17,MIN_READER_FONT,MAX_READER_FONT),follow:p?.follow!==false,followAnchor:['top','ten','center'].includes(p?.followAnchor)?p.followAnchor:'top',motionEnabled:p?.motionEnabled!==false,motionSpeed:n(p?.motionSpeed,280,120,500),motionEffects:p?.motionEffects!==false,programFireworks:p?.programFireworks!==false,monitorMode:p?.monitorMode==='exact'?'exact':'readable',monitorStyle:validStyle(p?.monitorStyle)?{...DEFAULT_STYLE,...p.monitorStyle}:{...DEFAULT_STYLE}};
}
export function fitLayout(width,prefs){
 const p=cleanPrefs(prefs),available=Math.max(0,width),split=p.sceneOpen?20:10,centerMin=320;
 const left=p.sceneOpen?clamp(p.sceneWidth,150,Math.max(150,available-centerMin-260-split)):0;
 const right=clamp(p.monitorWidth,260,Math.max(260,available-left-centerMin-split));
 return {left,right};
}
export function buildNavigation(deck){
 const blockById=new Map(deck.blocks.map(b=>[b.id,b])), byBlock=new Map(), byScene=new Map(deck.scenes.map(s=>[s.id,{scene:s,blocks:[],cues:[],numbers:[]}]));
 for(const b of deck.blocks){const item=byScene.get(b.sceneId);if(item)item.blocks.push(b)}
 deck.frames.forEach((f,i)=>{const arr=byBlock.get(f.blockId)||[];arr.push(i);byBlock.set(f.blockId,arr);const item=byScene.get(blockById.get(f.blockId)?.sceneId);if(item)item.cues.push(i)});
 for(const item of byScene.values()){
   const names=Array.isArray(item.scene.numbers)?item.scene.numbers.filter(n=>typeof n==='string'&&n.trim()):[item.scene.number].filter(Boolean);
   item.numbers=names.map(label=>({label,blockId:(item.blocks.find(b=>b.kind==='heading'&&b.number===label)||item.blocks.find(b=>b.number===label)||item.blocks[0])?.id}));
 }
 return {blockById,byBlock,byScene};
}
const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g,' ').trim();
export function searchBlocks(blocks,query,frames=[]){
 const q=normalize(query);if(!q)return [];
 const edited=new Set(frames.filter(f=>f.operatorEdited&&[f.trigger,f.operatorCue?.text,f.operatorCue?.image?.path,...f.columns.flatMap(c=>[c.actor,c.lines.join(' '),...c.lines])].some(s=>normalize(s).includes(q))).map(f=>f.blockId));
 return blocks.filter(b=>edited.has(b.id)||[b.text,b.actor,b.number,...(b.sourceCells||[])].some(s=>normalize(s).includes(q))).map(b=>b.id);
}
export function cueTarget(index,selected,count){
 const sequential=index+1<count?index+1:null;
 const target=Number.isInteger(selected)&&selected>=0&&selected<count?selected:sequential;
 return {sequential,target,jump:target!==null&&target!==sequential};
}
// Collapse only source units before the actual reader cursor, never selected/next units.
export function pastUnit(unit,positions,currentId,protectedIds){
 const current=positions.get(currentId);
 return current!==undefined&&unit.blocks.length>0&&unit.blocks.every(b=>positions.has(b.id)&&positions.get(b.id)<current&&!protectedIds.has(b.id));
}
export function followScrollOffset(height,span,anchor='top'){
 // Reserve only a small top inset for the LIVE border. Clamp other anchor
 // choices so the next card stays visible whenever the two cards fit.
 const preferred=anchor==='center'?height*.5:anchor==='ten'?height*.10:Math.min(12,Math.max(6,height*.02));
 return Math.max(0,Math.min(preferred,height-span-12));
}
export function stepMatch(i,delta,count){return count?((i+delta)%count+count)%count:-1}
