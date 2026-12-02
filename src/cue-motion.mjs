// Read-only presentation helpers. No playback, IPC or deck mutation.
export function motionKey(cue){
 return JSON.stringify([cue.deckKey,cue.blockId,cue.index,cue.kind,cue.hold]);
}
export function spotlightPosition(root,card){
 if(!root||!card||root.height<=0||card.height<=0||card.bottom<=root.top||card.top>=root.bottom)return null;
 const center=card.top+Math.min(card.height/2,36)-root.top;
 return Math.max(0,Math.min(root.height,center));
}
