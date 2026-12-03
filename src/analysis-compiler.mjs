import {buildAnalysisRequest,validateAnalysisResult} from './analysis-protocol.mjs';
import {validatePackage} from './model.mjs';
import {buildReaderSteps} from './reader-steps.mjs';
import {sourceActorPrefix} from './studio-cast.mjs';
import {patternEvidence} from './studio-patterns.mjs';
const vocal=a=>a.kind==='lyric',caption=a=>['lyric','place'].includes(a.kind);
const nonblank=s=>typeof s==='string'&&s.trim().length>0;
const tableKey=r=>r.tablePath?.length?JSON.stringify([r.tablePath[0].tableId,r.tablePath[0].row]):null;
const rowKey=r=>JSON.stringify(r.tablePath??[]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const flags=r=>({text:r.text,...(typeof r.format?.bold==='boolean'?{bold:r.format.bold}:{}),...(typeof r.format?.italic==='boolean'?{italic:r.format.italic}:{}),...(r.format?.color&&!r.format.themeColor?{red:/^(FF0000|C00000|CC0000)$/i.test(r.format.color)}:{})});
const normalizeRuns=r=>r.runs?.length?r.runs.map(flags):r.text?[{text:r.text}]:[];
const signature=a=>JSON.stringify(a);
function collectTableRows(rows){
 const tables=new Map();
 for(const r of rows){const k=tableKey(r);if(!k)continue;const g=tables.get(k)??[];g.push(r);tables.set(k,g)}
 return tables;
}
function tableLanes(rows,byId){
 const cells=new Map();
 for(const row of rows){
  const p=row.tablePath[0];if(row.tablePath.length!==1||p.vMerge||p.gridSpan&&String(p.gridSpan)!=='1'||Number(p.gridBefore||0)!==0||Number(p.gridAfter||0)!==0)return null;
  const group=cells.get(p.cell)??[];group.push(row);cells.set(p.cell,group);
 }
 const groups=[...cells.values()];if(groups.length<2||groups.length>3||[...cells.keys()].some((c,i)=>c!==i)||rows[0].tablePath[0].gridColumns!=null&&rows[0].tablePath[0].gridColumns!==groups.length)return null;
 const single=groups.every(g=>g.length===1);
 if(!single&&!groups.every(g=>g.length===groups[0].length))return null;
 const lanes=[];
 for(const group of groups){
  const as=group.map(r=>byId.get(r.id));if(as.some(a=>a.kind!=='blank'&&(a.kind!=='lyric'||a.voiceMode!=='solo')))return null;
  const actors=new Set(as.flatMap(a=>a.parts?.filter(p=>p.role==='caption').map(p=>p.actor)??[]));
  if(actors.size>1)return null;if(!actors.size)continue;
  const actor=[...actors][0],lines=[];
  for(const [i,r] of group.entries()){const a=as[i],l=a.kind==='blank'?[blankLine()]:sourceLines(r,a,actor);if(!single&&l.length!==1)return null;lines.push(...l)}
  lanes.push({actor,lines});
 }
 return lanes.length&&new Set(lanes.map(l=>l.actor)).size===lanes.length?lanes:null;
}
function pdfBandLanes(group,byId){
 if(!group.every(r=>byId.get(r.id)?.kind==='lyric'&&byId.get(r.id)?.voiceMode==='solo'))return null;
 const lanes=group.flatMap(r=>voices(r,byId.get(r.id)));
 return lanes.length>=2&&lanes.length<=3&&lanes.every(l=>l.lines.length===1)&&new Set(lanes.map(l=>l.actor)).size===lanes.length?lanes:null;
}
// Ordinary, exact actor labels are source metadata, not omitted lyrics.
function exactSpeakerPrefix(row,a){
 if(a.kind!=='lyric'||a.voiceMode!=='solo'||!a.parts?.some(p=>p.role==='speaker'))return false;
 const first=a.parts.findIndex(p=>p.role==='caption');if(first<=0)return false;
 const before=a.parts.slice(0,first),after=a.parts.slice(first),start=after[0].start,actor=after[0].actor;
 if(!before.every(p=>p.role==='speaker'||p.role==='whitespace')||!after.every(p=>p.role==='caption'||p.role==='whitespace'))return false;
 const match=row.text.slice(0,start).match(/^\s*([^:\n\r：\t]{1,32})[:：\t][ \t]*$/u);
 return !!match&&match[1].trim()===actor&&sourceActorPrefix(row.text)?.actor===actor;
}
// Approval records are intentionally separate from the AI response. The signature
// ties each confirmation to the exact normalized assignment or table contents.
export function analysisReviewItems(evidence,confirmed,response){
 const request=buildAnalysisRequest(evidence),validated=validateAnalysisResult(request,confirmed,response);
 const rows=request.rows,byId=new Map(validated.assignments.map(a=>[a.id,a])),rowById=new Map(rows.map(r=>[r.id,r])),issues=[];
 const ask=(id,code,detail,value,extra={})=>issues.push({id,code,detail,signature:JSON.stringify(value),...extra});
 const evidencePatterns=patternEvidence(request),answerById=new Map(confirmed.answers.map(a=>[a.id,a.kind])),matched=new Map();
 for(const q of confirmed.questions??[]){if(!q.patternId)continue;const kind=answerById.get(q.id);for(const id of evidencePatterns.get(q.patternId)?.rowIds??[]){const list=matched.get(id)??[];list.push({patternId:q.patternId,kind});matched.set(id,list)}}
 for(const a of validated.assignments){
  const row=rowById.get(a.id);
  if(a.kind==='review'||a.voiceMode==='unresolved')ask('row:'+a.id,'unresolved','문장 유형 또는 가창 방식을 확정하세요.',a,{blocking:true,rowIds:[a.id]});
  else if(a.needsReview&&!exactSpeakerPrefix(row,a))ask('row:'+a.id,'source-annotation','화자·제외 범위 또는 동시 가창을 확인하세요.',a,{rowIds:[a.id]});
  // A confirmed example is the minimum enforceable semantic link to a question.
  // Free-form patterns outside examples cannot be proven by a deterministic checker.
  for(const q of confirmed.questions??[]){
   const answer=confirmed.answers.find(x=>x.id===q.id)?.kind;
   if(q.exampleRowIds.includes(a.id)&&answer&&answer!=='review'&&a.kind!==answer)ask('answer:'+q.id+':'+a.id,'answer-conflict','사용자 답변과 예시 문단 분류가 일치하지 않습니다.',{q:q.id,answer,a},{blocking:true,rowIds:[a.id]});
  }
  const expected=matched.get(a.id)??[],kinds=new Set(expected.map(x=>x.kind));
  if(a.kind!=='review'&&expected.length&&(kinds.size>1||kinds.has('review')||!kinds.has(a.kind)))ask('pattern:'+a.id,'pattern-exception','확정한 작성 규칙과 다른 문장입니다. 예외 여부를 확인하세요.',{expected,a},{rowIds:[a.id]});
  if(row.ocrRequired&&a.kind!=='review')throw Error('OCR 원본 확인 필요');
 }
 if(request.sourceType==='pdf')ask('pdf-order','pdf-order','PDF의 실제 읽기 순서와 원본 누락 여부를 확인하세요.',rows.map(r=>({id:r.id,text:r.text,pageRef:r.pageRef,pdfItems:r.pdfItems})));
 for(const [k,group] of collectTableRows(rows)){
  if(!group.some(r=>vocal(byId.get(r.id))))continue;
  const overlapAllowed=!!tableLanes(group,byId);
  ask('table:'+k,'table-mode',overlapAllowed?'표의 가창 방식과 행 정렬을 확인하세요.':'복합 표의 동시 가창 정렬은 자동 확정할 수 없습니다. 추출 순서의 순차 가창이 맞는 경우에만 확인하세요.',group.map(r=>({id:r.id,text:r.text,path:rowKey(r),assignment:byId.get(r.id)})),{rowIds:group.map(r=>r.id),modes:overlapAllowed?['sequential','overlap']:['sequential']});
 }
 for(const band of request.documentStructure?.bands??[]){
  const group=band.rowIds.map(id=>rowById.get(id));if(!group.some(r=>vocal(byId.get(r.id))))continue;
  const overlapAllowed=band.overlapCandidate&&!!pdfBandLanes(group,byId);
  ask('pdf-layout:'+band.id,'pdf-layout',overlapAllowed?'같은 높이의 PDF 좌우 가사가 실제로 동시에 불리는지 확인하세요.':'PDF 좌우 배치의 가창 순서를 자동 확정할 수 없습니다. 추출 순서의 순차 진행이 맞는 경우에만 확인하세요.',{band,assignments:group.map(r=>byId.get(r.id))},{rowIds:band.rowIds,modes:overlapAllowed?['sequential','overlap']:['sequential']});
 }
 for(const inline of request.documentStructure?.inline??[]){
  const a=byId.get(inline.rowIds[0]);if(a?.kind==='lyric'&&a.voiceMode==='solo')ask('pdf-inline:'+inline.id,'pdf-inline-layout','한 PDF 추출 행에 떨어진 글자 영역이 있습니다. 단독 가창인지 확인하거나 가창 범위를 수정하세요.',{inline,assignment:a},{rowIds:inline.rowIds});
 }
 return {request,validated,issues};
}
// A batch is an explicit approval of independently validated existing issues,
// never a new rewrite rule or approval of a whole class of future rows.
function punctuationCandidate(row,a){
 if(!row||!a||row.ocrRequired||row.tablePath?.length||a.kind!=='lyric'||a.voiceMode!=='solo'||/[\r\n]/.test(row.text))return null;
 const parts=a.parts??[],omitted=parts.filter(p=>p.role==='exclude-review'),captions=parts.filter(p=>p.role==='caption');
 if(omitted.length!==1||captions.length!==1||parts.some(p=>!['speaker','caption','whitespace','exclude-review'].includes(p.role)))return null;
 const p=omitted[0],c=captions[0],mark=row.text.slice(p.start,p.end);
 if(![',','.'].includes(mark)||c.end!==p.start||row.text.slice(p.end).trim()||!/[가-힣]$/.test(row.text.slice(c.start,c.end)))return null;
 // No extra semantic omission, embedded whitespace deletion, or uncertain speaker.
 if(parts.some(x=>x.role==='whitespace'&&x.start>=c.start&&x.end<=p.start))return null;
 const before=row.text.slice(0,c.start);
 if(parts.some(x=>x.role==='speaker')){
  if(!exactSpeakerPrefix(row,{...a,parts:parts.filter(x=>x!==p)}))return null;
 }else if(before.trim())return null;
 return {mark,label:mark===','?'쉼표':'마침표',caption:row.text.slice(c.start,c.end)};
}
export function punctuationBatch(analysis,pending,current){
 if(analysis?.request?.sourceType!=='docx'||!current||current.code!=='source-annotation'||!Array.isArray(pending))return null;
 const rows=new Map(analysis.request.rows.map(r=>[r.id,r])),assignments=new Map(analysis.validated.assignments.map(a=>[a.id,a]));
 const issueCounts=new Map(),known=new Map(analysis.issues.map(i=>[i.id,i]));
 for(const issue of analysis.issues)for(const id of issue.rowIds??[])issueCounts.set(id,(issueCounts.get(id)??0)+1);
 const groups=new Map();let key=null;
 for(const issue of pending){
  const original=known.get(issue.id),id=issue.rowIds?.[0];
  if(!original||original.signature!==issue.signature||original.code!=='source-annotation'||original.blocking||original.modes||original.rowIds?.length!==1||issueCounts.get(id)!==1)continue;
  const row=rows.get(id),candidate=punctuationCandidate(row,assignments.get(id));if(!candidate)continue;
  if(issue.id===current.id&&issue.signature===current.signature)key=candidate.mark;
  const items=groups.get(candidate.mark)??[];
  items.push({id:issue.id,signature:issue.signature,rowId:id,location:row.location,text:row.text,caption:candidate.caption,label:candidate.label});groups.set(candidate.mark,items);
 }
 const items=groups.get(key);
 if(!items||items.length<2)return null;
 return {mark:key,label:items[0].label,items};
}
export function approvePunctuationBatch(analysis,pending,current,decisions){
 const batch=punctuationBatch(analysis,pending,current);if(!batch)throw Error('일괄 확인할 동일 패턴이 없습니다.');
 const ids=new Set(batch.items.map(i=>i.id));
 return [...decisions.filter(d=>!ids.has(d.id)),...batch.items.map(i=>({id:i.id,signature:i.signature,approved:true}))];
}

function checkReview(analysis,review){
 if(review?.sourceSha256!==analysis.request.sourceSha256||review?.masterRulesVersion!==analysis.request.masterRulesVersion||!Array.isArray(review?.decisions))return {missing:analysis.issues,decisions:new Map()};
 const decisions=new Map();
 for(const d of review.decisions){if(!d||typeof d.id!=='string'||decisions.has(d.id))throw Error('검수 결정 ID 오류 또는 중복');decisions.set(d.id,d)}
 const known=new Set(analysis.issues.map(x=>x.id));for(const id of decisions.keys())if(!known.has(id))throw Error('알 수 없는 검수 결정: '+id);
 const missing=analysis.issues.filter(i=>{const d=decisions.get(i.id);return i.blocking||!d||d.signature!==i.signature||d.approved!==true||(i.modes&&!i.modes.includes(d.mode))});
 return {missing,decisions};
}
// Materialize text from local source offsets only. Newline boundaries are not
// visible characters. Each emitted line has exact source range provenance.
function sourceLines(row,a,actor){
 const result=[];let refs=[];
 const flush=()=>{const text=refs.map(p=>row.text.slice(p.start,p.end)).join('');result.push({text,refs});refs=[]};
 let priorCaption=false;
 for(let i=0;i<a.parts.length;i++){
  const p=a.parts[i],belongs=p.role==='caption'&&(a.kind==='place'||p.actor===actor);
  const previous=a.parts[i-1],next=a.parts[i+1];
  const whitespace=p.role==='whitespace'&&previous?.role==='caption'&&next?.role==='caption'&&(a.kind==='place'||previous.actor===actor&&next.actor===actor);
  if(!belongs&&!whitespace){if(p.role==='caption'&&priorCaption&&refs.length)flush();priorCaption=false;continue}
  const raw=row.text.slice(p.start,p.end);let start=p.start;
  for(const m of raw.matchAll(/\r\n|\r|\n/g)){
   const end=p.start+m.index;if(end>start)refs.push({rowId:row.id,start,end});flush();start=end+m[0].length;
  }
  if(start<p.end)refs.push({rowId:row.id,start,end:p.end});priorCaption=belongs||whitespace;
 }
 if(refs.length)flush();
 // Trim only outer empty authored rows; keep interior blank rows for alignment.
 while(result.length&&!nonblank(result[0].text))result.shift();
 while(result.length&&!nonblank(result.at(-1).text))result.pop();
 return result;
}
const blankLine=()=>({text:'',refs:[]});
const voices=(r,a)=>[...new Set(a.parts.filter(p=>p.role==='caption').map(p=>p.actor))].map(actor=>({actor,lines:sourceLines(r,a,actor)}));
function makeFrame(lanes,kind='lyric'){
 const active=lanes.filter(l=>l.lines.some(x=>nonblank(x.text)));
 if(!active.length)return null;
 const same=active.length>1&&active.every(l=>equal(l.lines.map(x=>x.text),active[0].lines.map(x=>x.text)));
 const columns=(same?[{actor:active.map(x=>x.actor).join(' / '),lines:active[0].lines}]:active).map(l=>({actor:l.actor,lines:l.lines.map(x=>x.text)}));
 return {kind:kind==='place'?'place':columns.length===1?'solo':'overlap',columns,sourceTrace:active};
}
function sliceLanes(lanes,kind='lyric'){
 const max=Math.max(...lanes.map(l=>l.lines.length)),frames=[];
 for(let start=0;start<max;start+=2){
  const count=Math.min(2,max-start);
  const slice=lanes.map(l=>({actor:l.actor,lines:Array.from({length:count},(_,i)=>l.lines[start+i]??blankLine())}));
  const frame=makeFrame(slice,kind);if(frame)frames.push(frame);
 }
 return frames;
}
function blockFor(rows,assignments,sceneId){
 const first=rows[0],a=assignments[0],table=rows.length>1;
 const actors=[...new Set(assignments.flatMap(x=>x.parts?.filter(p=>p.role==='caption'&&p.actor).map(p=>p.actor)??[]))];
 const kind=table?'lyric':a.kind==='blank'?'direction':a.kind;
 return {id:'source-'+first.id,sceneId,kind,actor:kind==='lyric'?actors.join(' / '):kind==='nar'?'NAR':kind==='dialogue'?(sourceActorPrefix(first.text)?.actor??''):'',text:table?rows.map(r=>r.text).join('\n'):first.text,sourceRef:{rowIds:rows.map(r=>r.id),locations:rows.map(r=>r.location)},...(table?{sourceCells:rows.map(r=>r.text),cellRuns:rows.map(normalizeRuns)}:{runs:normalizeRuns(first)})};
}
function generate(analysis,decisions,{title,productionId,revision}){
 if(!nonblank(title)||!nonblank(productionId)||!nonblank(revision))throw Error('작품 식별 정보 필요');
 const rows=analysis.request.rows,assignments=analysis.validated.assignments,byId=new Map(assignments.map(a=>[a.id,a])),tableRows=collectTableRows(rows),pdfBands=new Map((analysis.request.documentStructure?.bands??[]).filter(b=>decisions.get('pdf-layout:'+b.id)?.mode==='overlap').map(b=>[b.rowIds[0],b]));
 const blocks=[],frames=[],scenes=[];let act=1,scene;
 function newScene(label,number){scene={id:'scene-'+(scenes.length+1),act,label,...(number?{number}:{})};scenes.push(scene)}
 newScene('전체 대본');
 function append(block,generated,ids=[block.id]){
  generated.forEach((f,i)=>frames.push({id:block.id+'-cue-'+(i+1),blockId:block.id,...f,trigger:f.columns.flatMap(c=>c.lines).find(nonblank),...(generated.length===1?{sourceBlockIds:ids}:{})}));
 }
 const used=new Set();
 for(let i=0;i<rows.length;i++){
  const row=rows[i],a=assignments[i];if(used.has(row.id))continue;
  if(a.kind==='heading'){const m=row.text.trim().match(/^([12])\s*막(?:\s|$|[:：])/);if(m)act=Number(m[1]);newScene(row.text.trim(),row.text.match(/\bM\d{1,3}\b/i)?.[0]?.toUpperCase())}
  const tk=tableKey(row),group=tk&&tableRows.get(tk);
  if(group&&decisions.get('table:'+tk)?.mode==='overlap'){
   if(group[0].id!==row.id||!group.every((r,j)=>rows[i+j]?.id===r.id))throw Error('표 원본 범위 오류');
   const as=group.map(r=>byId.get(r.id)),lanes=tableLanes(group,byId);
   if(!lanes)throw Error('표 가창 정렬 확인 필요');
   const b=blockFor(group,as,scene.id);blocks.push(b);group.forEach(r=>used.add(r.id));append(b,sliceLanes(lanes));continue;
  }
  const band=pdfBands.get(row.id);
  if(band){
   const members=rows.slice(i,i+band.rowIds.length);if(!band.overlapCandidate||!members.every((r,j)=>r.id===band.rowIds[j]))throw Error('PDF 원본 범위 오류');
   const lanes=pdfBandLanes(members,byId);if(!lanes)throw Error('PDF 가창 정렬 확인 필요');
   const b=blockFor(members,members.map(r=>byId.get(r.id)),scene.id);blocks.push(b);members.forEach(r=>used.add(r.id));append(b,sliceLanes(lanes));continue;
  }
  const b=blockFor([row],[a],scene.id);blocks.push(b);
  if(a.kind==='place'){const l=sourceLines(row,a,'');if(l.length>3)throw Error('시간 장소 자막 줄 수 확인 필요: '+row.id);const f=makeFrame([{actor:'',lines:l}],'place');if(f)append(b,[f]);continue}
  if(!vocal(a))continue;
  const lanes=voices(row,a);
  const next=rows[i+1],na=assignments[i+1];
  // Never cross a table/blank/heading/drama boundary or infer PDF reading order.
  if(a.voiceMode==='solo'&&lanes[0]?.lines.length===1&&row.sequenceGroup&&next?.sequenceGroup===row.sequenceGroup&&na?.kind==='lyric'&&na.voiceMode==='solo'&&!tableKey(row)&&!tableKey(next)){
   const n=voices(next,na);
   if(n.length===1&&n[0].actor===lanes[0].actor&&n[0].lines.length===1){
    const nb=blockFor([next],[na],scene.id);blocks.push(nb);used.add(next.id);append(b,[makeFrame([{actor:lanes[0].actor,lines:[...lanes[0].lines,...n[0].lines]}])],[b.id,nb.id]);continue;
   }
  }
  append(b,sliceLanes(lanes));
 }
 if(!frames.length)throw Error('송출할 가사 또는 시간·장소가 없습니다.');
 return validatePackage({schemaVersion:1,productionId,title:title.trim(),revision,scenes,blocks,frames,sourceFiles:[{sha256:analysis.request.sourceSha256}],reviewStatus:'draft-rehearsal',masterRulesVersion:analysis.request.masterRulesVersion});
}
// Compare rendered text, source slices, original row coverage and reader holds.
// Spaces/newline delimiters may be omitted only as layout; all non-whitespace
// caption characters must occur exactly once in the provenance ledger.
export function auditGeneratedDeck(request,validated,deck){
 const errors=[],rows=new Map(request.rows.map(r=>[r.id,r])),rowPositions=new Map(request.rows.map((r,i)=>[r.id,i])),as=new Map(validated.assignments.map(a=>[a.id,a])),seenRows=[],covered=new Map(),last=new Map(),lastActorRow=new Map();
 const add=m=>errors.push(m);
 const blockById=new Map(deck.blocks.map(b=>[b.id,b])),positions=new Map(deck.blocks.map((b,i)=>[b.id,i]));
 for(const b of deck.blocks){
  const ids=b.sourceRef?.rowIds;
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>!rows.has(id))){add('원본 블록 연결 오류: '+b.id);continue}
  seenRows.push(...ids);
  const text=ids.map(id=>rows.get(id).text);
  if(!equal(b.text,text.join('\n'))||(ids.length>1&&!equal(b.sourceCells,text)))add('원본 텍스트 변경: '+b.id);
  const expected=ids.length>1?'lyric':as.get(ids[0]).kind==='blank'?'direction':as.get(ids[0]).kind;
  if(b.kind!==expected||ids.length>1&&ids.some(id=>!['lyric','blank'].includes(as.get(id).kind)))add('원본 유형 변경: '+b.id);
 }
 if(!equal(seenRows,request.rows.map(r=>r.id)))add('원본 블록 누락·중복·순서 오류');
 let previousBlock=-1;
 for(const f of deck.frames){
  const position=positions.get(f.blockId);
  if(position===undefined||position<previousBlock)add('큐 순서 오류: '+f.id);previousBlock=position??previousBlock;
  const allowed=new Set((f.sourceBlockIds??[f.blockId]).flatMap(id=>blockById.get(id)?.sourceRef?.rowIds??[]));
  if(!Array.isArray(f.sourceTrace)||!f.sourceTrace.length){add('큐 원본 범위 누락: '+f.id);continue}
  const reconstructed=[];
  for(const lane of f.sourceTrace){
   if(!Array.isArray(lane.lines)||!lane.lines.length||lane.lines.length>3){add('자막 줄 수 오류: '+f.id);continue}
   const lines=[];
   for(const line of lane.lines){
    let text='';
    if(!Array.isArray(line.refs)){add('자막 원본 범위 누락: '+f.id);continue}
    for(const ref of line.refs){
     const row=rows.get(ref.rowId),a=as.get(ref.rowId);
     if(!row||!allowed.has(ref.rowId)||!caption(a)||!Number.isSafeInteger(ref.start)||!Number.isSafeInteger(ref.end)||ref.start<0||ref.end<=ref.start||ref.end>row.text.length){add('자막 원본 위치 오류: '+f.id);continue}
     const part=a.parts.find(p=>ref.start>=p.start&&ref.end<=p.end);
     if(!part||!(part.role==='whitespace'||part.role==='caption'&&(a.kind==='place'||part.actor===lane.actor))){add('승인되지 않은 자막 범위: '+f.id);continue}
     if((f.kind==='place')!==(a.kind==='place'))add('송출 유형 오류: '+f.id);
     const rowPosition=rowPositions.get(ref.rowId);if(rowPosition<(lastActorRow.get(lane.actor)??-1))add('배우별 원본 문단 순서 오류: '+f.id);lastActorRow.set(lane.actor,rowPosition);
     const key=ref.rowId+'\u0000'+lane.actor;if(ref.start<(last.get(key)??0))add('원본 문자 순서 오류: '+f.id);last.set(key,ref.end);
     const piece=row.text.slice(ref.start,ref.end);if(/[\r\n]/.test(piece))add('자막 줄바꿈 범위 오류: '+f.id);
     text+=piece;const intervals=covered.get(ref.rowId)??[];intervals.push([ref.start,ref.end]);covered.set(ref.rowId,intervals);
    }
    if(text!==line.text)add('자막 원문 불일치: '+f.id);lines.push(text);
   }
   reconstructed.push({actor:lane.actor,lines});
  }
  const expected=makeFrame(reconstructed.map(l=>({actor:l.actor,lines:l.lines.map(text=>({text,refs:[]}))})),f.kind==='place'?'place':'lyric');
  if(!expected||expected.kind!==f.kind||!equal(expected.columns,f.columns))add('관객 송출 내용 변경: '+f.id);
 }
 for(const a of validated.assignments){
  if(!caption(a))continue;
  const row=rows.get(a.id),ranges=(covered.get(a.id)??[]).sort((x,y)=>x[0]-y[0]);let end=-1;
  for(const [s,e] of ranges){if(s<end)add('원문 중복 사용: '+a.id);end=Math.max(end,e)}
  for(const part of a.parts.filter(p=>p.role==='caption')){
   let cursor=part.start;
   for(const [s,e] of ranges){if(e<=cursor||s>=part.end)continue;if(s>cursor&&nonblank(row.text.slice(cursor,Math.min(s,part.end))))add('가사 누락: '+a.id);cursor=Math.max(cursor,Math.min(e,part.end))}
   if(cursor<part.end&&nonblank(row.text.slice(cursor,part.end)))add('가사 누락: '+a.id);
  }
 }
 const holds=buildReaderSteps(deck).steps.filter(s=>s.kind==='hold').map(s=>s.blockId);
 const expectedHolds=deck.blocks.filter(b=>['dialogue','nar'].includes(b.kind)&&b.text.trim()).map(b=>b.id);
 if(!equal(holds,expectedHolds))add('드라마/NAR BLACK 진행 순서 오류');
 return {ok:!errors.length,errors:[...new Set(errors)],rowCount:request.rows.length,frameCount:deck.frames.length};
}
export function compileAnalysis(evidence,confirmed,response,{review, title,productionId,revision='studio-1'}={}){
 const analysis=analysisReviewItems(evidence,confirmed,response),{missing,decisions}=checkReview(analysis,review);
 if(missing.length)return {status:'review-required',issues:missing,deck:null};
 const deck=generate(analysis,decisions,{title,productionId,revision}),audit=auditGeneratedDeck(analysis.request,analysis.validated,deck);
 if(!audit.ok)throw Error(audit.errors.join('\n'));
 return {status:'draft-rehearsal',deck,audit,issues:[]};
}
