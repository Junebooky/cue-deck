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
// A scene checkpoint and final-cue milestone must not be masked by the card's own effect.
export function motionEffects(previous,cue){
 if(!cue?.blockId||previous&&motionKey(previous)===motionKey(cue))return [];
 const primary=motionEffect(previous,{...cue,finished:false}),effects=[];
 if(primary&&primary!=='scene-checkpoint'&&primary!=='finale-star')effects.push(primary);
 const sceneChanged=previous&&previous.deckKey===cue.deckKey&&previous.sceneId&&cue.sceneId&&previous.sceneId!==cue.sceneId&&previous.kind!=='opening';
 if(sceneChanged)effects.push('scene-checkpoint');
 if(cue.finished&&(!previous||!previous.finished||previous.index!==cue.index))effects.push('finale-star');
 if(!effects.length&&primary)effects.push(primary);
 return [...new Set(effects)];
}
export const MOTION_CATALOG=[
 ['cinematic-spotlight','무대 조명'],['focus-lock','초점 고정'],['black-curtain','BLACK 커튼'],['location-reveal','장소 등장'],['image-reveal','이미지 등장'],['duet-beam','동시 가창'],['scene-checkpoint','장면 전환'],['opening-iris','오프닝'],['finale-star','마지막 큐']
];
export function spotlightPosition(root,card){
 if(!root||!card||root.height<=0||card.height<=0||card.bottom<=root.top||card.top>=root.bottom)return null;
 const center=card.top+Math.min(card.height/2,36)-root.top;
 return Math.max(0,Math.min(root.height,center));
}
