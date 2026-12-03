import {auditOperatorEdits} from './studio-operator-audit.mjs';
import {readHistory} from './show-history.mjs';
import {effectiveFrame} from './universal-cue.mjs';

export const editFieldLabels={category:'유형',actors:'배우',lyrics:'가사·줄 구성',source:'원본 연결',trigger:'송출 신호',image:'이미지',added:'큐 추가',deleted:'큐 삭제'};
export const evidenceLabels={recorded:'직접 수정', 'legacy-marker':'수정 표시', 'history-conflict':'이력 확인 필요',none:'수정 기록 없음'};
const snapshot=f=>{
 if(!f)return null;
 const v=effectiveFrame(f);
 return {kind:v.kind,category:f.operatorCue?.category??null,columns:structuredClone(v.columns),trigger:f.trigger,image:v.image??null,sourceBlockIds:[...(f.sourceBlockIds??[f.blockId])],operatorText:f.operatorCue?.text??null};
};
// Only inspect the explicitly selected current performance. Never join its IDs,
// positions or text to an unrelated AI draft, and never expose history in AI requests.
export function referenceProtection(deck){
 const audit=auditOperatorEdits(deck),h=readHistory(deck),first=new Map();
 for(const i of h.undo)for(const delta of h.entries[i].frames)if(!first.has(delta.id))first.set(delta.id,delta.before);
 const cues=audit.cues.filter(c=>c.protected).map(c=>({
  ...c,before:c.evidence==='recorded'?snapshot(first.get(c.id)):null,
  current:snapshot(deck.frames[c.position-1])
 }));
 const deleted=audit.deleted.filter(c=>c.protected).map(c=>({...c,before:c.evidence==='recorded'?snapshot(first.get(c.id)):null,current:null}));
 return {title:deck.title,revision:deck.revision,total:deck.frames.length,cues,deleted,historyEntries:audit.historyEntries};
}
