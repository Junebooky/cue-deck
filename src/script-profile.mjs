// Phase 02: local, explainable candidate discovery. No AI or implicit classification.
export const PROFILE_KEY='cue-deck.script-profiles.v1';
export const choices=['review','lyric','dialogue','nar','place','direction','heading'];
export const labels={review:'개별 확인',lyric:'가사',dialogue:'드라마',nar:'NAR',place:'시간 · 장소',direction:'무대 지시',heading:'넘버 · 장면'};
export const rules=[
 {id:'bold',label:'굵은 글씨',test:r=>{const runs=r.runs.filter(x=>x.text.trim());return runs.length>0&&runs.every(x=>x.format?.bold===true)},suggestion:'lyric'},
 {id:'red',label:'빨간 글씨',test:r=>{const runs=r.runs.filter(x=>x.text.trim());return runs.length>0&&runs.every(x=>!x.format?.themeColor&&/^(FF0000|C00000|CC0000)$/i.test(x.format?.color??''))},suggestion:'lyric'},
 {id:'nar',label:'NAR / 내레이션 표기',test:r=>/^\s*(?:NAR(?:RATION)?\b\.?|내레이션|내레이터)\s*(?:[:：.]|\s|$)/i.test(r.text),suggestion:'nar'},
 {id:'before-nar',label:'NAR 바로 위의 문단',test:(r,i,rows)=>i+1<rows.length&&r.text.trim()&&rules.find(x=>x.id==='nar').test(rows[i+1]),suggestion:'review'},
 {id:'parentheses',label:'괄호로 둘러싼 문단',test:r=>/^\s*[（(][\s\S]+[）)]\s*$/.test(r.text),suggestion:'direction'},
 {id:'song-marker',label:'[SONG] / [가사] 표기',test:r=>/^\s*\[(?:SONG|LYRIC|가사)\]/i.test(r.text),suggestion:'lyric'},
 {id:'place-marker',label:'[장소] / [시간·장소] 표기',test:r=>/^\s*\[(?:장소|시간\s*[·ㆍ/ ]\s*장소|PLACE)\]/i.test(r.text),suggestion:'place'},
 {id:'dialogue-marker',label:'[대사] / [드라마] 표기',test:r=>/^\s*\[(?:대사|드라마|DIALOGUE)\]/i.test(r.text),suggestion:'dialogue'}
];
export function discoverRules(rows){
 return rules.flatMap(rule=>{
  const matching=rows.filter((r,i)=>r.text.trim()&&!r.ocrRequired&&rule.test(r,i,rows));
  return matching.length?[{id:rule.id,label:rule.label,count:matching.length,examples:matching.slice(0,3).map(r=>({id:r.id,text:r.text})),suggestion:rule.suggestion}]:[];
 });
}
export function cleanMapping(value){
 if(!value||typeof value!=='object')return {};
 return Object.fromEntries(rules.filter(r=>Object.hasOwn(value,r.id)&&choices.includes(value[r.id])).map(r=>[r.id,value[r.id]]));
}
export function classifyEvidence(rows,mapping){
 const valid=cleanMapping(mapping);
 return rows.map((r,i)=>{
  const hits=rules.filter(rule=>r.text.trim()&&!r.ocrRequired&&rule.test(r,i,rows));
  const selected=hits.map(h=>valid[h.id]??'review');
  const resolved=new Set(selected.filter(x=>x!=='review'));
  // Explicit review and unknown rules must never be overridden by another rule.
  const kind=!r.ocrRequired&&selected.length&&!selected.includes('review')&&resolved.size===1?[...resolved][0]:'review';
  return {id:r.id,kind,rules:hits.map(h=>h.id),reason:r.ocrRequired?'ocr-required':!hits.length?'no-rule':resolved.size>1?'conflict':kind==='review'?'unconfirmed-or-manual':'profile-match'};
 });
}
export function readProfiles(storage){
 try{const raw=JSON.parse(storage.getItem(PROFILE_KEY)??'[]');if(!Array.isArray(raw))return [];return raw.filter(p=>p&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=100).map(p=>({name:p.name,mapping:cleanMapping(p.mapping),schemaVersion:1})).slice(0,100)}catch{return []}
}
export function saveProfile(storage,name,mapping){
 const clean=name.trim();if(!clean||clean.length>100)throw Error('작품 이름을 1~100자로 입력하세요.');
 const next=readProfiles(storage).filter(p=>p.name!==clean);
 if(next.length>=100)throw Error('작품 프로필 저장 한도에 도달했습니다.');
 const profile={name:clean,mapping:cleanMapping(mapping),schemaVersion:1};next.push(profile);storage.setItem(PROFILE_KEY,JSON.stringify(next));return profile;
}
