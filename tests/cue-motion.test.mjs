import test from 'node:test';
import assert from 'node:assert/strict';
import {motionKey,motionEffect,motionEffects,spotlightPosition,MOTION_CATALOG} from '../src/cue-motion.mjs';
import {cleanPrefs} from '../src/operator-navigation.mjs';
const cue={deckKey:'a',blockId:'b1',index:0,kind:'place',sceneId:'s1',hold:false,finished:false};
test('motion tracks confirmed cue and reading positions independently of audience black',()=>{
 assert.equal(motionEffect(null,cue),'location-reveal');
 assert.equal(motionEffect(cue,{...cue}),null);
 const black={...cue,kind:'black',hold:true,blockId:'b2'};
 assert.equal(motionEffect(cue,black),'black-curtain');
 assert.notEqual(motionKey(black),motionKey({...black,blockId:'b3'}));
 assert.equal(motionEffect(black,{...black,blockId:'b3'}),'focus-lock');
 assert.equal(motionEffect(cue,{...cue,kind:'overlap',index:1}),'duet-beam');
 assert.equal(motionEffect(cue,{...cue,kind:'image',index:1}),'image-reveal');
 assert.equal(motionEffect(cue,{...cue,kind:'solo',index:1,sceneId:'s2'}),'scene-checkpoint');
 assert.equal(motionEffect(cue,{...cue,kind:'solo',index:8,finished:true}),'finale-star');
 assert.equal(motionEffect(null,{...cue,blockId:'opening-card',kind:'opening'}),'opening-iris');
});
test('motion geometry is bounded and hides offscreen cards',()=>{
 const root={top:100,bottom:400,height:300};
 assert.equal(spotlightPosition(root,{top:120,bottom:180,height:60}),50);
 assert.equal(spotlightPosition(root,{top:10,bottom:110,height:100}),0);
 assert.equal(spotlightPosition(root,{top:400,bottom:440,height:40}),null);
 assert.equal(spotlightPosition(root,{top:80,bottom:80,height:0}),null);
});
test('operator motion preferences are independently clamped and persistable',()=>{
 assert.equal(cleanPrefs({}).motionEnabled,true);
 assert.equal(cleanPrefs({motionEnabled:false,motionEffects:false,motionSpeed:999}).motionEnabled,false);
 assert.equal(cleanPrefs({motionSpeed:999}).motionSpeed,500);
 assert.equal(cleanPrefs({motionSpeed:NaN}).motionSpeed,280);
 assert.equal(cleanPrefs({motionEffects:false}).motionEffects,false);
});

test('all bundled effects are reachable and milestones do not mask card effects',()=>{
 assert.equal(MOTION_CATALOG.length,9);
 const place={...cue,index:4,sceneId:'s2',blockId:'b8'};
 assert.deepEqual(motionEffects(cue,place),['location-reveal','scene-checkpoint']);
 assert.deepEqual(motionEffects(place,{...place,index:5,kind:'black',finished:true}),['black-curtain','finale-star']);
 assert.deepEqual(motionEffects(place,{...place,index:5,kind:'overlap',finished:true}),['duet-beam','finale-star']);
 assert.deepEqual(motionEffects(place,place),[]);
});
