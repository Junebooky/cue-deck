// Read-only projection. Never changes extracted text, paragraph IDs or analysis.
const spanValue=v=>v==null?1:/^[1-9]\d*$/.test(String(v))&&Number(v)<=128?Number(v):null;
const gapValue=v=>v==null?0:/^\d+$/.test(String(v))&&Number(v)<=128?Number(v):null;
const emptyContinuation=cell=>(cell.blocks??[]).every(b=>b.kind==='paragraph'&&b.text==='');
export function layoutWordTable(table){
 const physical=[];let uncertain=false,columns=0;
 for(const [r,row] of table.rows.entries()){
  const before=gapValue(row.gridBefore),after=gapValue(row.gridAfter);
  if(before===null||after===null)uncertain=true;
  let col=before??0;const cells=[];
  if(col)cells.push({key:'before-'+r,start:0,colSpan:col,rowSpan:1,gap:true});
  for(const [c,cell] of row.cells.entries()){
   const span=spanValue(cell.gridSpan);if(span===null)uncertain=true;
   cells.push({key:r+'-'+c,start:col,colSpan:span??1,rowSpan:1,cell,continuations:[]});col+=span??1;
  }
  if(after){cells.push({key:'after-'+r,start:col,colSpan:after,rowSpan:1,gap:true});col+=after}
  columns=Math.max(columns,col);physical.push(cells);
 }
 if(table.gridColumns!=null&&(!Number.isInteger(table.gridColumns)||table.gridColumns<1||table.gridColumns>128||columns>table.gridColumns))uncertain=true;
 else columns=Math.max(columns,table.gridColumns??0);
 for(const [r,cells] of physical.entries()){
  const end=cells.length?cells.at(-1).start+cells.at(-1).colSpan:0;
  if(end<columns)cells.push({key:'end-'+r,start:end,colSpan:columns-end,rowSpan:1,gap:true});
 }
 // Verify all vertical continuation spans and adjacency before hiding any cell.
 // Empty continuation paragraphs keep their source anchors at the merge owner.
 const result=[];let active=new Map();
 for(const row of physical){
  const next=new Map(),render=[];
  for(const entry of row){
   const e={...entry,continuations:[]};
   if(e.gap){render.push(e);continue}
   const mode=e.cell.vMerge,key=e.start+':'+e.colSpan;
   if(mode==='continue'){
    const owner=active.get(key);
    if(!owner||!emptyContinuation(e.cell)){uncertain=true;render.push(e);continue}
    owner.rowSpan++;owner.continuations.push(...(e.cell.blocks??[]));next.set(key,owner);
   }else{
    if(mode==='restart')next.set(key,e);else if(mode!=null)uncertain=true;
    render.push(e);
   }
  }
  result.push(render);active=next;
 }
 return {rows:uncertain?physical:result,columns,uncertain};
}
export function wordRunStyle(format={}){
 const color=typeof format.color==='string'&&/^[0-9a-f]{6}$/i.test(format.color)&&!format.themeColor?'#'+format.color:undefined;
 const size=Number.isFinite(format.sizePt)&&format.sizePt>0?Math.min(72,Math.max(5,format.sizePt))/11+'em':undefined;
 return {fontWeight:format.bold===true?700:format.bold===false?400:undefined,fontStyle:format.italic===true?'italic':format.italic===false?'normal':undefined,textDecoration:format.underline===true?'underline':undefined,color,fontSize:size};
}
export function wordAlignment(value){return ({left:'left',start:'left',center:'center',right:'right',end:'right',both:'justify'})[value]??'left'}
export function wordSections(blocks,limit=80){
 const sections=[];let current=[],count=0;
 const weight=b=>b.kind==='paragraph'?1:Math.max(1,b.rows.reduce((n,r)=>n+r.cells.reduce((m,c)=>m+c.blocks.reduce((k,x)=>k+weight(x),0),0),0));
 for(const block of blocks){const size=weight(block);if(current.length&&count+size>limit){sections.push(current);current=[];count=0}current.push(block);count+=size}
 if(current.length||!sections.length)sections.push(current);return sections;
}
