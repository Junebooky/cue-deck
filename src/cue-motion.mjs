// Read-only presentation helpers. No playback, IPC or deck mutation.
export function motionKey(cue){
 return JSON.stringify([cue.deckKey,cue.blockId,cue.index,cue.kind,cue.hold]);
}
export function motionEffect(previous,cue){
 if(!cue?.blockId)return null;
 if(previous&&motionKey(previous)===motionKey(cue))return null;
 if(cue.kind==='opening')return 'opening-iris';
 if(cue.kind==='black')return previous?.kind==='black'?'focus-lock':'black-curtain';
 if(cue.finished)return 'finale-star';
 if(cue.kind==='place')return 'location-reveal';
 if(cue.kind==='image')return 'image-reveal';
 if(cue.kind==='overlap')return 'duet-beam';
 if(previous&&previous.deckKey===cue.deckKey&&previous.sceneId&&cue.sceneId&&previous.sceneId!==cue.sceneId)return 'scene-checkpoint';
 return 'focus-lock';
}
export function spotlightPosition(root,card){
 if(!root||!card||root.height<=0||card.height<=0||card.bottom<=root.top||card.top>=root.bottom)return null;
 const center=card.top+Math.min(card.height/2,36)-root.top;
 return Math.max(0,Math.min(root.height,center));
}
