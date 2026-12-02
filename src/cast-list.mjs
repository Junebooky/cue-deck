// Source character names, not inferred real performers. Preserve authored group labels.
export function castNames(deck){
 const names=new Set(),add=value=>{if(typeof value!=='string')return;const name=value.trim();if(!name||name.length>100||/^(NAR|BLACK|장소|시간|무대 지시|해설|내레이션)$/i.test(name))return;names.add(name);for(const part of name.split(/\s*(?:\/|&|＆)\s*/)){if(part.trim()&&part.trim()!==name&&!/^(NAR|BLACK|장소|시간|무대 지시)$/i.test(part.trim()))names.add(part.trim())}};
 for(const b of deck?.blocks??[])if(['lyric','dialogue'].includes(b.kind))add(b.actor);
 for(const frame of deck?.frames??[]){if(['solo','overlap'].includes(frame.kind))for(const c of frame.columns??[])add(c.actor);if(frame.operatorCue?.category==='dialogue')add(frame.operatorCue.actor);for(const c of frame.operatorCue?.columns??[])add(c.actor)}
 return [...names].sort((a,b)=>a.localeCompare(b,'ko'));
}
