// Read-only operator metadata. Never changes the audience view or cue order.
import {presentCaption} from './caption-presentation.mjs';
const active=c=>c.lines.some(line=>typeof line==='string'&&line.trim());
export function monitorInfo(source,ended=false){
 if(ended)return {kind:'end',label:'마지막 큐 완료',singers:[]};
 const view=presentCaption(source);
 if(!view||!['solo','overlap'].includes(view.kind))return {kind:view?.kind??'black',label:({place:'시간 · 장소',image:'IMAGE',opening:'OPENING',black:'BLACK'})[view?.kind]??'BLACK',singers:[]};
 const singers=view.columns.map(c=>({name:active(c)?c.actor.trim():'',firstLine:active(c)?c.lines.find(l=>l.trim()).trim():''}));
 return {kind:view.kind,label:'자막',singers};
}
