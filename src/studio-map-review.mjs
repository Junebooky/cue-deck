// Separate local review record; no show mutation or automatic approval.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function sourceMapRecord(record,binding){
 if(record==null)return {generation:0,review:null,differentBinding:false};
 if(!Number.isSafeInteger(record.generation)||record.generation<1||!record.review)throw Error('원본 연결 저장 기록 오류');
 const matches=same(record.review.binding,binding);
 return {generation:record.generation,review:matches?record.review:null,differentBinding:!matches};
}
export function nextSourceMapRecord(record,review,expectedGeneration){
 const current=sourceMapRecord(record,review.binding);
 if(current.generation!==expectedGeneration)throw Error('다른 창에서 원본 연결이 변경됐어요. 화면을 다시 열어 주세요.');
 if(review.artifactType!=='cue-deck-source-map-review'||review.schemaVersion!==1||!Array.isArray(review.decisions))throw Error('원본 연결 검수 형식 오류');
 return {generation:current.generation+1,review:structuredClone(review)};
}
export function updateMapDecision(mapping,review,decision){
 if(!mapping.blocks.some(b=>b.blockId===decision.blockId))throw Error('기존 원본 문단을 선택하세요.');
 if(review&&!same(review.binding,mapping.binding))throw Error('원본 연결 기준이 달라졌어요.');
 return {artifactType:'cue-deck-source-map-review',schemaVersion:1,binding:mapping.binding,decisions:[...(review?.decisions??[]).filter(d=>d.blockId!==decision.blockId),decision]};
}
export function mappingPreview(blockId,choice,revision=0){
 if(!choice?.refs?.length)return null;
 return {key:'reference:'+blockId,revision,refs:choice.refs,rowIds:[...new Set(choice.refs.map(r=>r.rowId))],locations:choice.locations??[]};
}
export function manualMapChoice(row){
 if(!row||row.ocrRequired||!row.text?.trim())return null;
 return {refs:[{rowId:row.id,start:0,end:row.text.length}],locations:[row.location]};
}
