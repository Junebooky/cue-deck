import test from 'node:test';
import assert from 'node:assert/strict';
import {motionKey,spotlightPosition} from '../src/cue-motion.mjs';
import {cleanPrefs} from '../src/operator-navigation.mjs';
const cue={deckKey:'a',blockId:'b1',index:0,kind:'place',sceneId:'s1',hold:false};
test('spotlight movement tracks confirmed cue and reading positions',()=>{
 assert.equal(motionKey(cue),motionKey({...cue}));
 assert.notEqual(motionKey(cue),motionKey({...cue,blockId:'b2'}));
 assert.notEqual(motionKey(cue),motionKey({...cue,index:1}));
 assert.notEqual(motionKey(cue),motionKey({...cue,hold:true}));
});
test('spotlight geometry is bounded and hides offscreen cards',()=>{
 const root={top:100,bottom:400,height:300};
 assert.equal(spotlightPosition(root,{top:120,bottom:180,height:60}),50);
 assert.equal(spotlightPosition(root,{top:10,bottom:110,height:100}),0);
 assert.equal(spotlightPosition(root,{top:400,bottom:440,height:40}),null);
 assert.equal(spotlightPosition(root,{top:80,bottom:80,height:0}),null);
});
test('only spotlight controls remain in motion preferences',()=>{
 assert.equal(cleanPrefs({}).motionEnabled,true);
 assert.equal(cleanPrefs({motionEnabled:false,motionSpeed:999}).motionEnabled,false);
 assert.equal(cleanPrefs({motionSpeed:999}).motionSpeed,500);
 assert.equal(cleanPrefs({motionSpeed:NaN}).motionSpeed,280);
 assert.equal('motionEffects' in cleanPrefs({}),false);
 assert.equal('programFireworks' in cleanPrefs({}),false);
});
