import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import ScriptSettingsPopover from './ScriptSettingsPopover.jsx';
import {demo} from './demo.mjs';
import {openingPlayback,playback,viewFor} from './model.mjs';
import {defaultPrefs,cleanPrefs,fitLayout,buildNavigation,searchBlocks,cueTarget,stepMatch,pastUnit,followScrollOffset} from './operator-navigation.mjs';
import {loadBrowserLibrary,importBrowserDeck,activateBrowserDeck,compareBrowserDeck,editBrowserCue,deleteBrowserDeck} from './browser-library.mjs';
import RevisionReview from './RevisionReview.jsx';
import OperatorCaption from './OperatorCaption.jsx';
import CueImage,{loadCueImage} from './CueImage.jsx';
import ScriptImagePreview from './ScriptImagePreview.jsx';
import CueTypeIcon from './CueTypeIcon.jsx';
import {effectiveFrame,cueTagKind,categoryLabels} from './universal-cue.mjs';
import {OpeningImage,loadOpeningImage} from './OpeningImage.jsx';
import CueEditor from './CueEditor.jsx';
import ShowHistory from './ShowHistory.jsx';
import InsertMenu from './InsertMenu.jsx';
import PositionCueEditor from './PositionCueEditor.jsx';
import {insertionPlan,insertionLabels} from './cue-insertion.mjs';
import {readerDeck,readerBlockId} from './inserted-cues.mjs';
import NumberTitles from './NumberTitles.jsx';
import {editCount} from './cue-editor.mjs';
import {editedHeading} from './number-search.mjs';
import {buildCueGroups} from './cue-groups.mjs';
import {searchCueTargets} from './search-cue-targets.mjs';
import {displaySource} from './source-display.mjs';
import {buildReaderSteps,readerTarget,directReadingTarget,readerOutputHint} from './reader-steps.mjs';
import {currentTarget} from './rehearsal.mjs';
import {shortcutLetter,blockedShortcutTarget,emergencyBlackShortcut} from './shortcuts.mjs';
import {useRehearsal} from './useRehearsal.js';
import RehearsalNotes from './RehearsalNotes.jsx';
import QuickErrorMemo from './QuickErrorMemo.jsx';
import {DEFAULT_SCALE,readScale,advanceStyleSequence} from './caption-scale.mjs';
import {presentCaption} from './caption-presentation.mjs';
import {useCaptionFit} from './useCaptionFit.js';
import CaptionScaleDialog from './CaptionScaleDialog.jsx';
import {DEFAULT_FONT,readFont,captionFamily} from './caption-fonts.mjs';
import {ensureCaptionFont,ensureStyledFont} from './local-fonts.js';
import {checkShowResources} from './show-preflight.mjs';
import {restoreImageNames} from './local-image-assets.js';
import {readSettings,editSettings,validStyle} from './caption-style.mjs';
import {monitorStyleFor} from './monitor-style.mjs';
import {saveBrowserStyle} from './browser-library.mjs';
import CaptionStyleDialog from './CaptionStyleDialog.jsx';
import ProgramImageDialog from './ProgramImageDialog.jsx';
import {sortLibraryVersions,importTimeLabel} from './library-timestamps.mjs';
import {programStyleKind,withImageDraft} from './contextual-style.mjs';
import NumberSearch from './NumberSearch.jsx';
import {cueWidths,assertWidthEdit,updateWidths} from './caption-widths.mjs';
import {saveBrowserWidths} from './browser-library.mjs';
import {withPerformance} from './performance-data.mjs';
import CaptionWidthsDialog from './CaptionWidthsDialog.jsx';
import './styles.css';
import CueSpotlight from './CueSpotlight.jsx';
import './cue-spotlight.css';
const api=window.deckAPI;
const black={kind:'black',columns:[]};
const blockKinds={lyric:'가사',dialogue:'드라마',nar:'NAR',direction:'무대 지시',place:'시간 · 장소',heading:'넘버 / 장면'};
const cueKinds={solo:'CUE',overlap:'DUET',place:'PLACE',black:'BLACK',image:'IMAGE',nar:'NAR',dialogue:'드라마'};
function CueLabel({kind,status}){return <>{kind==='image'&&<CueTypeIcon type="image"/>}<span className="cue-kind-text">{cueKinds[kind]||'CUE'}</span>{status&&<span className={'cue-state '+status.toLowerCase()}>{status}</span>}</>}

