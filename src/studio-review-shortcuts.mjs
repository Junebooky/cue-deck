// Native controls and IME take precedence over local review shortcuts.
export function reviewShortcut(e,{enabled=true,editing=false,canEscape=false,allowEnter=false}={}){
 if(!enabled||e.defaultPrevented||e.isComposing||e.nativeEvent?.isComposing||e.keyCode===229||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return null;
 const key=String(e.key??'').toLowerCase(),target=e.target,closest=s=>!!target?.closest?.(s);
 if(key==='escape')return canEscape&&!closest('select,[role="listbox"],[role="combobox"][aria-expanded="true"]')&&!target?.closest?.('.actor-picker')?.querySelector('[aria-expanded="true"]')?'escape':null;
 if(editing||closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="combobox"],[role="listbox"],[role="slider"],.actor-picker,.ai-correction'))return null;
 if(key==='enter')return allowEnter&&!closest('button,a,summary,[role="button"],[role="link"]')?'confirm':null;
 return ({arrowleft:'previous',arrowright:'next',e:'edit',n:'pending',c:'compare'})[key]??null;
}
export function nextReviewIssue(items,id,delta,wrap=false){
 if(!items.length)return null;
 const index=items.findIndex(i=>i.id===id);if(index<0)return items[0];
 const next=index+delta;return items[wrap?(next+items.length)%items.length:Math.max(0,Math.min(items.length-1,next))];
}
