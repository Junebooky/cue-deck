// Geometry is evidence, not a decision about singing or reading order.
const finite=n=>Number.isFinite(n);
function itemBox(item){
 const t=item.transform??[],w=item.width,h=item.height;
 if(!item.text.trim()||t.length!==6||!t.every(finite)||!finite(w)||w<=0||!finite(h)||h<=0||t[0]<=0||t[3]<=0||Math.abs(t[1])>.001||Math.abs(t[2])>.001||item.direction==='rtl'||item.direction==='ttb')return null;
 return {x:t[4],right:t[4]+w,y:t[5],height:h};
}
function rowGeometry(row,index){
 const items=(row.pdfItems??[]).filter(i=>i.text.trim());if(!items.length||row.ocrRequired||row.pageRef?.rotation!==0)return null;
 const boxes=items.map(itemBox);if(boxes.some(b=>!b))return null;
 const y=boxes[0].y,h=Math.min(...boxes.map(b=>b.height));
 if(boxes.some(b=>Math.abs(b.y-y)>Math.max(1,h*.25)))return null;
 const ordered=[...boxes].sort((a,b)=>a.x-b.x),segments=[];let part=null;
 for(const b of ordered){if(!part||b.x-part.right>Math.max(18,h*1.8)){part={x:b.x,right:b.right};segments.push(part)}else part.right=Math.max(part.right,b.right)}
 return {rowId:row.id,index,page:row.pageRef.number,y,height:h,x:ordered[0].x,right:Math.max(...ordered.map(b=>b.right)),segments};
}
export function pdfStructure(rows){
 const pages=new Map(),inline=[];
 rows.forEach((r,i)=>{const g=rowGeometry(r,i);if(!g)return;const list=pages.get(g.page)??[];list.push(g);pages.set(g.page,list);if(g.segments.length>1)inline.push({id:'inline-'+r.id,rowIds:[r.id],segments:g.segments,page:g.page})});
 const bands=[];
 for(const [page,items] of pages){
  const sorted=[...items].sort((a,b)=>b.y-a.y||a.x-b.x),groups=[];let group=[];
  for(const g of sorted){const first=group[0];if(first&&Math.abs(first.y-g.y)>Math.max(1,Math.min(first.height,g.height)*.25)){groups.push(group);group=[]}group.push(g)}if(group.length)groups.push(group);
  for(const members of groups){
   if(members.length<2)continue;
   const physical=[...members].sort((a,b)=>a.x-b.x);
   if(physical.some((g,i)=>i&&g.x-physical[i-1].right<Math.max(12,Math.min(g.height,physical[i-1].height))))continue;
   const source=[...members].sort((a,b)=>a.index-b.index);
   const contiguous=source.every((g,i)=>g.index===source[0].index+i),leftToRight=source.every((g,i)=>g.rowId===physical[i].rowId);
   bands.push({id:'band-'+page+'-'+source[0].rowId,rowIds:source.map(g=>g.rowId),physicalOrder:physical.map(g=>g.rowId),page,contiguous,leftToRight,overlapCandidate:contiguous&&leftToRight&&physical.length<=3&&physical.every(g=>g.segments.length===1)});
  }
 }
 return {version:1,kind:'pdf',confidence:'geometry-candidates-only',bands,inline,formatPolicy:'font reference, family and transform-derived size are evidence; bold and color are unknown unless independently verified'};
}
export function wordStructure(rows){
 const tables=new Map();
 for(const row of rows){for(const p of row.tablePath??[]){
  let table=tables.get(p.tableId);if(!table){table={id:p.tableId,rows:new Map(),gridColumns:p.gridColumns??null};tables.set(p.tableId,table)}
  let r=table.rows.get(p.row);if(!r){r={row:p.row,gridBefore:p.gridBefore??null,gridAfter:p.gridAfter??null,cells:new Map()};table.rows.set(p.row,r)}
  let c=r.cells.get(p.cell);if(!c){c={cell:p.cell,gridSpan:p.gridSpan,vMerge:p.vMerge,rowIds:[]};r.cells.set(p.cell,c)}c.rowIds.push(row.id);
 }}
 return {version:1,kind:'docx',confidence:'physical-structure-only',tables:[...tables.values()].map(t=>({...t,rows:[...t.rows.values()].map(r=>({...r,cells:[...r.cells.values()]}))}))};
}
export function documentStructure(rows,type){return type==='pdf'?pdfStructure(rows):wordStructure(rows)}
