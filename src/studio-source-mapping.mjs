import {validatePackage} from './model.mjs';
import {evidenceRows} from './document-evidence.mjs';
import {sha256Bytes,originalKey} from './studio-original.mjs';
import {auditOperatorEdits} from './studio-operator-audit.mjs';
import {buildReaderSteps} from './reader-steps.mjs';

const fail=m=>{throw Error(m)};
const hash=value=>sha256Bytes(new TextEncoder().encode(JSON.stringify(value)));
const clean=s=>s.replace(/\s/gu,'');
const boundary=(text,i)=>i===0||i===text.length||!(text.charCodeAt(i)>=0xdc00&&text.charCodeAt(i)<=0xdfff&&text.charCodeAt(i-1)>=0xd800&&text.charCodeAt(i-1)<=0xdbff);
const MAX_ROWS=30000,MAX_CHARS=3000000,MAX_MATCHES=20,MIN_CHARS=6;
function sourceRows(evidence){
 if(evidence?.schemaVersion!==1||evidence.artifactType!=='cue-deck-source-evidence'||!['pdf','docx'].includes(evidence.type))fail('원본 증거 파일 형식 오류');
 originalKey(evidence.source?.sha256);
 const rows=evidenceRows(evidence),seen=new Set();
 if(!rows.length||rows.length>MAX_ROWS)fail('원본 문단 수 제한을 확인하세요.');
 let total=0;
 for(const r of rows){
  if(typeof r.id!=='string'||!r.id||seen.has(r.id)||typeof r.text!=='string'||typeof r.location!=='string')fail('원본 문단 식별 정보 오류');
  seen.add(r.id);total+=r.text.length;
 }
 if(total>MAX_CHARS)fail('원본 텍스트 크기 제한을 확인하세요.');
 return rows;
}
function groupKey(row,type){
 if(type==='pdf')return row.pageRef?.number==null?null:'page:'+row.pageRef.number;
 return row.tablePath?.length?'cell:'+JSON.stringify(row.tablePath):row.sequenceGroup??null;
}
// A candidate may cross adjacent extracted rows in the same page/body/cell,
// never OCR, page or cell boundaries. Preserve UTF-16 offsets, not guessed glyphs.
function segments(rows,type){
 const out=[];let segment=null;
 for(const [index,row] of rows.entries()){
  const key=groupKey(row,type);
  if(row.ocrRequired||key===null){segment=null;continue}
  if(!segment||segment.key!==key){segment={key,text:'',spans:[]};out.push(segment)}
  const start=segment.text.length,offsets=[];
  for(let i=0;i<row.text.length;){
   const ch=String.fromCodePoint(row.text.codePointAt(i));
   if(!/\s/u.test(ch)){for(let j=0;j<ch.length;j++)offsets.push(i+j)}
   i+=ch.length;
  }
  const text=clean(row.text);segment.text+=text;
  if(text)segment.spans.push({row,index,start,end:start+text.length,offsets});
 }
 return out;
}
function findCandidates(text,parts){
 const needle=clean(text);
 if(needle.length<MIN_CHARS)return {status:'short-text',candidates:[],truncated:false};
 const candidates=[];let truncated=false;
 outer:for(const s of parts){
  for(let at=s.text.indexOf(needle);at!==-1;at=s.text.indexOf(needle,at+1)){
   const end=at+needle.length;
   if(!boundary(s.text,at)||!boundary(s.text,end))continue;
   const spans=s.spans.filter(p=>p.start<end&&p.end>at);
   if(!spans.length||spans.at(-1).index-spans[0].index>=4)continue;
   const refs=spans.map(p=>({rowId:p.row.id,start:p.offsets[Math.max(at,p.start)-p.start],end:p.offsets[Math.min(end,p.end)-p.start-1]+1}));
   if(candidates.length===MAX_MATCHES){truncated=true;break outer}
   candidates.push({refs,locations:spans.map(p=>p.row.location)});
  }
 }
 return {status:!candidates.length?'not-found':candidates.length===1&&!truncated?'unique-candidate':'ambiguous',candidates,truncated};
}
const bindingOf=async(d,e,rows)=>({
 sourceSha256:e.source.sha256.toLowerCase(),sourceType:e.type,
 evidenceSha256:await hash(rows),deckSha256:await hash({productionId:d.productionId,revision:d.revision,scenes:d.scenes,blocks:d.blocks,frames:d.frames,sourceFiles:d.sourceFiles??null,showHistory:d.showHistory??null})
});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function checkedRefs(refs,rows){
 if(!Array.isArray(refs)||!refs.length||refs.length>30)fail('원본 범위를 선택하세요.');
 const lookup=new Map(rows.map((r,i)=>[r.id,{...r,index:i}]));let last=null;
 return refs.map(r=>{
  const row=lookup.get(r?.rowId);
  if(!row||row.ocrRequired||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.end>row.text.length||!boundary(row.text,r.start)||!boundary(row.text,r.end)||!row.text.slice(r.start,r.end).trim())fail('원본 범위 오류');
  if(last&&(row.index<last.index||row.index===last.index&&r.start<last.end))fail('원본 범위 순서 또는 중복 오류');
  last={index:row.index,end:r.end};return {rowId:row.id,start:r.start,end:r.end};
 });
}
// Proposals are NOT verified provenance. Only an explicit operator decision
// can create a confirmed sidecar range; neither path writes to the show.
export async function buildSourceMapping(deck,evidence,review=null){
 const d=validatePackage(deck),rows=sourceRows(evidence),binding=await bindingOf(d,evidence,rows),parts=segments(rows,evidence.type);
 const audit=auditOperatorEdits(d),editById=new Map(audit.cues.map(c=>[c.id,c])),byBlock=new Map(d.blocks.map(b=>[b.id,b])),byRow=new Map(rows.map(r=>[r.id,r]));
 const decisions=new Map();
 if(review!==null){
  if(review?.artifactType!=='cue-deck-source-map-review'||review.schemaVersion!==1||!same(review.binding,binding)||!Array.isArray(review.decisions)||review.decisions.length>d.blocks.length)fail('대본 또는 원본이 변경되었습니다. 연결을 다시 검수하세요.');
  for(const item of review.decisions){
   if(!byBlock.has(item?.blockId)||decisions.has(item.blockId)||!['confirm','unlinked'].includes(item.action)||typeof item.reason!=='string'||!item.reason.trim()||item.reason.length>500)fail('원본 연결 검수 결정 오류');
   if(item.action==='unlinked'&&item.refs!==undefined)fail('연결하지 않는 결정에 범위를 지정할 수 없습니다.');
   const refs=item.action==='confirm'?checkedRefs(item.refs,rows):[];
   decisions.set(item.blockId,{blockId:item.blockId,action:item.action,reason:item.reason.trim(),refs});
  }
 }
 const blocks=d.blocks.map(b=>{
  const decision=decisions.get(b.id),proposal=findCandidates(b.text,parts);
  if(!decision)return {blockId:b.id,kind:b.kind,...proposal,refs:[],locations:[]};
  return {blockId:b.id,kind:b.kind,...proposal,status:decision.action==='confirm'?'confirmed':'unlinked',refs:decision.refs,locations:[...new Set(decision.refs.map(r=>byRow.get(r.rowId).location))],reason:decision.reason};
 });
 const byMapping=new Map(blocks.map(b=>[b.blockId,b]));
 const steps=buildReaderSteps(d).steps.map(step=>{
  const f=step.kind==='cue'?d.frames[step.index]:null;
  const ids=f?.sourceBlockIds??[step.blockId],mapped=ids.map(id=>byMapping.get(id));
  // The anchor of a legacy lyric frame is not proof of its complete coverage.
  const coverage=f?.operatorInserted?'inserted-anchor':f&&!f.sourceBlockIds&&['solo','overlap'].includes(f.kind)?'legacy-anchor':'explicit';
  const status=mapped.every(m=>m.status==='confirmed')?(coverage==='legacy-anchor'?'anchor-confirmed':'confirmed'):mapped.some(m=>m.status==='confirmed')?'partial':mapped.every(m=>m.status==='unlinked')?'unlinked':'review';
  return {key:step.key,kind:step.kind,frameId:f?.id??null,position:f?step.index+1:null,blockIds:ids,coverage,status,operatorProtected:f?editById.get(f.id).protected:false};
 });
 const counts={};for(const b of blocks)counts[b.status]=(counts[b.status]??0)+1;
 return {artifactType:'cue-deck-source-map',schemaVersion:1,binding,counts,blocks,steps,deleted:audit.deleted,notes:['All exact matches are proposals until explicitly confirmed. Repeated, short, OCR and unmatched text are not guessed.','Match uses original block text with whitespace removed, not edited audience text; actor, song order and timing are not inferred.','A legacy anchor is not full cue coverage. Confirmed links are operator decisions, not sourceTrace or a replacement for the original show.','The map is read-only and bound to the source hash, evidence rows and show content/history. Never overwrite or activate a deck.']};
}
export function sourceMappingTarget(mapping,stepKey){
 const step=mapping?.steps?.find(s=>s.key===stepKey);
 if(!step||!['confirmed','anchor-confirmed'].includes(step.status))return null;
 const blocks=new Map(mapping.blocks.map(b=>[b.blockId,b]));
 const refs=step.blockIds.flatMap(id=>blocks.get(id).refs);
 return {key:step.key,coverage:step.coverage,refs,rowIds:[...new Set(refs.map(r=>r.rowId))],locations:[...new Set(step.blockIds.flatMap(id=>blocks.get(id).locations))]};
}
