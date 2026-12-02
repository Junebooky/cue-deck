// Operator category overrides never rewrite canonical source blocks, frame IDs or ranges.
export const categories=['nar','dialogue','subtitle','black','image','place'];
export const categoryLabels={nar:'NAR',dialogue:'드라마',subtitle:'자막',black:'BLACK',image:'이미지',place:'시간 · 장소'};
export const defaultImage={path:'image/transparent.webp',fit:'contain',scale:100,x:0,y:0};
export function validImage(v){
 return !!v&&typeof v.path==='string'&&/^image\/[\p{L}\p{N}_ .-]+\.(webp|png|jpe?g)$/iu.test(v.path)&&!v.path.includes('..')&&(v.name===undefined||(typeof v.name==='string'&&v.name.length<=200))&&['contain','cover'].includes(v.fit)&&Number.isInteger(v.scale)&&v.scale>=10&&v.scale<=200&&[v.x,v.y].every(n=>Number.isInteger(n)&&n>=-100&&n<=100);
}
export function categoryOf(frame,source){
 return frame?.operatorCue?.category??(frame?.kind==='place'?'place':frame?.kind==='black'?(source?.kind==='nar'?'nar':source?.kind==='dialogue'?'dialogue':'black'):'subtitle');
}
export const cueTagKind=frame=>frame?.operatorCue?(frame.operatorCue.category==='subtitle'?effectiveFrame(frame).kind:frame.operatorCue.category):frame?.kind;
const validColumns=columns=>Array.isArray(columns)&&columns.length>=1&&columns.length<=3&&columns.every(c=>typeof c?.actor==='string'&&c.actor.length<=100&&Array.isArray(c.lines)&&c.lines.length>=1&&c.lines.length<=6&&c.lines.every(l=>typeof l==='string'&&l.length<=1000)&&c.lines.length===columns[0].lines.length)&&columns.some(c=>c.lines.some(l=>l.trim()))&&(columns.length===1||columns.every(c=>c.actor.trim()));
export function validateOperatorCue(frame){
 const v=frame.operatorCue;if(v===undefined)return;
 if(frame.kind==='place'||!v||!categories.includes(v.category)||frame.operatorEdited!==true||typeof v.text!=='string'||v.text.length>6000||(v.columns!==undefined&&!validColumns(v.columns))||(v.image!==undefined&&!validImage(v.image))||(v.category==='image'&&!v.image)||(['subtitle','place'].includes(v.category)&&!v.columns)||(v.category==='place'&&v.columns?.length!==1)||(v.actor!==undefined&&(typeof v.actor!=='string'||v.actor.length>100)))throw Error('카테고리 또는 이미지 설정 오류: '+frame.id);
}
export function setOperatorCue(frame,patch,source){
 if(frame.kind==='place'||!categories.includes(patch?.category))throw Error('변환할 수 없는 큐 유형입니다.');
 const old=frame.operatorCue??{};
 const text=patch.text??old.text??(frame.columns.length?frame.columns.map(c=>c.lines.join('\n')).join('\n'):source?.text??frame.trigger);
 const value={...old,category:patch.category,text};
 if(patch.actor!==undefined)value.actor=patch.actor;
 if(patch.image!==undefined)value.image=structuredClone(patch.image);
 if(patch.columns!==undefined)value.columns=structuredClone(patch.columns);
 if(!value.columns&&frame.columns.length)value.columns=structuredClone(frame.columns);
 if(['subtitle','place'].includes(value.category)&&!value.columns)value.columns=[{actor:source?.actor??'',lines:text.split(/\r?\n/).filter(l=>l.trim())}];
 if(value.category==='image'&&!value.image)value.image={...defaultImage};
 const trigger=patch.trigger??frame.trigger;
 if(typeof trigger!=='string'||!trigger.trim()||trigger.length>4000)throw Error('GO TRIGGER를 입력하세요.');
 const next={...frame,trigger,operatorEdited:true,operatorCue:value};validateOperatorCue(next);return next;
}
export function effectiveFrame(frame){
 if(!frame?.operatorCue)return frame;
 const v=frame.operatorCue;
 if(v.category==='place')return {...frame,kind:'place',columns:v.columns};
 if(v.category==='subtitle')return {...frame,kind:v.columns.length>1?'overlap':'solo',columns:v.columns};
 if(v.category==='image')return {...frame,kind:'image',columns:[],image:v.image};
 return {...frame,kind:'black',columns:[]};
}
