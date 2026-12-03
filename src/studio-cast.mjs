import {castNames} from './cast-list.mjs';
// Candidate names come from explicitly labelled lyric/dialogue lines, not prose inference.
export function sourceActorPrefix(text){
 if(typeof text!=='string')return null;
 const match=text.match(/^\s*(?:\[(?:SONG|LYRIC|가사|대사|드라마|DIALOGUE)\][ \t]*)?([^:\n\r：\t]{1,32})[:：\t][ \t]*(\S[\s\S]*)$/iu);
 if(!match)return null;
 const actor=match[1].trim();
 if(!/^[\p{L}\p{N}][\p{L}\p{N} .·/&＆_-]{0,31}$/u.test(actor)||/^(?:NAR(?:RATION)?|BLACK|장소|시간|시간\s*장소|무대\s*지시|해설|내레이션|내레이터|가사|대사|드라마|SONG|LYRIC|SCENE|ACT|넘버|장면)$/iu.test(actor)||/^\d/u.test(actor))return null;
 return {actor,text:match[2]};
}
export function sourceCast(rows,drafts={}){
 const blocks=rows.filter(r=>['lyric','dialogue'].includes(r.kind)).flatMap(r=>{
  const candidates=r.text.split(/\r?\n/u).map(sourceActorPrefix).filter(Boolean).map(m=>({kind:r.kind,actor:m.actor}));
  const d=drafts[r.id];if(d?.confirmed){if(d.actor)candidates.push({kind:r.kind,actor:d.actor});if(d.mode==='overlap'&&d.actor2)candidates.push({kind:r.kind,actor:d.actor2});}
  return candidates;
 });
 return castNames({blocks});
}
