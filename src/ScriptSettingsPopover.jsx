import React,{useLayoutEffect,useRef,useState} from 'react';
import {MIN_READER_FONT,MAX_READER_FONT,defaultPrefs} from './operator-navigation.mjs';

// Non-modal operator preferences. Never issues playback commands.
export default function ScriptSettingsPopover({anchor,prefs,setPref,onClose,onOpenStyle,menu}){
 const panel=useRef(null),closeRef=useRef(onClose),[position,setPosition]=useState(null);
 closeRef.current=onClose;
 useLayoutEffect(()=>{
  const el=panel.current;if(!el||!anchor?.isConnected)return;
  const update=()=>{
   if(!anchor.isConnected||anchor.getBoundingClientRect().width===0){closeRef.current();return}
   const rect=anchor.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight,gap=8,edge=8;
   // Use the neighboring monitor column when possible to keep SCRIPT unobscured.
   const rightFits=window.innerWidth-rect.right>=w+gap+edge;
   const left=Math.max(edge,Math.min(rightFits?rect.right+gap:rect.right-w,window.innerWidth-w-edge));
   const top=Math.max(edge,Math.min(rect.bottom+gap,window.innerHeight-h-edge));
   setPosition(old=>old&&old.left===left&&old.top===top?old:{left,top});
  };
  update();
  const outside=e=>{if(!el.contains(e.target)&&!anchor.contains(e.target))closeRef.current()};
  document.addEventListener('pointerdown',outside,true);
  window.addEventListener('resize',update);
  const observer=new ResizeObserver(update);observer.observe(el);observer.observe(anchor);
  return()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',update);observer.disconnect()};
 },[anchor]);
 // Focus the first action only when an action menu opens; ESC/outside dismissal uses the shared guard.
 const positioned=!!position;
 useLayoutEffect(()=>{if(positioned&&menu)panel.current?.querySelector('.focus-toolbar-menu button:not(:disabled)')?.focus({preventScroll:true})},[anchor,positioned]);
 const size=prefs.fontSize;
 const monitor=anchor.getAttribute('aria-controls')==='monitor-settings-popover';
 return <section ref={panel} id={anchor.getAttribute('aria-controls')} className={"script-settings-popover operator-settings compact-operator-settings"+(menu?" focus-toolbar-popover":"")} role="dialog" aria-label={menu?.title??(monitor?"모니터 설정":"운영 설정")} aria-modal="false" style={position?{left:position.left,top:position.top}:{visibility:'hidden',left:0,top:0}}>
  <header className="script-settings-heading"><strong>{menu?.title??(monitor?'모니터 설정':'대본 설정')}</strong><button type="button" className="dialog-close-button" aria-label="닫기" title="닫기 (ESC)" onClick={onClose}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
  {menu?<div className="focus-toolbar-menu">{menu.content}</div>:monitor?<section className="operator-settings-section"><div className="muted">PROGRAM / PREVIEW · 관객 송출에 영향 없음</div><div className="monitor-reading-tools"><div className="monitor-mode-toggle" role="group" aria-label="운영자 표시 방식"><button type="button" aria-pressed={prefs.monitorMode==='readable'} title="운영자 전용 자막 스타일로 표시 · 실제 송출에는 영향 없음" onClick={()=>setPref('monitorMode','readable')}>운영자</button><button type="button" aria-pressed={prefs.monitorMode==='exact'} title="관객 송출 화면과 동일하게 표시 · 실제 송출에는 영향 없음" onClick={()=>setPref('monitorMode','exact')}>관객</button></div>{prefs.monitorMode==='readable'?<div className="monitor-reading-size"><button type="button" aria-label="운영자 자막 작게" disabled={prefs.monitorMode==='exact'||prefs.monitorStyle.scale<=30} onClick={()=>setPref('monitorStyle',{...prefs.monitorStyle,scale:prefs.monitorStyle.scale-5})}>A−</button><button type="button" aria-label="운영자 자막 스타일" title="PROGRAM / PREVIEW 전용 스타일" onClick={onOpenStyle}>{prefs.monitorStyle.scale}%</button><button type="button" aria-label="운영자 자막 크게" disabled={prefs.monitorMode==='exact'||prefs.monitorStyle.scale>=120} onClick={()=>setPref('monitorStyle',{...prefs.monitorStyle,scale:prefs.monitorStyle.scale+5})}>A+</button></div>:<small className="monitor-exact-note">실제 송출 기준</small>}</div></section>:<>
  <section className="operator-settings-section">
   <div className="reader-font-setting"><div className="operator-settings-row"><span>대본 글자 크기</span><button type="button" className="reader-font-reset" aria-label="대본 글자 크기 초기화" title="기본 글자 크기로 복원" onClick={()=>setPref('fontSize',defaultPrefs.fontSize)}>{size}px</button></div><div className="reader-font-control"><button type="button" aria-label="대본 글자 작게" disabled={size<=MIN_READER_FONT} onClick={()=>setPref('fontSize',size-1)}>A−</button><input className="reader-size-slider" type="range" aria-label="대본 글자 크기" aria-valuetext={size+'px'} min={MIN_READER_FONT} max={MAX_READER_FONT} step="1" value={size} onChange={e=>setPref('fontSize',Number(e.target.value))}/><button type="button" aria-label="대본 글자 크게" disabled={size>=MAX_READER_FONT} onClick={()=>setPref('fontSize',size+1)}>A+</button></div></div>
   <div className="operator-setting-title">자동 스크롤 위치</div>
   <div className="operator-anchor-options" role="group" aria-label="자동 스크롤 위치">{[['top','상단',5],['ten','10%',10],['center','중앙',50]].map(([v,label,y])=><button type="button" key={v} aria-pressed={prefs.followAnchor===v} onClick={()=>setPref('followAnchor',v)}><svg className="anchor-diagram" viewBox="0 0 64 48" aria-hidden="true"><rect x="4" y="2" width="56" height="44" rx="4" fill="none" stroke="currentColor" opacity=".45"/><path d="M10 41h44M10 35h44" stroke="currentColor" opacity=".14"/><rect x="9" y={3+y*.36} width="46" height="7" rx="2" fill="currentColor" opacity=".3"/><rect x="9" y={3+y*.36} width="46" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2"/><path d={'M13 '+(14+y*.36)+'h38m-38 5h30'} stroke="currentColor" opacity=".4"/></svg><span>{label}</span></button>)}</div><small className="anchor-help">현재 큐의 위치예요. 다음 큐가 잘리지 않도록 실제 위치는 자동 조정될 수 있어요.</small>
  </section>
  <section className="operator-settings-section compact-spotlight"><div className="operator-settings-row spotlight-control-row"><span className="compact-spotlight-title"><img src={import.meta.env.BASE_URL+"animations/cinematic-spotlight.svg"} alt=""/><b>스포트라이트</b></span><button type="button" className="compact-switch" aria-label="스포트라이트" aria-pressed={prefs.motionEnabled} onClick={()=>setPref("motionEnabled",!prefs.motionEnabled)}><span aria-hidden="true"/>{prefs.motionEnabled?"ON":"OFF"}</button></div>{prefs.motionEnabled&&<label className="compact-speed"><span>이동 속도</span><input type="range" aria-label="조명 이동 속도" min="120" max="500" step="20" value={prefs.motionSpeed} onChange={e=>setPref("motionSpeed",Number(e.target.value))}/><output>{prefs.motionSpeed}ms</output></label>}</section>
  </>}
 </section>
}
