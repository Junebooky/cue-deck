// Source evidence only. No interpretation, cue creation, or playback mutation.
export const MAX_DOCUMENT_BYTES=30*1024*1024;
export const MAX_XML_BYTES=20*1024*1024;
export const MAX_PDF_PAGES=500;
export function documentType(name,bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX_DOCUMENT_BYTES)throw Error('파일은 30 MB 이하의 PDF 또는 DOCX여야 합니다.');
 const ext=name.toLowerCase().split('.').pop();
 const pdf=new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-');
 const zip=bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===3&&bytes[3]===4;
 if(ext==='pdf'&&pdf)return 'pdf';
 if(ext==='docx'&&zip)return 'docx';
 throw Error('파일 확장자와 실제 형식이 일치하지 않습니다. DOC 파일은 DOCX로 저장해 주세요.');
}
export function pdfPageEvidence(number,viewport,content){
 const items=content.items.flatMap((item,index)=>{
  if(typeof item.str!=='string')return [];
  const font=content.styles[item.fontName];
  return [{id:'p'+number+'-i'+index,text:item.str,hasEOL:!!item.hasEOL,fontRef:item.fontName??null,fontFamily:font?.fontFamily??null,fontSizeHint:Array.isArray(item.transform)&&item.transform.length===6&&item.transform.every(Number.isFinite)?Math.hypot(item.transform[2],item.transform[3]):null,transform:Array.from(item.transform??[]),width:item.width??null,height:item.height??null,direction:item.dir??null,bold:null,color:null}];
 });
 return {number,width:viewport.width,height:viewport.height,rotation:viewport.rotation,items,needsOCR:!items.some(i=>i.text.trim()),readingOrder:'pdf-content-order-unverified'};
}
export function pdfLines(page){
 // Evidence display only: respect extractor line-end markers without reordering.
 const lines=[];let text='',ids=[];
 for(const i of page.items){text+=i.text;ids.push(i.id);if(i.hasEOL){lines.push({text,ids});text='';ids=[]}}
 if(ids.length)lines.push({text,ids});
 return lines;
}
export function evidenceRows(doc){
 if(doc.type==='pdf')return doc.pages.flatMap(p=>{
  const pageRef={number:p.number,width:p.width,height:p.height,rotation:p.rotation,readingOrder:p.readingOrder??'pdf-content-order-unverified'};
  if(p.needsOCR)return [{id:'page-'+p.number,location:'p.'+p.number,text:'[텍스트 추출 불가 · OCR 필요]',runs:[],ocrRequired:true,pageRef}];
  const items=new Map(p.items.map(i=>[i.id,i]));
  return pdfLines(p).map((l,i)=>({id:'p'+p.number+'-line'+i,location:'p.'+p.number+' · '+(i+1),text:l.text,runs:[],pageRef,pdfItems:l.ids.map(id=>items.get(id))}));
 });
 const result=[];
 function walk(nodes,body=false,tablePath=[]){let segment=0;for(const n of nodes){
  if(n.kind==='paragraph')result.push({id:n.id,location:n.id,text:n.text,runs:n.runs,style:n.style,styleName:n.styleName,alignment:n.alignment,...(body?{sequenceGroup:'body-'+segment}:{}),...(tablePath.length?{tablePath}:{})});
  else{segment++;for(const [r,row] of n.rows.entries())for(const [c,cell] of row.cells.entries())walk(cell.blocks,false,[...tablePath,{tableId:n.id,row:r,cell:c,gridSpan:cell.gridSpan??null,vMerge:cell.vMerge??null,...(n.gridColumns!=null?{gridColumns:n.gridColumns}:{}),...(row.gridBefore!=null?{gridBefore:row.gridBefore}:{}),...(row.gridAfter!=null?{gridAfter:row.gridAfter}:{})}]);segment++}
 }}
 walk(doc.blocks,true);return result;
}
