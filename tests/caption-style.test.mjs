import test from 'node:test';import assert from 'node:assert/strict';import {demo} from '../src/demo.mjs';import {DEFAULT_STYLE,validStyle,readSettings,editSettings,effectiveStyle,safeCaptionOffset,readOpeningYOffset,MIN_Y_OFFSET,MAX_Y_OFFSET,DEFAULT_OPENING_Y_OFFSET} from '../src/caption-style.mjs';
test('bounded typography, migration and independent cue edits',()=>{assert.equal(validStyle(DEFAULT_STYLE),true);assert.equal(validStyle({...DEFAULT_STYLE,weight:800}),false);assert.equal(validStyle({...DEFAULT_STYLE,lineHeight:2}),false);const s=readSettings(null,'noto-serif',110);assert.equal(s.style.font,'noto-serif');assert.equal(s.style.scale,110);const v={relative:91,lineHeight:1.4,tracking:-.01,policy:'prefer-two'};const next=editSettings(s,demo,2,v,false,0);assert.equal(effectiveStyle(next,demo.frames[2]).relative,91);assert.equal(effectiveStyle(next,demo.frames[3]).relative,100);assert.throws(()=>editSettings(s,demo,2,v,true,2));assert.throws(()=>editSettings(s,demo,2,{...v,relative:49},false,0));assert.deepEqual(editSettings(next,demo,2,null,false,0).overrides,{})});

test('expanded global offset is compatible and clamped after fitting without shrinking',()=>{
 for(const yOffset of [-40,-30,-15,0,15,30,40]){const style={...DEFAULT_STYLE,yOffset};assert.equal(validStyle(style),true);assert.equal(readSettings(editSettings(readSettings(null),demo,null,style,true,0)).style.yOffset,yOffset)}
 for(const yOffset of [-41,41,0.5])assert.equal(validStyle({...DEFAULT_STYLE,yOffset}),false);
 assert.equal(MIN_Y_OFFSET,-40);assert.equal(MAX_Y_OFFSET,40);
 assert.equal(safeCaptionOffset(1000,200,-30),-300);assert.equal(safeCaptionOffset(1000,200,-40),-330);assert.equal(safeCaptionOffset(1000,200,40),330);
 assert.equal(safeCaptionOffset(1000,900,-40),0);assert.equal(safeCaptionOffset(1000,40,-40),-400);
});

test('opening logo defaults to highest top offset (-35%) and accepts valid vertical range',()=>{
 assert.equal(DEFAULT_OPENING_Y_OFFSET,-35);
 assert.equal(DEFAULT_STYLE.openingYOffset,-35);
 assert.equal(readOpeningYOffset(undefined),-35);
 assert.equal(readOpeningYOffset(25),25);
 assert.equal(readOpeningYOffset(-99),-35);
 const legacy={style:{font:'pretendard',scale:100,weight:600,lineHeight:1.5,tracking:0,yOffset:0,policy:'prefer-two'},overrides:{}};
 assert.equal(validStyle(legacy.style),true);
 assert.equal(readSettings(legacy).style.openingYOffset,-35);
 for(const openingYOffset of [-40,-35,0,30,40]){const style={...DEFAULT_STYLE,openingYOffset};assert.equal(validStyle(style),true);assert.equal(readSettings(editSettings(readSettings(null),demo,null,style,true,0)).style.openingYOffset,openingYOffset)}
 for(const openingYOffset of [-41,41,0.5])assert.equal(validStyle({...DEFAULT_STYLE,openingYOffset}),false);
});
