import {effectiveStyle,DEFAULT_STYLE} from './caption-style.mjs';
// Only the operator renderer imports this module. Never use it for IPC or Working JSON.
export function monitorStyleFor(audience,prefs,frame,{localOutput=false,viewKind}={}){
 const actual=effectiveStyle(audience,frame);
 if(localOutput||prefs.monitorMode==='exact')return actual;
 const personal={...DEFAULT_STYLE,...prefs.monitorStyle,relative:100};
 // Image/black/opening are actual output geometry, not reading text.
 if(viewKind==='opening'||viewKind==='image'||viewKind==='black')return actual;
 return {...personal,openingYOffset:actual.openingYOffset};
}