function Caption({view:sourceView,large=false,scale=DEFAULT_SCALE,font=DEFAULT_FONT,ratios=null,typography}){
 const view=useMemo(()=>presentCaption(sourceView),[sourceView]);
 const ref=useRef(null),content=useRef(null);
 const fit=useCaptionFit(ref,content,view,scale,false,font,ratios,typography);
 const n=view.columns.length,rows=view.columns[0]?.lines.length||0;
 return <div ref={ref} className={'caption '+(large?'audience-caption':'monitor-caption')} data-kind={view.kind} data-font={font} data-relative={typography?.relative??100} data-ratios={fit.ratios.join(':')} data-wrap={fit.wrapped} data-lines={fit.lines} data-reduced={fit.reduced} data-risk={fit.tooSmall||fit.overflow} style={{fontFamily:captionFamily(font)}}>{view.kind==='image'&&<CueImage image={view.image}/>} {view.kind==='opening'&&<OpeningImage yOffset={typography?.openingYOffset} scale={typography?.openingScale} width={typography?.openingWidth}/>}<div ref={content} className="caption-grid" style={{gridTemplateColumns:'repeat('+Math.max(n,1)+', minmax(0,1fr))'}}>
 {n>1&&view.columns.map((c,i)=><div key={'h'+i} className="caption-actor">{c.actor}</div>)}
 {Array.from({length:rows},(_,r)=>view.columns.map((c,i)=><div className="caption-cell" key={r+':'+i}>{c.lines[r]||'\u00a0'}</div>))}
 </div></div>
}
function Audience(){
 const [frame,setFrame]=useState({sequence:-1,view:black,captionFont:DEFAULT_FONT});
 useEffect(()=>{
  if(!api)return;let alive=true,latestSequence=-1,loading=null;
  const receive=f=>{
   if(!alive||f.sequence<latestSequence)return;
   if(f.sequence===latestSequence&&loading===f.sequence)return;
   latestSequence=f.sequence;loading=f.sequence;
   const commit=()=>{if(alive&&f.sequence===latestSequence){loading=null;setFrame(old=>f.sequence>=old.sequence?{...f}:old)}};
   if(f.view.kind==='black'){commit();return}
   if(f.view.kind==='image'){loadCueImage(f.view.image).then(commit).catch(()=>{if(alive&&f.sequence===latestSequence){loading=null;setFrame(old=>({...old,view:black}))}});return}
   if(f.view.kind==='opening'){loadOpeningImage().then(commit).catch(()=>{if(f.sequence===latestSequence)loading=null});return}
   ensureStyledFont(readFont(f.captionFont),f.typography?.weight??600,f.view).then(commit).catch(()=>{if(f.sequence===latestSequence)loading=null});
  };
  const off=api.onOutput(receive);api.outputState().then(receive).catch(()=>{});return()=>{alive=false;off()};
 },[]);
 useEffect(()=>{if(frame.sequence<0)return;let a,b;a=requestAnimationFrame(()=>{b=requestAnimationFrame(()=>api?.ack(frame.sequence))});return()=>{cancelAnimationFrame(a);cancelAnimationFrame(b)}},[frame]);
 return <main className="audience"><Caption view={frame.view} scale={readScale(frame.captionScale)} font={readFont(frame.captionFont)} ratios={frame.ratios??null} typography={frame.typography} large/></main>
}
function PlaceIcon(){return <svg className="place-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 5.2-8 11-8 11S4 15.2 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>}
function SearchText({text,query}){if(!query?.trim()||typeof text!=='string')return text;const needle=query.trim(),lower=text.toLocaleLowerCase(),term=needle.toLocaleLowerCase(),parts=[];let pos=0,found;while((found=lower.indexOf(term,pos))>=0){parts.push(text.slice(pos,found),<mark className="script-search-match" key={found}>{text.slice(found,found+needle.length)}</mark>);pos=found+needle.length}parts.push(text.slice(pos));return parts}
function SourceRuns({runs,text,query}){return Array.isArray(runs)?runs.map((r,i)=><span key={i} className={(r.bold?'source-bold ':'')+(r.red?'source-red ':'')+(r.italic?'source-italic':'')}><SearchText text={r.text} query={query}/></span>):<SearchText text={text} query={query}/>}
function loadBrowserScale(){try{return readScale(Number(localStorage.getItem('cue-deck.caption-scale.v1')||DEFAULT_SCALE))}catch{return DEFAULT_SCALE}}
function loadBrowserFont(){try{return readFont(localStorage.getItem('cue-deck.caption-font.v1'))}catch{return DEFAULT_FONT}}
const demoSnapshot={revision:0,captionScale:loadBrowserScale(),captionFont:loadBrowserFont(),deck:demo,state:openingPlayback(),active:'demo',versions:[{id:'demo',title:demo.title,revision:demo.revision,count:demo.frames.length}],output:{open:false,ready:false,displayId:null,ack:-1}};
function loadPrefs(){try{return cleanPrefs(JSON.parse(localStorage.getItem('cue-deck.operator.v1')||'{}'))}catch{return {...defaultPrefs}}}
function ErrorMark({count,past=false}){
 if(!count)return null;
 const label='리허설 오류 기록 '+count+'회';
 return <span className={'error-mark'+(past?' past-mark':'')} role="img" aria-label={label} title={label}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0"/></svg><span>{count}</span></span>;
}
function LibraryIcon({name,size=16}){
 const paths={file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h6',check:'m5 12 4 4L19 6',compare:'M8 3 4 7l4 4M4 7h12a4 4 0 0 1 4 4M16 21l4-4-4-4m4 4H8a4 4 0 0 1-4-4',trash:'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7',upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',history:'M3 12a9 9 0 1 1 3 7M3 5v7h7m2-5v6l4 2',music:'M4 5h16M4 10h12M4 15h8m4 4V9l5-1v9m-5 2c-4 0-4-4 0-4m5 2c-4 0-4-4 0-4',archive:'M3 4h18v5H3zM5 9v12h14V9m-9 4h4',restore:'M3 7h18v14H3zM3 7l3-4h12l3 4M12 10v7m-3-3 3-4 3 4',chevron:'m9 5 7 7-7 7',disconnect:'M4 4h16v13H4z M8 21h8m-4-4v4M8 8l8 5m0-5-8 5',monitorOff:'M4 4h16v13H4z M8 21h8m-4-4v4M3 2l18 20',refresh:'M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-4l2 3M19 15a8 8 0 0 1-13 4l-2-3'};
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name==='more'?<><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>:<path d={paths[name]}/>}</svg>
}
function DeleteSummary({type,title,detail,children}){
 const cue=type==='cue';
 return <section className="delete-summary"><div className="confirmation-symbol danger-symbol"><LibraryIcon name="trash" size={22}/></div><h2>{cue?'이 큐를 삭제할까요?':'이 대본을 삭제할까요?'}</h2><div className="delete-target-summary"><small>{title}</small><strong>{detail}</strong></div><div className="delete-consequences"><small>{cue?'송출 큐만 삭제돼요.':'로컬 대본 목록에서 이 버전만 삭제돼요.'}</small><div><LibraryIcon name="check"/><span>{cue?'원본 대본은 유지돼요.':'원본 파일과 리허설 기록은 유지돼요.'}</span></div><div><LibraryIcon name={cue?'history':'upload'}/><span>{cue?'수정 이력에서 복원할 수 있어요.':'JSON 파일을 다시 불러올 수 있어요.'}</span></div>{cue&&<small>이후 큐 번호는 자동으로 조정돼요.</small>}</div>{children}</section>
}
function LibraryVersions({versions,active,locked,busy,canDelete,onInspect,onDelete}){
 const [menu,setMenu]=useState(null),root=useRef(null);
 useEffect(()=>{if(!menu)return;const close=e=>{const row=root.current?.querySelector('[data-version-menu-open="true"]');if(!row?.contains(e.target))setMenu(null)};document.addEventListener('pointerdown',close,true);return()=>document.removeEventListener('pointerdown',close,true)},[menu]);
 useEffect(()=>{if(busy)setMenu(null)},[busy]);
 const sorted=sortLibraryVersions(versions).sort((a,b)=>Number(b.id===active)-Number(a.id===active));
 const entry=v=>{const current=v.id===active,open=!current&&menu===v.id;return <div key={v.id} className={'version'+(current?' active-version':'')} data-version-menu-open={open}><div className="version-row"><LibraryIcon name="file" size={22}/><div className="version-info"><b>{v.title}</b><div className="muted">{v.revision} · {v.count} cues</div><div className="muted" data-library-import-time={v.importedAt??undefined}>{importTimeLabel(v)}</div></div>{current?<span className="version-current"><LibraryIcon name="check"/>사용 중</span>:<div className="version-actions"><button disabled={locked||busy} onClick={()=>{setMenu(null);onInspect(v.id,true)}}>활성화</button><button type="button" className="script-icon-action version-more" aria-label={v.title+' '+v.revision+' 더보기'} aria-expanded={open} disabled={busy} onClick={()=>setMenu(open?null:v.id)}><LibraryIcon name="more" size={20}/></button></div>}</div>{open&&<div className="version-menu" role="group" aria-label="대본 추가 작업"><button disabled={busy} onClick={()=>{setMenu(null);onInspect(v.id)}}><LibraryIcon name="compare"/>비교</button><button className="version-delete" aria-label={v.title+' '+v.revision+' 삭제'} title={v.id==='demo'?'기본 테스트 대본은 유지됩니다':'버전 삭제'} disabled={locked||busy||!canDelete||v.id==='demo'} onClick={()=>{setMenu(null);onDelete(v)}}><LibraryIcon name="trash"/>삭제</button></div>}</div>};
 return <div className="library-versions" ref={root}><div className="version-section-label">현재 사용 중</div>{sorted.filter(v=>v.id===active).map(entry)}{sorted.some(v=>v.id!==active)&&<><div className="version-section-label">다른 대본</div>{sorted.filter(v=>v.id!==active).map(entry)}</>}</div>
}
function LibraryAction({icon,children,onClick,disabled,primary=false}){
 return <button type="button" className={'library-action'+(primary?' primary':'')} disabled={disabled} onClick={onClick}><LibraryIcon name={icon}/><span>{children}</span><LibraryIcon name="chevron" size={14}/></button>
}
function OperatorNotice({kind,children,actions}){
 return <div className={'operator-notice'+(actions?' insert-toast':'')} data-kind={kind} role={kind==='error'?'alert':'status'}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/>{kind==='success'?<path d="m8 12 3 3 5-6"/>:kind==='error'?<path d="m9 9 6 6m0-6-6 6"/>:<path d="M12 7v5m0 4h.01"/>}</svg><span className="notice-message">{children}</span>{actions}</div>;
}
function Splitter({label,value,min,max,onChange,onReset,direction=1}){
 const drag=useRef(null);
 return <div role="separator" tabIndex={0} aria-label={label} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max} aria-valuenow={Math.round(value)} className="splitter"
 onPointerDown={e=>{if(e.button!==0)return;drag.current={x:e.clientX,value};e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault()}}
 onPointerMove={e=>{if(drag.current)onChange(drag.current.value+(e.clientX-drag.current.x)*direction)}}
 onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onLostPointerCapture={()=>drag.current=null}
 onDoubleClick={onReset} onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();onChange(e.key==='Home'?min:e.key==='End'?max:value+(e.key==='ArrowRight'?12:-12)*direction)}}}><span/></div>
}
function Operator(){
 const [snap,setSnap]=useState(demoSnapshot),[query,setQuery]=useState(''),[error,setError]=useState(''),[dialog,setDialog]=useState(null),[screens,setScreens]=useState([]),[display,setDisplay]=useState(''),[busy,setBusy]=useState(false);
 const [settingsAnchor,setSettingsAnchor]=useState(null);
 const toggleSettings=e=>{const anchor=e.currentTarget;setSettingsAnchor(old=>old===anchor?null:anchor)};
 const closeSettings=()=>{const active=document.activeElement;if(active===settingsAnchor||active?.closest?.('#script-settings-popover,#monitor-settings-popover,#focus-search-popover,#focus-more-popover'))active.blur();setSettingsAnchor(null)};
 const noteReviewReturn=useRef(null);
 const editGuard=useRef(null),leaveAction=useRef(null);const [confirmLeave,setConfirmLeave]=useState(false);
 const inFlight=useRef(false),reader=useRef(null),latest=useRef(snap),workspace=useRef(null),searchInput=useRef(null),fileInput=useRef(null);
 const [libraryReady,setLibraryReady]=useState(false),[review,setReview]=useState(null),[holdCursor,setHoldCursor]=useState(null);
 const [prefs,setPrefs]=useState(loadPrefs),[workspaceWidth,setWorkspaceWidth]=useState(1400),[matchIndex,setMatchIndex]=useState(0),[collapsedActs,setCollapsedActs]=useState({}),[browseScene,setBrowseScene]=useState(null);
 const {deck,state,output}=snap;
 const [fullConsole,setFullConsole]=useState(false),[focusScenes,setFocusScenes]=useState(false),[focusSearch,setFocusSearch]=useState(false);
 const focusMode=!!output.open&&!fullConsole;
 useEffect(()=>setSettingsAnchor(null),[focusMode,dialog,output.testing]);
 const {fontSize:size,followAnchor}=prefs;
 const sceneOpen=focusMode?focusScenes:prefs.sceneOpen;
 const setSceneOpen=value=>focusMode?setFocusScenes(value):setPref('sceneOpen',value);
 useEffect(()=>{setFullConsole(false);setFocusScenes(false);setFocusSearch(false)},[output.open]);
 const [expandedPast,setExpandedPast]=useState(()=>new Set());
 const setPref=(key,value)=>setPrefs(old=>cleanPrefs({...old,[key]:value}));
 useEffect(()=>{try{localStorage.setItem('cue-deck.operator.v1',JSON.stringify(prefs))}catch{}},[prefs]);
 useLayoutEffect(()=>{const el=workspace.current;if(!el)return;const update=()=>setWorkspaceWidth(el.clientWidth);const ro=new ResizeObserver(update);ro.observe(el);update();return()=>ro.disconnect()},[]);
 const widths=fitLayout(workspaceWidth,{...prefs,sceneOpen});
 const [widthIndex,setWidthIndex]=useState(null);
 const [editTarget,setEditTarget]=useState(null),[insertDraft,setInsertDraft]=useState(null),[insertNotice,setInsertNotice]=useState(null),[deleteCue,setDeleteCue]=useState(null);
 const [deleteTarget,setDeleteTarget]=useState(null),[exportStatus,setExportStatus]=useState('');
 const widthsByCue=snap.captionWidths??{};const settings=useMemo(()=>readSettings(snap.captionSettings,snap.captionFont,snap.captionScale),[snap.captionSettings,snap.captionFont,snap.captionScale]);const captionScale=settings.style.scale,captionFont=settings.style.font;
 const monitorSettings=snap.liveCaptionStyle?{...settings,style:snap.liveCaptionStyle}:settings;
 const [imageStyleTarget,setImageStyleTarget]=useState(null);const [styleIndex,setStyleIndex]=useState(null),[styleExample,setStyleExample]=useState('current');const frames=deck.frames;const {target:next}=cueTarget(state.index,null,frames.length);
 const displayDeck=useMemo(()=>readerDeck(deck),[deck]);
 const navigation=useMemo(()=>buildNavigation(displayDeck),[displayDeck]);
 const reading=useMemo(()=>buildReaderSteps(displayDeck),[displayDeck]);
 const holdKey=holdCursor?.active===snap.active&&holdCursor?.index===state.index&&viewFor(deck,state).kind==='black'?holdCursor.key:null;
 useEffect(()=>{setHoldCursor(null)},[snap.active,output.open]);
 const holdStep=holdKey?reading.steps[reading.positions.get(holdKey)]:null;
 const nextRead=readerTarget(reading,state.index,holdKey,1);
 const arrowHint=readerOutputHint(displayDeck,nextRead);
 const previousRead=readerTarget(reading,state.index,holdKey,-1);
 const canReturnOpening=!previousRead&&(state.index>=0||!!holdStep);
 const liveIndex=holdStep?null:state.index;
 const rehearsal=useRehearsal(snap.active);
 const grouping=useMemo(()=>buildCueGroups(displayDeck),[displayDeck]);
 const sourceGrouping=useMemo(()=>buildCueGroups(deck),[deck]);
 const currentBlockId=state.opening?'opening-card':holdStep?.blockId??readerBlockId(frames[state.index],deck);
 const blockPositions=useMemo(()=>new Map(displayDeck.blocks.map((b,i)=>[b.id,i])),[displayDeck]);
 const protectedIds=new Set([currentBlockId,nextRead?.blockId,...(next==null?[]:grouping.ranges.get(next)??[frames[next]?.blockId])]);
 useEffect(()=>setExpandedPast(new Set()),[snap.active,currentBlockId]);
 const togglePast=key=>setExpandedPast(old=>{const n=new Set(old);n.has(key)?n.delete(key):n.add(key);return n});
 const markTarget=useMemo(()=>currentTarget(deck,snap.active,state.index,holdStep,sourceGrouping.ranges),[deck,snap.active,state.index,holdStep,sourceGrouping]);
 const canMark=libraryReady&&!busy&&rehearsal.enabled&&!!markTarget&&!output.testing&&(!output.open||output.ready);
 const [shortcutNotice,setShortcutNotice]=useState('');
 const [quickNote,setQuickNote]=useState(null);
 const closeQuickMemo=()=>{setQuickNote(null);setDialog(null);document.activeElement?.blur()};
 const shortcutTimer=useRef(null);
 const showShortcutNotice=message=>{setShortcutNotice(message);clearTimeout(shortcutTimer.current);shortcutTimer.current=setTimeout(()=>setShortcutNotice(''),2400)};
 useEffect(()=>()=>clearTimeout(shortcutTimer.current),[]);
 const notesByKey=useMemo(()=>{const m=new Map();for(const n of rehearsal.log.notes)if(n.sessionId===rehearsal.sessionId&&n.active===snap.active)m.set(n.key,n.events.length);return m},[rehearsal.log,rehearsal.sessionId,snap.active]);
 const markBadge=key=><ErrorMark count={notesByKey.get(key)??0}/>;
 const sceneId=navigation.blockById.get(holdStep?.blockId??readerBlockId(frames[state.index],deck))?.sceneId;
 const scene=navigation.byScene.get(sceneId)?.scene;
 const matches=useMemo(()=>searchBlocks(displayDeck.blocks.map(b=>{const title=editedHeading(deck,b);return title?{...b,text:b.text+' '+title}:b}),query,displayDeck.frames),[deck,displayDeck,query]);
 const matchSet=useMemo(()=>new Set(matches),[matches]);
 const activeMatch=matches[matchIndex]??null;
 const searchTargets=useMemo(()=>searchCueTargets(displayDeck,activeMatch,query,grouping),[displayDeck,activeMatch,query,grouping]);
 const num=i=>i==null||i<0?'—':String(i+1).padStart(3,'0');
 const browse=(id)=>{if(!id)return;const s=navigation.blockById.get(id)?.sceneId;setBrowseScene(s??null);queueJump(id,true,true)};
 const seekMatch=(delta)=>{const i=stepMatch(matchIndex,delta,matches.length);if(i>=0){setMatchIndex(i);browse(matches[i])}};
 useEffect(()=>{setMatchIndex(0);if(matches.length)browse(matches[0])},[query,matches.length]);

 useEffect(()=>{let alive=true,received=false,loadError='';const receive=s=>{if(alive&&s?.deck&&s.revision>=latest.current.revision){latest.current=s;setSnap(s);if(!received){received=true;setLibraryReady(true);if(loadError)setError(old=>old===loadError?'':old)}}};const off=api?.onState(receive);const pending=api?api.state():loadBrowserLibrary(latest.current);pending.then(receive).catch(e=>{if(alive&&!received){loadError=e.message||'대본 상태를 불러오지 못했습니다.';setError(loadError)}});return()=>{alive=false;off?.()}},[]);
 const apply=s=>{if(s.revision>=latest.current.revision){latest.current=s;setSnap(s)}};
 const run=async(fn)=>{if(inFlight.current)return null;inFlight.current=true;setBusy(true);setError('');try{const result=await fn();if(result?.deck)apply(result);return result}catch(e){setError(e.message);return null}finally{inFlight.current=false;setBusy(false)}};
 const jump=(id,exact=false,browsing=false)=>{if(!id)return;const root=reader.current,node=document.getElementById('block-'+id);if(root&&node){const live=latest.current;const independent=!browsing&&id===readerBlockId(live.deck.frames[live.state.index],live.deck)?root.querySelector('.black-cue-card[data-motion-cue="'+live.state.index+'"]'):null;const target=independent&&!independent.closest('[hidden]')?independent:exact?node:node.closest('.cue-group')||node;const rect=target.getBoundingClientRect();const top=rect.top-root.getBoundingClientRect().top+root.scrollTop;
  const nextRects=[...root.querySelectorAll('.cue-group.next,.cue-group-extra.next,.block.next,.block.reading-next')].map(el=>el.getBoundingClientRect()).filter(r=>r.height>0&&r.top>=rect.bottom-2).sort((a,b)=>a.top-b.top);
  const span=nextRects.length?nextRects[0].bottom-rect.top:rect.height;
  const offset=browsing?root.clientHeight*.30:followScrollOffset(root.clientHeight,span,followAnchor);
  root.scrollTo({top:Math.max(0,top-offset),behavior:'instant'})}};
 const jumpRef=useRef(jump),jumpTicket=useRef(0);
 jumpRef.current=jump;
 const queueJump=(id,exact=false,browsing=false)=>{const ticket=++jumpTicket.current;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket===jumpTicket.current)jumpRef.current(id,exact,browsing)}))};
 // Geometry changes in the operator UI must never issue playback commands.
 useLayoutEffect(()=>{if(!query.trim()&&!browseScene&&currentBlockId)queueJump(currentBlockId,!!holdStep)},[focusMode,sceneOpen,followAnchor,size,workspaceWidth]);
 const openScriptSearch=()=>{setFocusSearch(true);requestAnimationFrame(()=>searchInput.current?.focus())};
 const clearScriptSearch=()=>{setQuery('');setFocusSearch(false);setBrowseScene(null);setExpandedPast(new Set());searchInput.current?.blur();queueJump(currentBlockId,!!holdStep)};
 const command=async(type,index)=>{if(!libraryReady||inFlight.current)return;const result=await run(async()=>{if(api)return api.command({type,index});const s=latest.current;return {...s,state:playback(s.state,{type,index},s.deck.frames.length)}});if(result&&['GO','PREV','OPENING'].includes(type)){setHoldCursor(null);setFocusSearch(false);setQuery('');setBrowseScene(null);const id=result.state.opening?'opening-card':readerBlockId(result.deck.frames[result.state.index],result.deck);queueJump(id)}return result};
 const openNumberSearch=()=>{if(libraryReady&&!busy&&!output.testing){setError('');setDialog('numbers')}};
 const locateNumber=index=>{setDialog(null);setFocusSearch(false);setQuery('');browse(readerBlockId(frames[index],deck))};
 const sendCard=async index=>{if(disabled||inFlight.current||!Number.isInteger(index)||!frames[index]||latest.current.active!==snap.active)return;const r=await command('GO',index);if(r&&r.state.index===index){searchInput.current?.blur();setFocusSearch(false);setQuery('');setBrowseScene(null);queueJump(readerBlockId(r.deck.frames[index],r.deck))}};
 const sendReadingCard=async target=>{
  if(!target||disabled||inFlight.current||latest.current.active!==snap.active)return;
  if(target.kind==='cue'){await sendCard(target.index);return}
  const before=latest.current;
  const result=await command('HOLD',target.anchor);
  if(!result||result.active!==before.active||result.state.index!==target.anchor||viewFor(result.deck,result.state).kind!=='black')return;
  setHoldCursor({active:result.active,index:result.state.index,key:target.key});
  searchInput.current?.blur();setFocusSearch(false);setQuery('');setBrowseScene(null);queueJump(target.blockId,true);
 };
 const locateSearchCue=index=>{if(frames[index])browse(readerBlockId(frames[index],deck))};
 const go=()=>{if(next===null||disabled)return;command('GO',next)};
 const disabled=!libraryReady||busy||output.testing||(output.open&&!output.ready);
 const stepReader=async(delta)=>{
  if(disabled||inFlight.current)return;
  const target=readerTarget(reading,state.index,holdKey,delta);if(!target){if(delta<0&&canReturnOpening)await command('OPENING');return;}
  if(target.kind==='cue'){await command('GO',target.index);return}
  // Entering unanchored drama/NAR is a manual BLACK, not a new audience cue.
  // Subsequent dialogue cards do not resend an already black frame.
  const before=latest.current;
  const result=before.state.opening?await command('HOLD',-1):viewFor(before.deck,before.state).kind==='black'?before:await command('BLACK');
  if(!result||result.active!==before.active||result.state.index!==before.state.index)return;
  setHoldCursor({active:result.active,index:result.state.index,key:target.key});
  setFocusSearch(false);setQuery('');setBrowseScene(null);queueJump(target.blockId,true)
 };
 const blackAction=()=>!holdStep&&!output.testing&&state.blackout&&(state.index>=0||state.opening)?'RESTORE':'BLACK';
 const triggerBlack=()=>{
  const type=blackAction();
  if(!libraryReady||inFlight.current||(type==='RESTORE'&&disabled)){showShortcutNotice('송출 준비 중 · 잠시 후 B를 다시 누르세요');return}
  command(type);
 };
 const triggerMark=()=>{
  if(!rehearsal.enabled){showShortcutNotice('E · 오류 기록 저장 상태를 확인하세요');return}
  if(!canMark||inFlight.current){showShortcutNotice('E · 활성 대본 및 송출 준비 상태를 확인하세요');return}
  const note=rehearsal.mark(markTarget);
  if(note){setQuickNote(note);setDialog('quick-error-memo')}
 };
 // Capture phase avoids losing B/E when a focused console button handles input.
 // Keep editors, settings dialogs, IME composition, and resize handles protected.
 const requestEditorLeave=(action=()=>setDialog(dialog==='cue-editor'?(editTarget?.returnToNotes?'rehearsal':editTarget?.confirmSource?'source-review':null):null))=>{if(busy||editGuard.current?.blocked)return;if(editGuard.current?.dirty){leaveAction.current=action;setConfirmLeave(true)}else action()};
 const finishLeave=()=>{const action=leaveAction.current;leaveAction.current=null;setConfirmLeave(false);action?.()};
 const cancelLeave=()=>{leaveAction.current=null;setConfirmLeave(false)};
 const requestEnd=()=>{if(output.open&&!inFlight.current)setDialog('end-output')};
 const endPerformance=async()=>{if(!api||!output.open||inFlight.current)return;const result=await run(()=>api.stop());if(result){setHoldCursor(null);setDialog(null)}};
 const keyHandler=useRef(null);
 keyHandler.current=e=>{
  if(e.defaultPrevented)return;
  if(output.open&&emergencyBlackShortcut(e)){e.preventDefault();if(!e.repeat){if(api)api.command({type:'BLACK'}).then(apply).catch(err=>setError(err.message));else command('BLACK')}return}
  if(e.isComposing)return;
  const key=String(e.key??'').toLowerCase();
  if(settingsAnchor&&!dialog){if(key==='escape'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.repeat){e.preventDefault();closeSettings()}return}
  const editing=blockedShortcutTarget(e.target)||blockedShortcutTarget(document.activeElement);
  if(key==='escape'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.repeat){
   if(confirmLeave){e.preventDefault();cancelLeave();return}
   if(dialog==='scripts'){const more=document.querySelector('.version-more[aria-expanded="true"]');if(more){e.preventDefault();more.click();more.focus();return}}
   if(!confirmLeave&&(e.target?.closest?.('.actor-picker')?.querySelector('[role="combobox"][aria-expanded="true"]')||document.querySelector('.insert-popover')))return;
   if(dialog==='quick-error-memo')return; // The memo handles ESC, including when its text field is focused.
   if(['caption-style','program-image-style','operator-caption-style'].includes(dialog)){e.preventDefault();if(!busy)setDialog(null);return}
   if(['cue-editor','add-cue','caption-widths','long-review'].includes(dialog)){e.preventDefault();requestEditorLeave();return}
   if(dialog==='numbers'){e.preventDefault();if(!busy){document.activeElement?.blur();setDialog(null)}return}
   if(editing)return; // Search and edit fields retain their own ESC behavior.
   if(dialog){e.preventDefault();if(!busy)setDialog(null);return}
   if(output.open){e.preventDefault();requestEnd();return}
  }
  if(dialog||editing)return;
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&key==='f'&&!e.altKey){e.preventDefault();if(!e.repeat)openNumberSearch();return}
  if((e.ctrlKey||e.metaKey)&&key==='f'){e.preventDefault();openScriptSearch();return}
  if((e.ctrlKey||e.metaKey)&&key==='z'&&!e.shiftKey&&!e.repeat&&!e.altKey&&rehearsal.enabled){e.preventDefault();rehearsal.undo();return}
  const letter=shortcutLetter(e);
  if(letter){
   e.preventDefault();
   if(e.repeat)return;
   if(letter==='black')triggerBlack();else triggerMark();
   return;
  }
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.tagName==='BUTTON')return;
  if(e.code==='Space'){e.preventDefault();if(!disabled)go()}
  else if(e.key==='ArrowRight'){e.preventDefault();stepReader(1)}
  else if(e.key==='ArrowLeft'){e.preventDefault();stepReader(-1)}
 };
 useEffect(()=>{const fn=e=>keyHandler.current?.(e);window.addEventListener('keydown',fn,true);return()=>window.removeEventListener('keydown',fn,true)},[]);
 useEffect(()=>{if(dialog!=='output'||!api?.hideDisplayIdentification)return;return()=>{api.hideDisplayIdentification().catch(()=>{})}},[dialog]);
 const refreshDisplays=async()=>{try{const ds=await api.displays();setScreens(ds);setDisplay(old=>ds.some(d=>String(d.id)===old&&(!d.operator||ds.length===1))?old:String((ds.length===1?ds[0]:ds.find(d=>!d.operator))?.id??''))}catch(e){setError(e.message)}};
 const [preflight,setPreflight]=useState(null),[preflightBusy,setPreflightBusy]=useState(false),[recoverOutput,setRecoverOutput]=useState(false);
 const openSetup=async(recover=false)=>{if(!api){setError('외부 디스플레이 송출은 Electron 앱에서 실행하세요.');return}try{const ds=await api.displays();setScreens(ds);setDisplay(String((ds.length===1?ds[0]:ds.find(d=>!d.operator))?.id??''));setPreflight(null);setRecoverOutput(recover===true&&!!latest.current.output.error);setDialog('output')}catch(e){setError(e.message)}};
 const activateVersion=async(id,options)=>{
  const r=await run(()=>api?api.activate(id,options):activateBrowserDeck(id,latest.current,options));
  if(r){setHoldCursor(null);setQuery('');setBrowseScene(null);setCollapsedActs({});setReview(null);setDialog('scripts');queueJump(r.deck.blocks[0]?.id)}
 };
 const inspectVersion=async(id,activateOther=false)=>{
  const result=await run(()=>api?api.compare(id):compareBrowserDeck(id));
  if(!result)return;
  if(!result.comparable&&activateOther){await activateVersion(id,{expectedActive:result.baseId,reviewed:false});return}
  setReview(result);setDialog('review');
 };
 const requestDelete=v=>{if(output.open||busy||v.id===snap.active||v.id==='demo')return;setDeleteTarget({id:v.id,title:v.title,revision:v.revision,expectedActive:snap.active});setDialog('delete-version')};
 const confirmDelete=async()=>{if(!deleteTarget||output.open||busy)return;const {id,expectedActive}=deleteTarget;const r=await run(()=>api?api.deleteVersion(id,expectedActive):deleteBrowserDeck(id,expectedActive,latest.current));if(r){setDeleteTarget(null);setDialog('scripts')}};
 const exportCurrent=()=>run(async()=>{const s=latest.current;if(s.output.open)throw Error('공연 종료 후 내보내세요.');if(api){const result=await api.exportDeck(s.active);if(result.saved)setExportStatus('JSON 내보내기 완료');return result}const blob=new Blob([JSON.stringify(withPerformance(s.deck,readSettings(s.captionSettings,s.captionFont,s.captionScale),s.captionWidths??{}),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=s.deck.title.replace(/[\\/:*?"<>|]/g,'_')+'.cuedeck.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setExportStatus('JSON 다운로드 요청 완료')});
 const exportBackup=()=>run(async()=>{if(!rehearsal.enabled)throw Error('오류 기록 저장소를 먼저 확인하세요.');const result=await api.exportBackup(latest.current.active,prefs,rehearsal.log);if(result.saved)setExportStatus('공연 백업 저장 완료 · 이미지 '+result.images+'개 · 오류 기록 '+result.notes+'건');return result});
 const restoreBackup=()=>run(async()=>{if(!rehearsal.enabled)throw Error('기존 오류 기록 저장소를 먼저 확인하세요.');const result=await api.restoreBackup(latest.current.active);if(!result)return null;apply(result.snapshot);const notesOk=rehearsal.restoreBackup(result.log,result.active);restoreImageNames(result.names);setPrefs(cleanPrefs(result.prefs));setExportStatus(notesOk?'백업 복원 완료 · 별도 대본을 활성화하세요.':'대본·이미지 복원 완료 · 오류 기록 저장 실패. 백업 원본을 보존하세요.');return null});
 const frameByBlock=navigation.byBlock;
 const changeShow=async(patch,close=false)=>{const s=latest.current;if(s.output.open||inFlight.current)return null;const request={...patch,expectedEditCount:patch.expectedEditCount??editCount(s.deck)};const result=await run(()=>api?api.editCue(s.active,request):editBrowserCue(s.active,request,s));if(result){setHoldCursor(null);setQuery('');setBrowseScene(null);if(close)setDialog(null);const f=result.deck.frames.find(f=>f.id===patch.frameId);if(f)queueJump(readerBlockId(f,result.deck),true,true)}return result};
 const requestCueDelete=i=>{if(output.open||busy||!frames[i])return;setDeleteCue({id:frames[i].id,index:i,generation:editCount(deck),active:snap.active});setDialog('delete-cue')};
 const saveInsertion=async(draft,value={})=>{
  const s=latest.current;if(s.active!==draft.active||editCount(s.deck)!==draft.generation||s.output.open){setError('대본이 변경되었습니다. 다시 위치를 선택하세요.');return null}
  const frameId='operator-'+crypto.randomUUID(),patch={...value,...draft.target,action:'insert-at',category:draft.category,frameId,expectedEditCount:draft.generation,...(draft.plan.split?{confirmSplit:true,splitFrameId:'operator-'+crypto.randomUUID()}: {})};
  const result=await changeShow(patch,true);if(result){setInsertDraft(null);setInsertNotice({active:result.active,generation:editCount(result.deck),label:insertionLabels[draft.category]+' 추가 완료'})}return result;
 };
 const chooseInsert=(target,label,category)=>{
  if(!libraryReady||busy||output.open)return;setError('');
  try{const plan=insertionPlan(deck,target),draft={target,label,category,plan,active:snap.active,generation:editCount(deck)};
   if(category==='black'&&!plan.split){saveInsertion(draft);return}
   setInsertDraft(draft);setDialog('add-cue');
  }catch(e){setError(e.message);setInsertNotice({label:e.message,active:snap.active,generation:null})}
 };
 const insertButton=(b,indices=[])=>{if(output.open)return null;const k=b.insertedFrameId?indices[0]:null;const target=k!=null?{afterFrameId:frames[k].id}:{afterBlockId:b.id};
  const label=k!=null?'CUE '+num(k):indices.length?'CUE '+num(indices.at(-1)):b.text.trim().slice(0,45)||'대본 카드';
  return <InsertMenu label={k!=null?'큐 '+num(k)+' 다음 카드 추가':'카드 '+b.id+' 다음 추가'} disabled={!libraryReady||busy} onChoose={category=>chooseInsert(target,label,category)}/>;
 };
  const openCueEditor=(i,returnToNotes=false,confirmSource=false)=>{if(!libraryReady||busy||output.open||!frames[i])return;setError('');setEditTarget({active:snap.active,frameId:frames[i].id,returnToNotes,confirmSource});setDialog('cue-editor')};
 const editButton=i=>output.open?null:<button type="button" key={'edit-'+i} className="cue-edit-icon" title={output.open?'공연 종료 후 편집 가능':'자막 및 송출 위치 수정'} aria-label={'큐 '+num(i)+' 수정'} disabled={!libraryReady||busy||output.open} onClick={()=>openCueEditor(i)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/></svg></button>;
 const editedCaption=i=>frames[i]?.operatorCue?<div className="edited-cue-caption">{frames[i].operatorCue.category!=='image'&&<small>{categoryLabels[frames[i].operatorCue.category]}</small>}{frames[i].operatorCue.category==='image'?<ScriptImagePreview image={frames[i].operatorCue.image}/>:frames[i].operatorCue.category==='black'?<span>검정 화면</span>:<span>{['subtitle','place'].includes(frames[i].operatorCue.category)?effectiveFrame(frames[i]).columns.map(c=>c.lines.join(' / ')).join(' | '):frames[i].operatorCue.text}</span>}</div>:frames[i]?.operatorEdited&&<div className="edited-cue-caption"><small>수정된 송출 자막</small>{frames[i].kind==='black'?<span>검정 화면</span>:frames[i].columns.map((c,j)=><div key={j}>{frames[i].columns.length>1&&<small>{c.actor}</small>}{c.lines.map((l,k)=><div key={k}>{l||'\u00a0'}</div>)}</div>)}</div>;
 const saveCueEdit=async patch=>{
  if(!editTarget||editTarget.active!==latest.current.active||latest.current.output.open)return;
  const result=await run(()=>api?api.editCue(editTarget.active,patch):editBrowserCue(editTarget.active,patch,latest.current));
  if(result){setHoldCursor(null);setQuery('');setDialog(editTarget.returnToNotes?'rehearsal':editTarget.confirmSource?'source-review':null);setEditTarget(null);const edited=result.deck.frames.find(f=>f.id===patch.frameId);if(edited)queueJump(readerBlockId(edited,result.deck),true,true)}
 };
 const preview=next===null?black:effectiveFrame(frames[next]);
 const programView=output.testing?output.testView??black:withImageDraft(viewFor(deck,state),frames[state.index]?.id,snap.liveImageDraft);const programKind=programStyleKind(programView);
 const outputContent=({opening:'오프닝',image:'이미지',black:'BLACK',solo:'자막',overlap:'동시 가창',place:'시간 · 장소',test:'테스트'})[programView.kind]??'대기';
 const outputStatus=output.open?(output.ready?(output.localOnly?'단일 화면':'ON AIR'):'연결 대기'):output.error?'송출 중단':'공연 대기';
 const outputText=output.open&&output.ready?outputStatus+' · '+outputContent:outputStatus;
 const programStyle=monitorStyleFor(monitorSettings,prefs,output.testing?null:frames[state.index],{localOutput:output.open&&output.localOnly,viewKind:programView.kind}),previewStyle=monitorStyleFor(monitorSettings,prefs,preview,{viewKind:preview.kind});
 const saveOperatorStyle=async(_index,value)=>{if(!validStyle(value))return null;setPrefs(old=>cleanPrefs({...old,monitorStyle:value,monitorMode:'readable'}));return true};
 const saveStyle=async(index,value,token=null)=>{const expected=snap.active;return run(async()=>{const s=latest.current;if(s.active!==expected)throw Error('대본이 변경되었습니다.');const updated=editSettings(readSettings(s.captionSettings,s.captionFont,s.captionScale),s.deck,index,value,s.output.open,s.state.index);if(index===null)await ensureStyledFont(updated.style.font,updated.style.weight,viewFor(s.deck,s.state),preview);if(api)return api.setCaptionStyle(expected,index,value,token);const saved=await saveBrowserStyle(expected,updated,s);return {...saved,state:index===null?advanceStyleSequence(saved.state):saved.state}})};
 const openStyle=(index,reviewMode=false,example='current')=>{setStyleIndex(index);setStyleExample(example);setDialog(reviewMode?'long-review':'caption-style')};
 const openProgramStyle=()=>{if(programKind==='image'){setError('');setImageStyleTarget({id:frames[state.index].id,image:programView.image,active:snap.active,generation:editCount(deck)});setDialog('program-image-style')}else if(programKind)openStyle(null,false,programKind==='opening'?'opening':'current')};
 const saveProgramImage=async(target,image,token)=>{const s=latest.current;if(s.active!==target.active||editCount(s.deck)!==target.generation||s.deck.frames[s.state.index]?.id!==target.id)return null;if(api)return run(()=>api.saveImageLayout(target.active,token,target.id,image));return changeShow({action:'convert-cue',frameId:target.id,operatorCue:{category:'image',image},expectedEditCount:target.generation})};
 const programRatios=cueWidths(widthsByCue,frames[state.index]);
 const previewRatios=cueWidths(widthsByCue,preview);
 const openWidths=index=>{setWidthIndex(index);setDialog('caption-widths')};
 const applyWidths=async(index,value)=>{const expected=snap.active;return run(async()=>{if(api)return api.setCaptionWidths(expected,index,value);const s=latest.current;const frame=assertWidthEdit(s.deck,s.active,expected,index,value,false,s.state.index);const next=updateWidths(s.captionWidths??{},frame,value);return saveBrowserWidths(s.active,next,s)})};
 const applyCaptionFont=async(value)=>{
  if(value===captionFont)return;
  await run(async()=>{
   await ensureCaptionFont(value,viewFor(deck,state),preview);
   if(api)return api.setCaptionFont(value);
   localStorage.setItem('cue-deck.caption-font.v1',value);
   const s=latest.current;return {...s,revision:s.revision+1,captionFont:value,state:advanceStyleSequence(s.state)}
  });
 };
 const applyCaptionScale=async(value)=>{
  const r=await run(()=>{if(api)return api.setCaptionScale(value);localStorage.setItem('cue-deck.caption-scale.v1',String(value));const s=latest.current;return {...s,revision:s.revision+1,captionScale:value,state:advanceStyleSequence(s.state)}});
  if(r)setDialog(null);
 };
 return <main className={'console'+(focusMode?' performance-focus':'')} onClick={e=>{if(e.detail>0&&!dialog&&!settingsAnchor)e.target.closest?.('button')?.blur()}}>
 <header className="top" hidden={focusMode}><div className="brand">◈ <b>cue.deck</b><span className="muted"> / {deck.title}</span> <small className="deck-mode">{deck.productionId==='demo'?'테스트 대본':'공연 대본'}</small></div><div className="toolbar"><span className="pill">{deck.revision}</span>{!output.open&&<button onClick={()=>setDialog('scripts')} disabled={!libraryReady||busy}>대본 관리</button>}<button className={output.open?'':'primary'} title={output.open?'공연 종료 (ESC)':'공연 시작'} onClick={()=>output.open?requestEnd():openSetup()} disabled={!libraryReady||busy}>{output.open?'공연 종료':'▶ 공연 시작'}</button></div></header>
 {focusMode?<header className="focus-status" aria-label="공연 집중 모드">
 <span className={'focus-output '+(output.error?'disconnected':output.testing?'testing':output.ready?'on-air':'waiting')} role="status">{outputText}</span>
 <span className="focus-scene" title={scene?.label}>{scene?'ACT '+scene.act+' / '+(scene.number||scene.label):'공연 대기'}{holdStep?' · READ / BLACK':''}</span>
 {grouping.unresolved>0&&deck.productionId!=='demo'&&<button className="group-legacy source-review-link" disabled={busy||output.open} title="원본 연결 검수" onClick={()=>setDialog('source-review')}>미확인 {grouping.unresolved}</button>}
 <span className="grow"/>
 <button type="button" className="script-icon-action" aria-label="장면 패널" title="장면 패널" aria-expanded={sceneOpen} onClick={()=>setSceneOpen(!sceneOpen)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg></button>
 <button type="button" className="script-icon-action" aria-label="검색" title="대본 / 넘버 검색" aria-haspopup="dialog" aria-controls="focus-search-popover" aria-expanded={settingsAnchor?.getAttribute('aria-controls')==='focus-search-popover'} onClick={toggleSettings}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg></button>
 <button className="script-icon-action notes-action" aria-label="오류 기록 보기" title={'오류 기록'+(notesByKey.size?' · '+notesByKey.size+'건':'')} disabled={busy||!libraryReady||output.testing} onClick={()=>{noteReviewReturn.current=null;setDialog('rehearsal')}}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0"/></svg>{notesByKey.size>0&&<span className="notes-count">{notesByKey.size}</span>}</button><button aria-label="운영 설정" aria-haspopup="dialog" aria-controls="script-settings-popover" aria-expanded={settingsAnchor?.getAttribute('aria-controls')==='script-settings-popover'} onClick={toggleSettings} className="script-icon-action"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="#252830"/><circle cx="15" cy="12" r="2" fill="#252830"/><circle cx="10" cy="18" r="2" fill="#252830"/></svg></button>
 
 {output.open&&!output.localOnly&&output.testing&&<button className="output-test-button" disabled={!output.ready||busy} onClick={()=>run(()=>api.testOutput(false))}>테스트 종료 · BLACK</button>}
 <button type="button" className="script-icon-action" aria-label="더보기" title="관객 자막 스타일 · 화면 테스트 · 일반 모드" aria-haspopup="dialog" aria-controls="focus-more-popover" aria-expanded={settingsAnchor?.getAttribute('aria-controls')==='focus-more-popover'} onClick={toggleSettings}><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></button>
 <button className="focus-end-action" title="공연 종료 (ESC)" disabled={!libraryReady||busy} onClick={requestEnd}>공연 종료</button>
 </header>:<div className="status normal-toolbar"><div className="normal-scene-group"><button className="script-icon-action" aria-label="SCENES" title="장면 목록" onClick={()=>setSceneOpen(!sceneOpen)} aria-expanded={sceneOpen}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18v16H3zM9 4v16"/></svg></button><span className="status-scene" title={scene?.label}>{scene?<><small>ACT {String(scene.act).padStart(2,'0')}</small><b>{scene.label}</b></>:'공연 대기'}</span></div><div className="normal-tools"><button className="number-search-button normal-tool" aria-label="넘버 검색" title="넘버 검색" disabled={!libraryReady||busy||output.testing} onClick={openNumberSearch}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h12M3 10h12M3 15h8M16 19V8l5-1v11M16 19c0 3-5 3-5 0s5-3 5 0M21 18c0 3-5 3-5 0"/></svg><span>넘버</span></button>{!output.open&&<button className="caption-scale-button normal-tool" aria-label="자막 검수" title="자막 검수" disabled={!libraryReady||busy} onClick={()=>openWidths(null)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 10h8m-8 4h8"/></svg><span>자막 검수</span></button>}<button className="caption-scale-button normal-tool" aria-label={'관객 자막 스타일 '+captionScale+'%'} title="관객 자막 스타일" disabled={!libraryReady||busy||(output.open&&!output.ready)} onClick={()=>openStyle(null)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16M12 5v14m-4 0h8M4 5v3m16-3v3"/></svg><b>{captionScale}%</b></button><button className="script-icon-action notes-action" aria-label="오류 기록 보기" title={'오류 기록'+(notesByKey.size?' · '+notesByKey.size+'건':'')} disabled={busy||!libraryReady||output.testing} onClick={()=>{noteReviewReturn.current=null;setDialog('rehearsal')}}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0"/></svg>{notesByKey.size>0&&<span className="notes-count">{notesByKey.size}</span>}</button></div><div className="normal-output-group"><span className="normal-mode muted">MANUAL · {api?'LOCAL':'브라우저 연습 모드'}</span><span className={'output-indicator '+(output.error?'disconnected':output.ready?'connected':'muted')} role="status" title={output.error||undefined}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18v13H3zM8 21h8m-4-4v4"/></svg><span>{outputText}</span></span>{output.open&&!output.localOnly&&<button className="output-test-button normal-tool" disabled={!output.ready||busy} onClick={()=>run(()=>api.testOutput(!output.testing))}>{output.testing?'테스트 종료 · BLACK':'화면 테스트'}</button>}{output.open&&<button className="normal-tool" onClick={()=>{setFocusScenes(false);setFullConsole(false)}}>집중 모드</button>}</div></div>}
 <div ref={workspace} className="workspace adjustable" style={{gridTemplateColumns:sceneOpen?widths.left+'px 10px minmax(320px, 1fr) 10px '+widths.right+'px':'minmax(320px, 1fr) 10px '+widths.right+'px'}}>
 {sceneOpen&&<><aside className="scenes panel"><div className="panel-title">SCENES <button type="button" className="script-icon-action scene-close" aria-label="장면 메뉴 접기" title="장면 메뉴 접기" onClick={()=>setSceneOpen(false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m7-11-3 3 3 3"/></svg></button></div>{[1,2].map(act=><section key={act}><button className="act-toggle" aria-expanded={!collapsedActs[act]} onClick={()=>setCollapsedActs(o=>({...o,[act]:!o[act]}))}><span>ACT {String(act).padStart(2,'0')}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={collapsedActs[act]?'m9 5 7 7-7 7':'m5 9 7 7 7-7'}/></svg></button>{!collapsedActs[act]&&deck.scenes.filter(s=>s.act===act).map(s=>{const item=navigation.byScene.get(s.id);const liveScene=s.id===sceneId;const browsed=s.id===browseScene;const count=item.cues.length;const done=item.cues.filter(i=>i<=state.index).length;const completed=!liveScene&&count>0&&done===count;const sceneStatus=liveScene?'현재 장면':completed?'완료': '탐색 가능';return <div key={s.id} className={'scene-group '+(liveScene?'is-live ':'')+(browsed?'is-browsed ':'')+(completed?'is-complete':'')}><button className="scene" title={s.label+' · '+sceneStatus+' · '+done+'/'+count+' 큐'} aria-label={s.label+' · '+sceneStatus+' · '+done+'/'+count+' 큐'} onClick={()=>browse(item.blocks[0]?.id)}><span className="scene-row"><span className="scene-indicator" aria-hidden="true">{completed?<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>:liveScene?<i/>:null}</span><span className="scene-name">{s.label}</span>{liveScene&&<small className="scene-count">{done}/{count}</small>}</span>{liveScene&&count>0&&<span className="scene-progress" aria-hidden="true"><span style={{width:(done/count*100)+'%'}}/></span>}</button>{(liveScene||browsed)&&item.numbers.map((n,i)=><button key={i} className="song-link" title={n.label} onClick={()=>browse(n.blockId)}>{n.label}</button>)}</div>})}</section>)}</aside><Splitter label="장면 패널 너비" value={widths.left} min={150} max={340} onChange={v=>setPref('sceneWidth',v)} onReset={()=>setPref('sceneWidth',defaultPrefs.sceneWidth)}/></>}
 <section className={"script panel"+(prefs.motionEnabled?" spotlight-enabled":"")}><div className="panel-title script-title">SCRIPT <div className="toolbar script-header-actions"><button className="script-icon-action" title="대본 설정 · 글자 크기 및 스크롤" aria-label="대본 설정" aria-haspopup="dialog" aria-controls="script-settings-popover" aria-expanded={settingsAnchor?.getAttribute('aria-controls')==='script-settings-popover'} onClick={toggleSettings}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="#252830"/><circle cx="15" cy="12" r="2" fill="#252830"/><circle cx="10" cy="18" r="2" fill="#252830"/></svg></button></div></div><div className={'search'+(focusSearch||query.trim()?' search-open':'')}><input ref={searchInput} aria-label="대사 · 가사 검색" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();seekMatch(e.shiftKey?-1:1)}else if(e.key==='Escape'){clearScriptSearch()}}} placeholder="대사 · 가사 검색 (⌘/Ctrl F)"/>{query&&<><span className="search-count">{matches.length?matchIndex+1:0}/{matches.length}</span><button aria-label="이전 검색 결과" title="이전 검색 결과" disabled={!matches.length} onClick={()=>seekMatch(-1)}>↑</button><button aria-label="다음 검색 결과" title="다음 검색 결과" disabled={!matches.length} onClick={()=>seekMatch(1)}>↓</button>{searchTargets.length>0&&<div className="search-cue-links">{searchTargets.map(i=><button key={i} aria-label={'검색 큐 '+num(i)+' 위치 이동'} onClick={()=>locateSearchCue(i)}>큐 {num(i)} 이동</button>)}</div>}<button aria-label="검색 지우기" onClick={clearScriptSearch}>×</button></>}</div>{(browseScene||grouping.unresolved>0&&deck.productionId!=='demo')&&<div className="script-location"><span>{browseScene?'탐색 중 · 송출 유지':''}{grouping.unresolved>0&&deck.productionId!=='demo'&&<button className="group-legacy source-review-link" disabled={busy||output.open} title="원본 연결 검수" onClick={()=>setDialog('source-review')}>미확인 큐 {grouping.unresolved}개 ›</button>}</span></div>}{(!focusMode||holdStep)&&<div className={'reader-status'+(holdStep?' is-hold':'')}><span>{holdStep?'드라마 / NAR 읽는 중 · 관객 BLACK':'← → 대본 · B 검정 · E 오류 기록'}</span>{!focusMode&&nextRead?.kind==='hold'&&<span className="reader-next-hint">다음: {navigation.blockById.get(nextRead.blockId)?.kind==='nar'?'NAR':'드라마'} · BLACK</span>}</div>}<div ref={reader} className={'script-scroll'+(size<=12?' reader-dense':'')+(currentBlockId&&!browseScene&&!query.trim()?' reader-follow-tail':'')} style={{fontSize:size}}>
 {!query.trim()&&<article id="block-opening-card" className={'opening-script-card'+(state.opening&&!state.blackout?' is-live':'')} aria-label="오프닝 이미지 카드"><div className="opening-script-meta"><button type="button" className="cue-tag cue-image opening-send-action" disabled={disabled} aria-label="오프닝 이미지 직접 송출" title="오프닝 이미지 직접 송출" onClick={()=>command('OPENING')}><CueTypeIcon type="image"/><span>OPENING</span></button>{state.opening&&!state.blackout&&<span className="opening-live-state"><span aria-hidden="true"/>LIVE</span>}<button type="button" className="cue-edit-icon" aria-label="오프닝 이미지 위치 수정" disabled={busy||!libraryReady||(output.open&&!output.ready)} onClick={()=>openStyle(null,false,'opening')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/></svg></button></div><button type="button" className="opening-script-preview" disabled={disabled} aria-label="오프닝 화면 송출" onClick={()=>command('OPENING')}><div className="script-image-preview"><OpeningImage yOffset={monitorSettings.style.openingYOffset} scale={monitorSettings.style.openingScale} width={monitorSettings.style.openingWidth}/></div></button></article>}
 {grouping.units.map(unit=>{
 const grouped=unit.blocks.length>1;
 const isPast=pastUnit(unit,blockPositions,currentBlockId,protectedIds);
 const compact=isPast&&!query.trim()&&!browseScene;
 const expanded=expandedPast.has(unit.key);
 const isCollapsed=compact&&!expanded;
 const unitCue=unit.index??frameByBlock.get(unit.blocks[0].id)?.[0];
 const summary=unit.blocks.map(b=>displaySource(b).text).join(' / ').replace(/\s+/g,' ').trim();
 const noteCount=unit.blocks.reduce((sum,b)=>sum+(notesByKey.get('read:'+b.id)||0),0)+(unitCue==null?0:notesByKey.get('cue:'+frames[unitCue].id)||0);
 const block=unit.blocks[0];
 const readingTarget=!grouped&&['dialogue','nar'].includes(block.kind)?directReadingTarget(reading,block.id):null;
 const clickable=!!readingTarget||(grouped?unit.index!=null:(frameByBlock.get(block.id)||[]).length===1);
 const wrap=content=><div key={unit.key} className={'reader-unit'+(compact?' past-unit':'')}>
 {compact&&<button className="past-summary" aria-expanded={expanded} aria-label={'이전 대본 '+(unitCue==null?unit.blocks[0].id:'큐 '+num(unitCue))} onClick={()=>togglePast(unit.key)} title={summary}><span className="past-id">{unitCue==null?(blockKinds[unit.blocks[0].kind]||'이전'):num(unitCue)}</span><span className="past-text">{summary}</span><ErrorMark count={noteCount} past/><span aria-hidden="true">{expanded?'▴':'▾'}</span></button>}
 <div className={'reader-unit-content'+(clickable?' cue-clickable':'')} hidden={isCollapsed} data-direct-cue={clickable?unitCue:undefined} title={readingTarget?.kind==='hold'?'클릭하면 해당 대사로 이동하고 BLACK을 송출합니다':clickable?'클릭하면 이 큐를 즉시 송출합니다':undefined} onClick={e=>{if(!clickable||disabled||e.target.closest('button,input,select,textarea,a')||window.getSelection()?.toString())return;if(readingTarget)sendReadingCard(readingTarget);else sendCard(unitCue)}}>{content}</div></div>;
 const i=unit.index;
 const groupStatus=i===liveIndex?'LIVE':i===next?'NEXT':null;
 const renderBlock=(b)=>{
 const indices=frameByBlock.get(b.id)||[];
 if(b.insertedFrameId){
 const k=indices[0],f=frames[k],isBlack=effectiveFrame(f).kind==='black'&&!['nar','dialogue'].includes(f.operatorCue?.category);
 return <article id={'block-'+b.id} key={b.id} className={'block inserted-cue '+(isBlack?'cue-group-extra black-cue-card ':'lyric ')+(k===liveIndex?'live ':'')+(k===next?'next ':'')+(matchSet.has(b.id)?' search-hit ':'')+(activeMatch===b.id?'active-hit':'')} data-inserted-cue={f.id} data-motion-cue={k} title={isBlack?f.trigger:undefined}>
  <div className="block-meta">{f.operatorCue?.category==='image'?(focusMode?null:<span className="block-kind">{f.operatorInserted?'추가 CUE':'연결 CUE'}</span>):<span className="block-kind">{isBlack?'':(!focusMode?(f.operatorInserted?'추가 CUE':'연결 CUE')+' · ':'')}{isBlack?'■':f.operatorCue?categoryLabels[f.operatorCue.category]:f.kind==='overlap'?'동시 가창':f.kind==='black'?'BLACK':'가사'}</span>}{markBadge('cue:'+f.id)}{editButton(k)}<button className={'cue-tag cue-'+cueTagKind(f)+(k===next?' armed':'')+(k===liveIndex?' on-air':'')} aria-label={'큐 '+num(k)+' 직접 송출'} disabled={disabled} onClick={()=>sendCard(k)}><span className="cue-number">{num(k)}</span><CueLabel kind={isBlack?'black':cueTagKind(f)} status={k===liveIndex?'LIVE':k===next?'NEXT':null}/></button></div>
  {isBlack?null:<div className="block-text">{f.operatorCue?(f.operatorCue.category==='image'?<ScriptImagePreview image={f.operatorCue.image}/>:['subtitle','place'].includes(f.operatorCue.category)?effectiveFrame(f).columns.map(c=>c.lines.join(' / ')).join(' | '):f.operatorCue.text):f.kind==='black'?f.trigger:<div className="inserted-lyrics" style={{gridTemplateColumns:'repeat('+Math.max(1,f.columns.length)+', minmax(0,1fr))'}}>{f.columns.map((c,j)=><div key={j}><small>{c.actor}</small>{c.lines.map((line,l)=><div key={l}>{line||'\u00a0'}</div>)}</div>)}</div>}</div>}
  {insertButton(b,indices)}
 </article>
}
const readingNow=holdStep?.blockId===b.id;const readingNext=nextRead?.kind==='hold'&&nextRead.blockId===b.id;
 if(b.kind==='heading')return <article id={'block-'+b.id} key={b.id} className={'block heading script-divider'+(matchSet.has(b.id)?' search-hit':'')+(activeMatch===b.id?' active-hit':'')} aria-label="넘버 / 장면">
 <div className="divider-rule"><span aria-hidden="true"/><div className="divider-text">{editedHeading(deck,b)?<span title={b.text}>{editedHeading(deck,b)}</span>:<SourceRuns runs={b.runs} text={b.text} query={query}/>}</div><span aria-hidden="true"/></div>
 {indices.length>0&&<div className="divider-cues">{indices.map(editButton)}{indices.map(i=><button key={i} className={'cue-tag cue-'+cueTagKind(frames[i])+(i===next?' armed':'')+(i===liveIndex?' on-air':'')} aria-label={'큐 '+num(i)+' 직접 송출'} disabled={disabled} onClick={()=>sendCard(i)}><span className="cue-number">{num(i)}</span><CueLabel kind={cueTagKind(frames[i])} status={i===liveIndex?'LIVE':i===next?'NEXT':null}/></button>)}</div>}
 {insertButton(b,indices)}</article>;
 return <article id={'block-'+b.id} key={b.id} data-cue-status={grouped?groupStatus||undefined:undefined} className={'block '+(!grouped&&indices.includes(liveIndex)?'live ':'')+(!grouped&&indices.includes(next)?'next ':'')+(grouped?'group-member ':'')+(readingNow?'reading-hold ':'')+(readingNext?'reading-next ':'')+b.kind+(matchSet.has(b.id)?' search-hit':'')+(activeMatch===b.id?' active-hit':'')}><div className="block-meta"><span className={'block-kind kind-'+b.kind}>{blockKinds[b.kind]||b.kind}</span><span className="actor-label">{b.actor}</span>{readingNow&&<span className="read-hold-label">READ · BLACK</span>}{!grouped&&markBadge('read:'+b.id)}{!grouped&&indices.map(i=><React.Fragment key={'mark-'+i}>{markBadge('cue:'+frames[i].id)}</React.Fragment>)}{readingNext&&<span className="read-next-label">다음 대본 · BLACK</span>}{b.number&&b.kind==='heading'&&<span className="muted">{b.number}</span>}{!grouped&&indices.map(editButton)}{!grouped&&indices.map(i=><button key={i} className={'cue-tag cue-'+cueTagKind(frames[i])+(i===next?' armed':'')+(i===liveIndex?' on-air':'')} aria-label={'큐 '+num(i)+' 직접 송출'} disabled={disabled} onClick={()=>sendCard(i)}><span className="cue-number">{num(i)}</span><CueLabel kind={cueTagKind(frames[i])} status={i===liveIndex?'LIVE':i===next?'NEXT':null}/></button>)}</div>{b.kind==='place'&&<div className="place-card-icon"><PlaceIcon/></div>}<div className="block-text">{b.sourceCells?<div className="grid gap-3" style={{gridTemplateColumns:"repeat("+b.sourceCells.length+", minmax(0, 1fr))"}}>{b.sourceCells.map((cell,i)=><div key={i} className="min-w-0">{cell?<SourceRuns text={cell} runs={b.cellRuns?.[i]} query={query}/>: "\u00a0"}</div>)}</div>:<SourceRuns {...displaySource(b)} query={query}/>}</div>{insertButton(b,indices)}</article>};
 if(!grouped)return wrap(<>{renderBlock(unit.blocks[0])}{(unit.blocks[0].insertedFrameId?[]:frameByBlock.get(unit.blocks[0].id)||[]).map(k=><React.Fragment key={'ed-'+k}>{editedCaption(k)}</React.Fragment>)}</>);
 const extraCues=unit.blocks.flatMap(b=>(frameByBlock.get(b.id)||[]).filter(k=>k!==i));
 const extraBlackCues=extraCues.filter(k=>effectiveFrame(frames[k]).kind==='black'&&!['nar','dialogue'].includes(frames[k].operatorCue?.category));
 const otherExtraCues=extraCues.filter(k=>!extraBlackCues.includes(k));
 const renderExtraBlackCue=k=>{
  const f=frames[k],status=k===liveIndex?'LIVE':k===next?'NEXT':null;
  const blackPast=k!==liveIndex&&k!==next&&k<state.index;
  const blackKey='black-cue:'+f.id;
  const blackCompact=blackPast&&!query.trim()&&!browseScene;
  const blackExpanded=expandedPast.has(blackKey);
  const blackCollapsed=blackCompact&&!blackExpanded;
  const blackNoteCount=notesByKey.get('cue:'+f.id)||0;
  return <div key={blackKey} className={'reader-unit'+(blackCompact?' past-unit':'')}>
   {blackCompact&&<button className="past-summary" aria-expanded={blackExpanded} aria-label={'이전 대본 큐 '+num(k)+' BLACK'} onClick={()=>togglePast(blackKey)} title={'BLACK · '+f.trigger}><span className="past-id">{num(k)}</span><span className="past-text">{'BLACK · '+f.trigger}</span><ErrorMark count={blackNoteCount} past/><span aria-hidden="true">{blackExpanded?'▴':'▾'}</span></button>}
   <div className="reader-unit-content cue-clickable" hidden={blackCollapsed} data-direct-cue={k} title="클릭하면 이 BLACK 큐를 즉시 송출합니다" onClick={e=>{if(disabled||e.target.closest('button,input,select,textarea,a')||window.getSelection()?.toString())return;sendCard(k)}}>
    <article id={'black-cue-'+f.id} data-motion-cue={k} className={'block inserted-cue cue-group-extra black-cue-card'+(k===liveIndex?' live':'')+(k===next?' next':'')} aria-label={'CUE '+num(k)+' BLACK'} title={f.trigger}>
     <div className="block-meta"><span className="block-kind cue-black" aria-hidden="true">■</span>{f.operatorCue?.category&&f.operatorCue.category!=='black'&&<span className="muted">{categoryLabels[f.operatorCue.category]}</span>}{markBadge('cue:'+f.id)}{editButton(k)}<button className={'cue-tag cue-black'+(k===next?' armed':'')+(k===liveIndex?' on-air':'')} aria-label={'큐 '+num(k)+' 직접 송출'} disabled={disabled} onClick={()=>sendCard(k)}><span className="cue-number">{num(k)}</span><CueLabel kind="black" status={status}/></button></div>

     {!output.open&&<InsertMenu label={'큐 '+num(k)+' 다음 카드 추가'} disabled={!libraryReady||busy} onChoose={category=>chooseInsert({afterFrameId:f.id},'CUE '+num(k),category)}/>}
    </article>
   </div>
  </div>
 };
 return <React.Fragment key={unit.key}>
 {wrap(<section key={unit.key} className={'cue-group block-group '+(i===liveIndex?'live ':'')+(i===next?'next ':'')} data-cue-index={i} aria-label={'큐 '+num(i)+' 가사 그룹'}>
 <div className="cue-group-header"><span className="cue-group-title">{groupStatus==='LIVE'?'PROGRAM · LIVE':groupStatus==='NEXT'?'PREVIEW · NEXT':'송출 가사 그룹'}</span><span className="cue-group-count">{unit.blocks.length}개 원본 카드</span>{markBadge('cue:'+frames[i].id)}{editButton(i)}<button className={'cue-tag cue-'+cueTagKind(frames[i])+(i===next?' armed':'')+(i===liveIndex?' on-air':'')} aria-label={'큐 '+num(i)+' 직접 송출'} disabled={disabled} onClick={()=>sendCard(i)}><span className="cue-number">{num(i)}</span><CueLabel kind={cueTagKind(frames[i])} status={groupStatus}/></button></div>
 {unit.blocks.map(renderBlock)}{editedCaption(i)}
 {otherExtraCues.map(k=><div key={'extra-'+k} data-motion-cue={k} className={'cue-group-extra'+(k===liveIndex?' live':'')+(k===next?' next':'')}><span className="cue-group-title">{k===liveIndex?'PROGRAM · LIVE':k===next?'PREVIEW · NEXT':'추가 큐'}</span>{frames[k].operatorCue?.category==='image'?<div className="extra-image-preview"><ScriptImagePreview image={frames[k].operatorCue.image}/></div>:<span className="muted">{frames[k].trigger}</span>}{markBadge('cue:'+frames[k].id)}{editButton(k)}<button className={'cue-tag cue-'+cueTagKind(frames[k])+(k===next?' armed':'')+(k===liveIndex?' on-air':'')} aria-label={'큐 '+num(k)+' 직접 송출'} disabled={disabled} onClick={()=>sendCard(k)}><span className="cue-number">{num(k)}</span><CueLabel kind={cueTagKind(frames[k])} status={k===liveIndex?'LIVE':k===next?'NEXT':null}/></button>{!output.open&&<InsertMenu label={'큐 '+num(k)+' 다음 카드 추가'} disabled={!libraryReady||busy} onChoose={category=>chooseInsert({afterFrameId:frames[k].id},'CUE '+num(k),category)}/>}</div>)}
 </section>)}
 {extraBlackCues.map(renderExtraBlackCue)}
 </React.Fragment>
 })}
 </div><CueSpotlight readerRef={reader} enabled={prefs.motionEnabled&&!output.testing&&!browseScene&&!query.trim()} speed={prefs.motionSpeed} cue={{deckKey:snap.active,blockId:currentBlockId,index:state.index,kind:programView.kind,hold:!!holdStep,sceneId,finished:state.index===frames.length-1&&!holdStep&&!state.opening}}/></section>
 <Splitter label="송출 모니터 너비" value={widths.right} min={260} max={600} direction={-1} onChange={v=>setPref('monitorWidth',v)} onReset={()=>setPref('monitorWidth',defaultPrefs.monitorWidth)}/>
 <aside className="monitors panel"><div className="monitor-label live-label"><div className="program-title"><i className="program-lamp" aria-hidden="true"/> PROGRAM <small className="program-mode">{output.open?outputText:output.error?'송출 중단':'PREVIEW'}</small></div><span>{holdStep&&<small title={navigation.blockById.get(holdStep.blockId)?.text}>READ · BLACK · </small>}{state.opening&&<small>OPENING · </small>}{num(state.index)} / {frames.length} {!holdStep&&state.index>=0&&editButton(state.index)} {['opening','image'].includes(programKind)&&<button type="button" className="program-live-style" title="현재 콘텐츠 배치 · 공연 중 실시간 반영" aria-label={programKind==='opening'?'PROGRAM 로고 설정':'PROGRAM 이미지 설정'} disabled={output.testing||!libraryReady||busy||(output.open&&!output.ready)} onClick={openProgramStyle}>{programKind==='opening'?'로고 설정':'이미지 설정'}</button>}<button type="button" className="script-icon-action monitor-settings-trigger" aria-label="모니터 설정" title="PROGRAM / PREVIEW 표시 설정" aria-haspopup="dialog" aria-controls="monitor-settings-popover" aria-expanded={settingsAnchor?.getAttribute('aria-controls')==='monitor-settings-popover'} onClick={toggleSettings}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="#191b20"/><circle cx="15" cy="12" r="2" fill="#191b20"/><circle cx="10" cy="18" r="2" fill="#191b20"/></svg></button></span></div>{!focusMode&&<progress className="program-progress" aria-label="공연 진행률" max={frames.length} value={Math.max(0,state.index+1)}/>}{output.open&&output.localOnly&&<small className="monitor-local-note">단일 화면 송출 · PROGRAM은 관객 스타일 유지</small>}<OperatorCaption view={programView} variant="program" showCueHeader compactDiagnostics scale={programStyle.scale} font={programStyle.font} ratios={programRatios} typography={programStyle}/><div className="monitor-label preview-label" data-kind={preview.kind} title="다음 송출 큐 · 방향키로 이동할 때는 하단 오른쪽 화살표 안내 참고">● PREVIEW <span>{num(next)} {next!==null&&editButton(next)}</span></div><OperatorCaption view={preview} variant="preview" showCueHeader compactDiagnostics ended={next===null} scale={previewStyle.scale} font={previewStyle.font} ratios={previewRatios} typography={previewStyle}/>{preview.kind==='solo'&&frames[next]?.kind==='solo'&&<button className="width-edit-button" disabled={busy||!libraryReady||(output.open&&next===state.index)} onClick={()=>openStyle(next,true)}>장문 · 큐 스타일 조절</button>}{preview.kind==='overlap'&&frames[next]?.kind==='overlap'&&<button className="width-edit-button" disabled={busy||!libraryReady||(output.open&&next===state.index)} onClick={()=>openWidths(next)}>{presentCaption(preview).kind==='solo'?'가창 1명 · 전체 너비 검수':('열 너비 · '+(previewRatios?previewRatios.join(':'):'AUTO')+' · 조절')}</button>}</aside>
 {(shortcutNotice||rehearsal.message||rehearsal.error||insertNotice&&insertNotice.active===snap.active&&!output.open)&&<div className={'operator-notice-stack'+(insertNotice&&insertNotice.active===snap.active&&!output.open?' has-actionable-notice':'')}>{shortcutNotice&&<OperatorNotice kind="warning">{shortcutNotice}</OperatorNotice>}{(rehearsal.message||rehearsal.error)&&<OperatorNotice kind={rehearsal.error?'error':'success'}>{rehearsal.error||rehearsal.message.replace(/^⚑\s*/,'')}</OperatorNotice>}{insertNotice&&insertNotice.active===snap.active&&!output.open&&<OperatorNotice kind={insertNotice.generation==null?'error':'success'} actions={<div className="notice-actions">{insertNotice.generation===editCount(deck)&&<button disabled={busy} onClick={async()=>{const r=await changeShow({action:'undo',expectedEditCount:insertNotice.generation});if(r)setInsertNotice(null)}}>실행 취소</button>}<button className="notice-dismiss" aria-label="추가 알림 닫기" title="알림 닫기" onClick={()=>setInsertNotice(null)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>}>{insertNotice.label}</OperatorNotice>}</div>}
 </div>
 {output.error&&!output.open&&<div className="output-failure" role="status"><div className="output-failure-icon"><LibraryIcon name="disconnect" size={20}/></div><div className="output-failure-message"><b>송출 연결이 끊겼어요</b><span>{output.error}</span></div><div className="output-last-position"><small>마지막 위치</small><b>{state.index>=0?'CUE '+num(state.index):'오프닝 / 공연 대기'}</b></div><div className="output-reconnect"><small>큐 위치를 유지한 채 BLACK으로 연결합니다.</small><button className="primary" disabled={busy} onClick={()=>openSetup(true)}><LibraryIcon name="refresh" size={14}/>BLACK으로 재연결</button></div></div>}{error&&<div role="alert" className="error">{error}<button onClick={()=>setError('')}>닫기</button></div>}

 <footer className="transport" aria-label="송출 조작"><button type="button" className="transport-opening" aria-label="오프닝" disabled={disabled} title="오프닝 이미지 송출" onClick={()=>command('OPENING')}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/></svg></button><div className="transport-navigation"><button type="button" className="reader-prev-action" aria-label="이전 대본 단계" disabled={disabled||(!previousRead&&!canReturnOpening)} onClick={()=>stepReader(-1)} title="이전 대본 단계 (←)"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg></button><button type="button" className="primary reader-next-action" aria-label="다음 대본 단계" disabled={disabled||!nextRead} onClick={()=>stepReader(1)} title="다음 대본 단계 (→)"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7"/></svg><span className="arrow-output-hint" data-kind={arrowHint.kind} aria-label="오른쪽 방향키 다음 화면" aria-live="polite"><strong>{arrowHint.label}</strong></span></button></div><button type="button" className="transport-black" data-action={blackAction().toLowerCase()} aria-label={blackAction()} title="B / Ctrl+B · BLACK / RESTORE · Ctrl+Shift+B 긴급 BLACK" onClick={triggerBlack} disabled={!libraryReady||busy||(blackAction()==='RESTORE'&&disabled)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{blackAction()==='RESTORE'?<><path d="M3 11a9 9 0 1 1 2.6 7M3 11V5m0 6h6"/></>:<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/>}</svg><span>{blackAction()}</span></button></footer>
 {settingsAnchor&&!dialog&&<ScriptSettingsPopover key={settingsAnchor.getAttribute('aria-controls')} anchor={settingsAnchor} prefs={prefs} setPref={setPref} onClose={closeSettings} onOpenStyle={()=>{closeSettings();setDialog('operator-caption-style')}} menu={settingsAnchor.getAttribute('aria-controls')==='focus-search-popover'?{title:'검색',content:<><button type="button" aria-label="대본 검색" onClick={()=>{closeSettings();openScriptSearch()}}>대본 검색 <small aria-hidden="true">⌘/Ctrl F</small></button><button type="button" aria-label="넘버 검색" disabled={!libraryReady||busy||output.testing} onClick={()=>{closeSettings();openNumberSearch()}}>넘버 검색 <small aria-hidden="true">⌘/Ctrl Shift F</small></button></>}:settingsAnchor.getAttribute('aria-controls')==='focus-more-popover'?{title:'더보기',content:<><button type="button" className="caption-scale-button" disabled={!libraryReady||busy||(output.open&&!output.ready)} onClick={()=>{closeSettings();openStyle(null)}}>관객 자막 스타일 <b>{captionScale}%</b></button>{output.open&&!output.localOnly&&!output.testing&&<button type="button" className="output-test-button" disabled={!output.ready||busy} onClick={()=>{closeSettings();run(()=>api.testOutput(true))}}>화면 테스트</button>}<button type="button" aria-label="일반 모드" onClick={()=>{closeSettings();setFullConsole(true)}}>일반 모드</button></>}:null}/>} 
 {dialog&&<div className="overlay" role="dialog" aria-modal="true" aria-label={dialog==='program-image-style'?'이미지 송출 설정':dialog==='caption-style'&&styleExample==='opening'?'오프닝 로고 설정':dialog==='operator-caption-style'?'운영자 자막 스타일':dialog==='caption-style'?'자막 스타일 설정':dialog==='source-review'?'원본 연결 검수':dialog==='history'?'수정 이력':dialog==='number-titles'?'넘버 제목 편집':dialog==='add-cue'?'큐 추가':dialog==='delete-cue'?'큐 삭제 확인':dialog==='delete-version'?'대본 삭제 확인':dialog==='cue-editor'?'자막 편집':dialog==='quick-error-memo'?'오류 메모':dialog==='numbers'?'넘버 검색':dialog==='end-output'?'공연 종료 확인':undefined}><div className={['caption-style','operator-caption-style','program-image-style'].includes(dialog)?'modal contextual-style-modal':['history','number-titles','cue-editor','review','rehearsal','caption-widths','caption-style','operator-caption-style','long-review','numbers'].includes(dialog)?'modal review-modal':'modal'}><div className="panel-title modal-heading"><span className="modal-heading-title">{dialog==='source-review'?'원본 연결 검수':dialog==='history'?'수정 이력 · UNDO / REDO':dialog==='number-titles'?'넘버 제목 편집':dialog==='add-cue'?((insertionLabels[insertDraft?.category]??'카드')+' 추가'):dialog==='delete-cue'?'송출 큐 삭제':dialog==='delete-version'?'대본 버전 삭제':dialog==='cue-editor'?'큐 편집':dialog==='quick-error-memo'?'오류 메모':dialog==='numbers'?'넘버 검색 · 리허설':dialog==='operator-caption-style'?'운영자 자막 스타일':dialog==='program-image-style'?'이미지 송출 설정':dialog==='caption-style'?(styleExample==='opening'?'오프닝 로고 설정':'관객 자막 스타일 설정'):['long-review','caption-widths'].includes(dialog)?'자막 검수':dialog==='end-output'?'공연 종료 확인':dialog==='rehearsal'?'REHEARSAL NOTES':dialog==='caption-scale'?'관객 자막 크기':dialog==='output'?'공연 송출 설정':dialog==='review'?'SCRIPT REVISION REVIEW':'SCRIPT MANAGER'}</span><button type="button" className="dialog-close-button" aria-label="닫기" title="닫기 (ESC)" disabled={busy&&['caption-style','program-image-style','output'].includes(dialog)} onClick={e=>{e.currentTarget.blur();if(dialog==='quick-error-memo')closeQuickMemo();else if(['cue-editor','add-cue','caption-widths','long-review'].includes(dialog))requestEditorLeave();else setDialog(null)}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>{['caption-widths','long-review'].includes(dialog)&&<div className="review-mode-tabs" role="group" aria-label="자막 검수 유형"><button aria-pressed={dialog==='caption-widths'} onClick={()=>{if(dialog!=='caption-widths')requestEditorLeave(()=>openWidths(null))}}>동시 가창 검수</button><button aria-pressed={dialog==='long-review'} onClick={()=>{if(dialog!=='long-review')requestEditorLeave(()=>openStyle(null,true))}}>장문 가사 검수</button></div>}{dialog==='source-review'?<div className="source-review-list"><div className="source-review-heading"><p>원본과 송출 내용을 비교해 연결 범위를 확인하세요.</p><span role="status">미확인 {sourceGrouping.unresolvedIndices.length}개</span></div>{sourceGrouping.unresolvedIndices.length?sourceGrouping.unresolvedIndices.map(i=>{const frame=frames[i],block=deck.blocks.find(b=>b.id===frame.blockId),view=effectiveFrame(frame);return <article key={frame.id}><header className="source-review-card-heading"><b>CUE {num(i)}</b><span>{block?.actor}</span><button className="source-review-edit" aria-label="연결 확인 · 편집" title="연결 확인 · 편집" disabled={busy||output.open} onClick={()=>openCueEditor(i,false,true)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 5 5 5M4 20l4-1L20 7l-4-4L4 15z"/></svg>연결 확인</button></header><div className="source-review-pair"><section><small>원본 대본</small><div>{block?.text}</div></section><section><small>현재 송출</small><div>{view.columns.length?view.columns.map((col,j)=><div className="source-review-column" key={j}>{view.columns.length>1&&col.actor&&<small>{col.actor}</small>}<span>{col.lines.join('\n')}</span></div>):view.kind==='image'?'이미지': 'BLACK'}</div></section></div></article>}):<p role="status">미확인 큐가 없습니다.</p>}</div>:dialog==='history'?<ShowHistory deck={deck} busy={busy||output.open} error={error} onRestore={action=>changeShow({action})}/>:dialog==='number-titles'?<NumberTitles deck={deck} busy={busy||output.open} error={error} onSave={patch=>changeShow(patch)}/>:dialog==='add-cue'&&insertDraft?<PositionCueEditor guard={editGuard} draft={insertDraft} deck={deck} settings={settings} busy={busy||output.open} error={error} onSave={value=>saveInsertion(insertDraft,value)} onClose={()=>requestEditorLeave(()=>{setInsertDraft(null);setDialog(null)})}/>:dialog==='delete-cue'&&deleteCue?<DeleteSummary type="cue" title={'CUE '+num(deleteCue.index)} detail={frames.find(f=>f.id===deleteCue.id)?.trigger}><div className="review-actions confirmation-actions"><button className="editor-secondary-action" autoFocus onClick={()=>setDialog('cue-editor')}>취소</button><button className="danger" disabled={busy||output.open||frames.length<=1||deleteCue.active!==snap.active} onClick={()=>changeShow({action:'delete-cue',frameId:deleteCue.id,expectedEditCount:deleteCue.generation},true)}>큐 삭제</button></div>{error&&<p role="alert">{error}</p>}</DeleteSummary>:dialog==='delete-version'&&deleteTarget?<DeleteSummary type="version" title={deleteTarget.revision} detail={deleteTarget.title}><div className="review-actions confirmation-actions"><button className="editor-secondary-action" autoFocus disabled={busy} onClick={()=>{setDeleteTarget(null);setDialog('scripts')}}>취소</button><button className="danger" disabled={busy||output.open} onClick={confirmDelete}>버전 삭제</button></div>{error&&<div role="alert">{error}</div>}</DeleteSummary>:dialog==='cue-editor'&&editTarget&&editTarget.active===snap.active?<CueEditor confirmSource={editTarget.confirmSource} guard={editGuard} key={editTarget.frameId} deck={deck} frameId={editTarget.frameId} settings={settings} widths={widthsByCue} busy={busy||output.open} error={error} onSave={saveCueEdit} onDelete={()=>requestEditorLeave(()=>requestCueDelete(frames.findIndex(f=>f.id===editTarget.frameId)))} onClose={()=>requestEditorLeave()}/>:dialog==='quick-error-memo'&&quickNote?<QuickErrorMemo key={quickNote.events.at(-1).id} note={quickNote} onSave={rehearsal.appendMemo} onClose={closeQuickMemo} error={rehearsal.error}/>:dialog==='numbers'?<NumberSearch deck={deck} busy={busy} error={error} onLocate={locateNumber}/>:dialog==='program-image-style'&&imageStyleTarget?<ProgramImageDialog key={imageStyleTarget.id} target={imageStyleTarget} active={snap.active} outputOpen={output.open} ready={output.ready} busy={busy} error={error} preview={api?.previewImageLayout} save={saveProgramImage} onClose={()=>setDialog(null)}/>:dialog==='operator-caption-style'?<CaptionStyleDialog key="operator-caption-style" operatorOnly deck={deck} settings={{style:prefs.monitorStyle,overrides:{}}} widths={widthsByCue} initialIndex={null} sample={programView.columns.length?programView:preview} busy={false} outputOpen={false} currentIndex={state.index} onApply={saveOperatorStyle} onClose={()=>setDialog(null)}/>:['caption-style','long-review'].includes(dialog)?<CaptionStyleDialog guard={dialog==='long-review'?editGuard:null} key={dialog+':'+styleIndex+':'+styleExample} deck={deck} settings={settings} widths={widthsByCue} initialIndex={styleIndex} initialExample={styleExample} reviewMode={dialog==='long-review'} sample={output.open?(output.testing?output.testView??black:viewFor(deck,state)):(viewFor(deck,state).kind!=='black'?viewFor(deck,state):preview)} busy={busy||(dialog==='long-review'&&output.open&&!output.ready)} outputOpen={output.open} currentIndex={state.index} active={snap.active} livePreview={api?.previewCaptionStyle} liveReady={output.ready} error={error} onApply={saveStyle} onClose={()=>dialog==='long-review'?requestEditorLeave():setDialog(null)}/>:dialog==='caption-widths'?<CaptionWidthsDialog guard={editGuard} deck={deck} initialIndex={widthIndex} overrides={widthsByCue} scale={captionScale} font={captionFont} typography={settings.style} busy={busy} outputOpen={output.open} currentIndex={state.index} onApply={applyWidths} error={error}/>:dialog==='end-output'?<section className="end-output-confirmation"><div className="confirmation-symbol danger-symbol"><LibraryIcon name="monitorOff" size={22}/></div><h2>공연을 종료할까요?</h2><div className="delete-consequences"><div><LibraryIcon name="monitorOff"/><span>외부 송출 창이 열려 있다면 닫혀요.</span></div><div><LibraryIcon name="file"/><span>대본과 리허설 기록은 유지돼요.</span></div></div><div className="end-output-actions"><button autoFocus disabled={busy} aria-label="공연 계속 · ESC" onClick={()=>setDialog(null)}><span>공연 계속</span><kbd>ESC</kbd></button><button className="danger" disabled={busy||!output.open} aria-label="공연 종료 · Enter" onClick={endPerformance}><span>공연 종료</span><kbd>Enter</kbd></button></div>{error&&<div role="alert" className="import-error">{error}</div>}</section>:dialog==='rehearsal'?<RehearsalNotes r={rehearsal} deck={deck} active={snap.active} returnState={noteReviewReturn.current?.active===snap.active?noteReviewReturn.current:null} onEdit={(id,reviewState)=>{noteReviewReturn.current={...reviewState,active:snap.active};openCueEditor(frames.findIndex(f=>f.id===id),true)}} canEdit={!output.open&&!busy&&libraryReady} canStart={libraryReady&&!busy&&!output.testing} onClose={()=>setDialog(null)} onJump={(id,cueId)=>{setDialog(null);setQuery('');const frame=deck.frames.find(f=>f.id===cueId);requestAnimationFrame(()=>requestAnimationFrame(()=>browse(frame?readerBlockId(frame,deck):id)))}}/>:dialog==='caption-scale'?<CaptionScaleDialog current={captionScale} font={captionFont} ratios={viewFor(deck,state).kind!=='black'?programRatios:previewRatios} view={viewFor(deck,state).columns.length?viewFor(deck,state):preview.kind!=='black'?preview:frames.find(f=>f.kind==='solo')??black} busy={busy||(output.open&&!output.ready)} live={output.open} onApply={applyCaptionScale} onCancel={()=>setDialog(null)} error={error}/>:dialog==='review'&&review?<>{review.comparable?<RevisionReview key={review.baseId+':'+review.candidateId} review={review} busy={busy} onBack={()=>{setReview(null);setDialog('scripts')}} onApprove={()=>activateVersion(review.candidateId,{expectedActive:review.baseId,reviewed:true})}/>:<><p>서로 다른 작품이므로 가사와 큐를 비교하지 않습니다.</p><p>{review.beforeRevision} → {review.afterRevision}</p><button onClick={()=>{setReview(null);setDialog('scripts')}}>버전 목록</button><button className="primary" disabled={busy} onClick={()=>activateVersion(review.candidateId,{expectedActive:review.baseId,reviewed:false})}>다른 작품 활성화</button></>}{error&&<div role="status" className="import-error">{error}</div>}</>:dialog==='output'?<><p>{recoverOutput?'이전 큐 위치를 유지하고 검정 화면으로 재연결합니다. 운영자가 직접 다음 송출을 선택하세요.':'디스플레이가 하나면 운영자 PROGRAM에서 공연을 시작할 수 있습니다. 외부 디스플레이가 있으면 운영자 화면과 다른 화면을 선택하세요. 첫 송출은 오프닝 이미지로 시작합니다.'}</p><div className="display-grid" role="radiogroup" aria-label="송출 디스플레이">{screens.map((s,i)=><label className={'display-option display-tile'+(s.operator&&screens.length!==1?' unavailable':'')+(display===String(s.id)?' selected':'')} key={s.id}><input type="radio" name="display" aria-label={'디스플레이 '+(i+1)+' · '+s.label} disabled={busy||s.operator&&screens.length!==1} checked={display===String(s.id)} onChange={()=>setDisplay(String(s.id))}/><div className="display-drawing" aria-hidden="true"><span>{i+1}</span></div><div><b>{s.operator?'운영자 화면':s.label}</b><div className="muted text-xs">{s.width} × {s.height} · {s.operator?(screens.length===1?'단일 화면 송출':'선택 불가'):'외부 디스플레이'}</div><small title={'위치 ('+s.x+', '+s.y+')'}>{display===String(s.id)?'선택됨':''}</small></div></label>)}</div><div className="review-actions"><button disabled={busy||!screens.length||!api?.identifyDisplays} onClick={()=>run(()=>api.identifyDisplays(screens.map(s=>s.id)))}>화면 식별</button><button disabled={busy} onClick={refreshDisplays}>목록 새로고침</button></div>{error&&<p role="alert">{error}</p>}<button className="primary" disabled={busy||!screens.some(s=>String(s.id)===display&&(!s.operator||screens.length===1))} onClick={async()=>{const r=await run(async()=>{setPreflightBusy(true);setPreflight(null);try{const result=await checkShowResources(deck,settings.style,{checkOpening:loadOpeningImage,checkFont:ensureStyledFont,checkImage:loadCueImage,checkLocalAsset:path=>api.readImageAsset(path)});setPreflight(result);if(!result.ok)return null;return await api.start(Number(display),recoverOutput)}finally{setPreflightBusy(false)}});if(r){setHoldCursor(null);setQuery('');setBrowseScene(null);setDialog(null);queueJump(r.state.opening?'opening-card':readerBlockId(r.deck.frames[r.state.index],r.deck))}}}>{preflightBusy?'공연 준비 점검 중…':recoverOutput?'BLACK으로 재연결':'공연 시작 · 오프닝'}</button>{preflight&&!preflight.ok&&<div className="preflight-failure" role="alert"><b>공연 준비 점검 실패</b>{preflight.failures.map((issue,i)=><p key={i}>{issue.label} · {issue.message}</p>)}<small>누락 파일 또는 폰트를 확인한 뒤 다시 시작하세요.</small></div>}</>:<><p>{api?'실제 대본은 Electron 로컬 저장소에만 보관됩니다.':'브라우저 연습 모드입니다. 파일은 이 브라우저의 IndexedDB에만 저장되며 외부 송출은 Electron 앱에서 실행하세요.'} 불러온 후 원하는 버전을 활성화하세요.</p><LibraryVersions versions={snap.versions} active={snap.active} locked={!libraryReady} busy={busy} canDelete={!output.open} onInspect={inspectVersion} onDelete={requestDelete}/><input ref={fileInput} type="file" accept=".json,application/json" aria-label="공연 데이터 파일" hidden onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)run(()=>importBrowserDeck(file,latest.current))}}/><section className="library-actions-group"><h3>대본</h3><div><LibraryAction icon="upload" primary disabled={!libraryReady||busy} onClick={()=>api?run(()=>api.importDeck()):fileInput.current?.click()}>공연 데이터 JSON 불러오기</LibraryAction><LibraryAction icon="download" disabled={!libraryReady||busy||output.open} onClick={exportCurrent}>현재 공연 JSON 내보내기</LibraryAction></div></section><section className="library-actions-group"><h3>편집</h3><div><LibraryAction icon="history" disabled={busy||output.open} onClick={()=>{setError('');setDialog('history')}}>수정 이력 · Undo / Redo</LibraryAction><LibraryAction icon="music" disabled={busy||output.open} onClick={()=>{setError('');setDialog('number-titles')}}>넘버 제목 편집</LibraryAction></div></section>{api?.exportBackup&&<section className="library-actions-group show-backup-actions"><h3>데이터 보존</h3><small>대본·설정·이미지·이력·오류 기록을 함께 저장합니다. 복원한 대본은 자동 활성화하지 않습니다.</small><div><LibraryAction icon="archive" disabled={!libraryReady||busy||output.open||!rehearsal.enabled} onClick={exportBackup}>공연 백업 내보내기</LibraryAction><LibraryAction icon="restore" disabled={!libraryReady||busy||output.open||!rehearsal.enabled} onClick={restoreBackup}>공연 백업 복원</LibraryAction></div></section>}{exportStatus&&<div role="status">{exportStatus}</div>}{error&&<div role="status" className="import-error">{error}</div>}</>}</div></div>}
 {confirmLeave&&<div className="overlay leave-overlay" role="alertdialog" aria-modal="true" aria-label="저장하지 않은 변경사항"><div className="modal unsaved-confirmation"><div className="confirmation-symbol"><LibraryIcon name="file" size={22}/></div><h2>수정한 내용을 저장할까요?</h2><p>저장하지 않은 변경사항이 있어요.</p><div className="unsaved-confirmation-actions"><button className="primary" disabled={busy||editGuard.current?.blocked} aria-label="변경사항 저장" onClick={async()=>{const entry=editGuard.current,action=leaveAction.current;cancelLeave();const saved=await entry?.save();if(entry?.continueAfterSave&&saved)action?.()}}>저장</button><button autoFocus onClick={cancelLeave}>계속 편집</button><button className="unsaved-discard" onClick={finishLeave}>변경 버리기</button></div></div></div>}
 </main>
}
createRoot(document.getElementById('root')).render(new URLSearchParams(location.search).get('mode')==='audience'?<Audience/>:<Operator/>);
