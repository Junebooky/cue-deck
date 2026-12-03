import {evidenceRows} from './document-evidence.mjs';
import {buildReaderSteps} from './reader-steps.mjs';
// Use only exact provenance of a locally compiled deck, not lyric search.
export function buildSourceLinks(evidence,deck){
 const rows=evidenceRows(evidence),byId=new Map(rows.map(r=>[r.id,r])),byRow=new Map(),byStep=new Map();
 if(!deck)return {byRow,byStep,invalid:[]};
 const invalid=[],blocks=new Map(deck.blocks.map(b=>[b.id,b]));
 const bound=deck.sourceFiles?.some(f=>f.sha256===evidence.source.sha256?.toLowerCase());
 for(const [index,step] of buildReaderSteps(deck).steps.entries()){
  try{
   if(!bound)throw Error('원본 해시 불일치');
   const frame=step.kind==='cue'?deck.frames[step.index]:null;
   const allowed=new Set((frame?.sourceBlockIds??[step.blockId]).flatMap(id=>blocks.get(id)?.sourceRef?.rowIds??[]));
   if(!allowed.size||[...allowed].some(id=>!byId.has(id)))throw Error('원본 블록 연결 오류');
   let refs=[];
   if(step.kind==='hold'||frame?.kind==='black'){
    refs=[...allowed].map(rowId=>({rowId,start:0,end:byId.get(rowId).text.length,actor:blocks.get(step.blockId)?.actor??''}));
   }else{
    if(!Array.isArray(frame?.sourceTrace)||!frame.sourceTrace.length)throw Error('원본 범위 누락');
    for(const lane of frame.sourceTrace){
     if(!Array.isArray(lane.lines))throw Error('원본 가창 범위 오류');
     for(const line of lane.lines){
      if(!Array.isArray(line.refs))throw Error('원본 범위 누락');
      let text='';
      for(const r of line.refs){
       const row=byId.get(r.rowId);
       if(!row||!allowed.has(r.rowId)||row.ocrRequired||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.end>row.text.length)throw Error('원본 범위 오류');
       text+=row.text.slice(r.start,r.end);refs.push({...r,actor:lane.actor});
      }
      if(text!==line.text)throw Error('원본 문구 불일치');
     }
    }
   }
   if(!refs.length)throw Error('원본 연결 없음');
   const rowIds=[...new Set(refs.map(r=>r.rowId))];
   const target={key:step.key,index,refs,rowIds,locations:rowIds.map(id=>byId.get(id).location)};
   byStep.set(step.key,target);
   for(const id of rowIds){const list=byRow.get(id)??[];list.push(target);byRow.set(id,list)}
  }catch(e){invalid.push({key:step.key,reason:e.message})}
 }
 return {byRow,byStep,invalid};
}
export function issueSourceTarget(issue,rows){
 const map=new Map(rows.map(r=>[r.id,r])),rowIds=[...new Set(issue?.rowIds??[])].filter(id=>map.has(id));
 return rowIds.length?{key:issue.id,rowIds,refs:[],locations:rowIds.map(id=>map.get(id).location)}:null;
}
export function wordSectionIndex(sections){
 const map=new Map();
 const visit=(blocks,i)=>{for(const b of blocks){if(b.kind==='paragraph')map.set(b.id,i);else for(const r of b.rows)for(const c of r.cells)visit(c.blocks,i)}};
 sections.forEach(visit);return map;
}
// PDF.js text items give approximate baseline rectangles, not glyph bounds.
// Skip unsupported vertical/skewed items; never invent a rectangle for OCR.
export function pdfItemBoxes(rows,page,convert){
 const boxes=[];
 for(const row of rows){
  if(row.pageRef?.number!==page||row.ocrRequired)continue;
  let offset=0;
  for(const item of row.pdfItems??[]){
   const start=offset;offset+=item.text.length;
   const t=item.transform??[],w=item.width,h=item.height;
   if(!item.text.trim()||t.length!==6||!t.every(Number.isFinite)||!Number.isFinite(w)||w<=0||!Number.isFinite(h)||h<=0||t[0]<=0||Math.abs(t[1])>.001||Math.abs(t[2])>.001||t[3]<=0)continue;
   const points=[[t[4],t[5]],[t[4]+w,t[5]],[t[4],t[5]+h],[t[4]+w,t[5]+h]].map(([x,y])=>convert(x,y));
   if(points.some(p=>!p.every(Number.isFinite)))continue;
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
   boxes.push({rowId:row.id,itemId:item.id,start,end:offset,x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)});
  }
 }
 return boxes;
}
export function hitPdfRows(boxes,x,y){
 return [...new Set(boxes.filter(b=>x>=b.x&&x<=b.x+b.width&&y>=b.y&&y<=b.y+b.height).map(b=>b.rowId))];
}
export function targetPdfBoxes(boxes,target){
 if(!target)return [];
 const ids=new Set(target.rowIds),refs=target.refs??[];
 return boxes.filter(b=>ids.has(b.rowId)&&(!refs.length||refs.some(r=>r.rowId===b.rowId&&r.start<b.end&&r.end>b.start)));
}
