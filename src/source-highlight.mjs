// Read-only source highlighting. All offsets are half-open UTF-16 ranges.
const boundary=(text,n)=>n===0||n===text.length||!(text.charCodeAt(n)>=0xDC00&&text.charCodeAt(n)<=0xDFFF&&text.charCodeAt(n-1)>=0xD800&&text.charCodeAt(n-1)<=0xDBFF);
export function sourceHighlightRanges(text,rowId,target){
 if(!target?.rowIds?.includes(rowId))return [];
 if(!target.refs?.length)return text.length?[{start:0,end:text.length}]:[];
 const ranges=target.refs.filter(r=>r.rowId===rowId&&Number.isSafeInteger(r.start)&&Number.isSafeInteger(r.end)&&r.start>=0&&r.end>r.start&&r.end<=text.length&&boundary(text,r.start)&&boundary(text,r.end)).map(({start,end})=>({start,end})).sort((a,b)=>a.start-b.start||a.end-b.end);
 const merged=[];for(const r of ranges){const last=merged.at(-1);if(last&&r.start<=last.end)last.end=Math.max(last.end,r.end);else merged.push({...r})}return merged;
}
// Retain original formatting run boundaries; split only the displayed text.
export function highlightedWordRuns(block,target){
 const text=block.text,ranges=sourceHighlightRanges(text,block.id,target);
 const runs=block.runs?.length&&block.runs.map(r=>r.text).join('')===text?block.runs:[{text,format:{}}];
 let offset=0;
 return runs.map(run=>{
  const start=offset,end=start+run.text.length;offset=end;
  const cuts=[...new Set([start,end,...ranges.flatMap(r=>[r.start,r.end]).filter(n=>n>start&&n<end)])].sort((a,b)=>a-b);
  return {...run,segments:cuts.slice(0,-1).map((s,i)=>({text:text.slice(s,cuts[i+1]),highlight:ranges.some(r=>s>=r.start&&cuts[i+1]<=r.end),start:s,end:cuts[i+1]}))};
 });
}
export function pdfHighlightRects(boxes,display,width,height){
 if(![display,width,height].every(v=>Number.isFinite(v)&&v>0))return [];
 return boxes.flatMap(b=>{
  if(![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return [];
  const x=Math.max(0,b.x*display),y=Math.max(0,b.y*display),right=Math.min(width,(b.x+b.width)*display),bottom=Math.min(height,(b.y+b.height)*display);
  return right>x&&bottom>y?[{...b,left:x,top:y,width:right-x,height:bottom-y}]:[];
 });
}
// A partial item highlight is explicitly approximate. Report missing supported
// positions separately; never manufacture geometry from character widths.
export function pdfHighlightIncomplete(rows,page,target,boxes){
 if(!target)return false;
 return rows.filter(r=>r.pageRef?.number===page&&target.rowIds.includes(r.id)).some(row=>{
  const ranges=sourceHighlightRanges(row.text,row.id,target);
  if(row.ocrRequired||!ranges.length)return true;
  const covered=boxes.filter(b=>b.rowId===row.id).sort((a,b)=>a.start-b.start);
  return ranges.some(r=>{let cursor=r.start;for(const b of covered){if(b.end<=cursor||b.start>=r.end)continue;if(b.start>cursor&&row.text.slice(cursor,Math.min(b.start,r.end)).trim())return true;cursor=Math.max(cursor,Math.min(b.end,r.end));if(cursor>=r.end)return false}return !!row.text.slice(cursor,r.end).trim()});
 });
}
