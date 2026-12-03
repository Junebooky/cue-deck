import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import OperatorCaption from './OperatorCaption.jsx';
import ReviewFilterBar from './ReviewFilterBar.jsx';
import EmptyState from './EmptyState.jsx';
import {useReviewListReturn,ReviewDraftStatus,ReviewOutsideFilter} from './ReviewSelectionNotice.jsx';
import {CAPTION_FONTS} from './caption-fonts.mjs';
import {PRESETS,effectiveStyle,MIN_Y_OFFSET,MAX_Y_OFFSET,DEFAULT_OPENING_Y_OFFSET,MIN_RELATIVE_SCALE} from './caption-style.mjs';
import {MIN_SCALE,MAX_SCALE,SCALE_STEP} from './caption-scale.mjs';
import {estimateSolo} from './caption-measure.js';
import {ensureStyledFont} from './local-fonts.js';
import {openingValues} from './contextual-style.mjs';
import {cueWidths} from './caption-widths.mjs';
const num=i=>String(i+1).padStart(3,'0');
const baseOverride=s=>({relative:100,lineHeight:s.lineHeight,tracking:s.tracking,policy:s.policy});
export default function CaptionStyleDialog({guard,operatorOnly=false,deck,settings,widths,initialIndex,initialExample='current',reviewMode,sample,busy,outputOpen,currentIndex,active,livePreview,liveReady,error,onApply,onClose}){
 const openingOnly=!operatorOnly&&!reviewMode&&initialExample==='opening';
 const splitLayout=!reviewMode&&!openingOnly;
 const splitReview=reviewMode&&!outputOpen;
 const solos=useMemo(()=>deck.frames.map((f,i)=>({f,i})).filter(x=>x.f.kind==='solo'),[deck]);
 const [index,setIndex]=useState(initialIndex??solos[0]?.i??null),[filter,setFilter]=useState('all'),[example,setExample]=useState(initialExample),[draft,setDraft]=useState(()=>reviewMode?(settings.overrides[deck.frames[initialIndex??solos[0]?.i]?.id]??baseOverride(settings.style)):settings.style),[reset,setReset]=useState(false),[loaded,setLoaded]=useState(false),[fontError,setFontError]=useState('');
 const [compare,setCompare]=useState(false);
 const [live]=useState(()=>!!(outputOpen&&!reviewMode&&livePreview)),[token]=useState(()=>crypto.randomUUID()),[liveError,setLiveError]=useState(''),[livePending,setLivePending]=useState(false);
 const sent=useRef(false),timer=useRef(null),latestDraft=useRef(draft);latestDraft.current=draft;
 const frame=deck.frames[index],original=reviewMode?(settings.overrides[frame?.id]??null):settings.style;
 const selected=reviewMode?(reset?null:draft):draft;
 const style=reviewMode?{...settings.style,relative:100,...(selected??baseOverride(settings.style))}:{openingYOffset:DEFAULT_OPENING_Y_OFFSET,...draft,relative:100};
 const textSample=sample?.columns?.length?sample:solos[0]?.f;
 const view=openingOnly?{kind:'opening',columns:[]}:live?(textSample??{kind:'black',columns:[]}):reviewMode?frame:(example==='duet'?deck.frames.find(f=>f.kind==='overlap'):example==='long'?solos.reduce((best,x)=>!best||x.f.columns[0].lines.join('').length>best.columns[0].lines.join('').length?x.f:best,null):example==='solo'?solos.find(x=>x.f.columns[0].lines.join('\n').includes('\n'))?.f:textSample)??solos[0]?.f??{kind:'black',columns:[]};
 const dirty=reviewMode?(reset?original!==null:JSON.stringify(draft)!==JSON.stringify(original??baseOverride(settings.style))):JSON.stringify(draft)!==JSON.stringify(original);
 const comparisonAvailable=!operatorOnly&&!reviewMode&&!openingOnly;
 const comparing=comparisonAvailable&&dirty&&compare;
 const previewStyle=live&&view.kind==='solo'?effectiveStyle({...settings,style:draft},deck.frames[currentIndex]):style;
 const savedStyle=live&&view.kind==='solo'?effectiveStyle(settings,deck.frames[currentIndex]):{...settings.style,relative:100};
 const previewRatios=cueWidths(widths,live?deck.frames[currentIndex]:view);
 const blocked=busy||!loaded||!!fontError||!!liveError||(live&&!outputOpen)||(reviewMode&&(!frame||outputOpen&&index===currentIndex));
 const fontViewKey=JSON.stringify(reviewMode&&!outputOpen?solos.map(x=>x.f):view);
 useEffect(()=>{let alive=true;setLoaded(false);setFontError('');ensureStyledFont(style.font,style.weight,...(reviewMode&&!outputOpen?solos.map(x=>x.f):[view].filter(Boolean))).then(()=>{if(alive)setLoaded(true)}).catch(e=>{if(alive)setFontError(e.message)});return()=>{alive=false}},[style.font,style.weight,reviewMode,outputOpen,fontViewKey]);
 // Send the latest draft at most once every 40ms. No writes during dragging.
 useEffect(()=>{if(!live)return;return()=>{clearTimeout(timer.current);timer.current=null;livePreview(active,token,null).catch(()=>{})}},[live,active,token,livePreview]);
 useEffect(()=>{
  if(!live||!outputOpen||busy||(!dirty&&!sent.current)||timer.current!==null)return;
  setLivePending(true);setLiveError('');
  timer.current=setTimeout(()=>{timer.current=null;sent.current=true;livePreview(active,token,latestDraft.current).then(ok=>{setLivePending(false);if(ok===false)setLiveError('라이브 편집 세션이 종료되었습니다.')}).catch(e=>{setLivePending(false);setLiveError(e.message)})},40);
 },[live,outputOpen,active,token,draft,dirty,busy,livePreview]);
 const reports=useMemo(()=>reviewMode&&loaded&&!outputOpen?solos.map(({f,i})=>({f,i,...estimateSolo(f,effectiveStyle(settings,f))})):[],[reviewMode,loaded,outputOpen,solos,settings]);
 const matches=(r,f)=>f==='all'||(f==='long'?r.lines>=3:f==='shrink'?r.shrink:f==='risk'?r.risk:Object.hasOwn(settings.overrides,r.f.id));
 const rows=reports.filter(r=>matches(r,filter));
 const {listRef,showAll}=useReviewListReturn(index,filter,loaded,rows,setFilter);
 const outsideFilter=splitReview&&frame?.kind==='solo'&&filter!=='all'&&loaded&&!fontError&&!rows.some(r=>r.i===index);
 const filters=[{id:'all',title:'전체',count:solos.length},...[['long','3줄 이상 예상'],['shrink','자동 축소 예상'],['risk','가독성 확인 필요']].map(([id,title])=>({id,title,count:loaded?reports.filter(r=>matches(r,id)).length:'—',disabled:!loaded})),{id:'manual',title:'수동 보정',count:solos.filter(r=>matches(r,'manual')).length,disabled:!loaded}];
 const change=(k,v)=>{setReset(false);setDraft(old=>({...old,[k]:v}))};
 
 const choose=i=>{setIndex(i);setReset(false);setDraft(settings.overrides[deck.frames[i].id]??baseOverride(settings.style))};
 const range=(label,k,min,max,step,format,onUpdate=change)=><label className="style-range"><span>{label}</span><input aria-label={label} aria-valuetext={format(style[k])} type="range" min={min} max={max} step={step} value={style[k]} disabled={busy} onChange={e=>onUpdate(k,Number(e.target.value))}/><b>{format(style[k])}</b></label>;
 const apply=async()=>{if(blocked||!dirty)return;clearTimeout(timer.current);timer.current=null;const result=await onApply(reviewMode?index:null,selected,live?token:null);if(result){if(reviewMode){setReset(false);setDraft(result.captionSettings.overrides[frame.id]??baseOverride(result.captionSettings.style))}else onClose()}return result};
 useLayoutEffect(()=>{if(!guard)return;const entry={dirty,blocked:busy,save:apply,continueAfterSave:true};guard.current=entry;return()=>{if(guard.current===entry)guard.current=null}});
 return <div className={'caption-style-dialog'+(openingOnly?' opening-style-dialog':'')+(splitLayout?' split-style-dialog':'')+(splitReview?' split-review-dialog':'')}>
 {live?<div className="live-style-banner"><b>● LIVE · 실제 관객 화면 조절</b><span role="status">{!outputOpen?'송출 연결 종료':liveError?'송출 반영 실패':livePending||!liveReady?'송출 반영 중':'송출 화면 연동'}</span><small>현재 PROGRAM의 내용과 순서는 유지됩니다. {openingOnly?'이미지 배치를':'공연 전체 자막 스타일을'} 실시간 조절하고 저장하세요. 취소하거나 닫으면 이전 스타일로 복원됩니다.</small>{!outputOpen&&<small role="alert">관객 화면 연결이 종료되었습니다. 이 창을 닫고 공연을 다시 시작하세요.</small>}{sample?.kind==='black'&&<small>현재 BLACK 송출 중입니다. 자막이 보이는 큐에서 크기와 위치를 확인하세요.</small>}</div>:<p>{openingOnly?'오프닝 이미지 설정입니다. 자막 크기 및 위치는 변경하지 않습니다.':reviewMode?'기존 가사와 줄바꿈은 보존합니다. 큐별 보정은 다음 송출부터 반영됩니다.':operatorOnly?'운영자 PROGRAM / PREVIEW 전용 설정입니다. 관객 화면과 공연 JSON에는 영향을 주지 않습니다.':'관객 송출 전용 설정입니다. 공연 전 저장하면 다음 공연에 적용됩니다. 운영자 가독성 모드에는 영향을 주지 않습니다.'}</p>}
 {splitReview&&<ReviewFilterBar label="장문 가사 검수 필터" items={filters} value={filter} onChange={setFilter}/>}
 <div className="review-workspace">{splitReview&&<div className="review-list-pane"><div className="review-pane-heading"><b>검수 목록</b><small>{rows.length}개</small></div><div className="width-review-list compact-review-list" ref={listRef}>{rows.map(r=><button key={r.i} data-review-index={r.i} disabled={busy||dirty} aria-pressed={index===r.i} onClick={()=>choose(r.i)}><span className="review-cue-number">{num(r.i)}</span><span className="review-cue-name">{r.f.trigger}</span><span className="review-cue-metric">{r.lines}줄</span>{r.risk&&<span className="review-cue-risk" title="가독성 확인 필요" aria-label="가독성 확인 필요"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></svg></span>}</button>)}{!rows.length&&<EmptyState kind={fontError||error?'error':!solos.length?'empty':!loaded?'loading':'empty'} title={fontError||error?'검수 결과를 확인할 수 없어요':!solos.length?'일반 가사 큐가 없어요':!loaded?'폰트 측정 중':'해당 검수 항목이 없어요'} description={fontError||error?'오류 내용을 확인해 주세요.':!solos.length?'현재 대본에 이 유형의 큐가 없습니다.':!loaded?'로컬 폰트의 글자 폭을 확인하고 있어요.':(filters.find(f=>f.id===filter)?.title??'선택한 조건')+'에 해당하는 큐가 없습니다.'} actionLabel={filter!=='all'&&solos.length>0&&loaded&&!fontError&&!error?'전체 큐 보기':undefined} disabled={busy} onAction={()=>setFilter('all')}/>}</div><small>목록은 로컬 글자 폭으로 계산한 예상값입니다. 실제 줄 수는 16:9 미리보기에서 확인하세요.</small></div>}
 <div className="review-edit-pane"><div className="style-workspace"><div className="style-preview-pane">
 {reviewMode&&frame&&<><div className="width-editor-title"><b>CUE {num(index)}</b><ReviewDraftStatus dirty={dirty}/><span>{selected&&dirty?'보정 미리보기':original?'수동 보정':'전역값'}</span></div><ReviewOutsideFilter visible={outsideFilter} onShowAll={showAll} busy={busy}/></>}
 {splitLayout&&<div className="style-preview-heading">송출 미리보기 <small>16:9</small></div>}
 {!reviewMode&&!openingOnly&&<><div className="style-presets">{Object.entries(PRESETS).map(([k,p],i)=><button key={k} disabled={busy} onClick={()=>setDraft(old=>({...p,...openingValues(old)}))}>{['기본형','가독성','클래식'][i]}</button>)}</div>{!live&&<label>예시 <select aria-label="자막 예시" value={example} onChange={e=>setExample(e.target.value)}><option value="current">현재 큐</option><option value="solo">두 줄 가사</option><option value="duet">동시 가창</option><option value="long">장문 가사</option></select></label>}</>}
 {comparisonAvailable&&dirty&&<div className="caption-compare-tools"><button type="button" aria-pressed={comparing} onClick={()=>setCompare(v=>!v)}>변경 전후 비교</button><button type="button" disabled={busy} onClick={()=>{setDraft({...settings.style});setCompare(false)}}>기존 설정으로 복원</button></div>}
 {view&&<div className={'caption-compare-grid'+(comparing?' is-comparing':'')} data-mode={comparing?'compare':'single'}>{comparing&&<div className="caption-compare-frame" data-compare="saved"><b>기존 설정</b><div className="width-preview"><OperatorCaption view={view} variant="preview" scale={savedStyle.scale} font={savedStyle.font} typography={savedStyle} exact ratios={previewRatios}/></div><small>{savedStyle.scale}% · 위치 {savedStyle.yOffset}% · 줄 간격 {savedStyle.lineHeight.toFixed(2)}</small></div>}<div className="caption-compare-frame" data-compare="draft">{comparing&&<b>변경된 설정</b>}<div className="width-preview"><OperatorCaption view={view} variant="preview" scale={style.scale} font={style.font} typography={previewStyle} exact ratios={previewRatios}/></div>{comparing&&<small>{previewStyle.scale}% · 위치 {previewStyle.yOffset}% · 줄 간격 {previewStyle.lineHeight.toFixed(2)}</small>}</div></div>}
 </div><div className="style-control-pane">
 {openingOnly?<>{range('수직 위치','openingYOffset',MIN_Y_OFFSET,MAX_Y_OFFSET,1,v=>(v>0?'+':'')+v+'%')}<div className="style-presets">{[DEFAULT_OPENING_Y_OFFSET,0,30].map(y=><button key={y} disabled={busy} aria-pressed={style.openingYOffset===y} onClick={()=>change('openingYOffset',y)}>{y===DEFAULT_OPENING_Y_OFFSET?'최상단':y===0?'중앙':'+30%'}</button>)}</div>{range('이미지 크기','openingScale',30,185,1,v=>(v??100)+'%')}{range('가로 비율','openingWidth',70,150,1,v=>(v??100)+'%')}<button type="button" disabled={busy} onClick={()=>setDraft(old=>({...old,openingYOffset:DEFAULT_OPENING_Y_OFFSET,openingScale:100,openingWidth:100}))}>기본값 복원</button></>:<> {reviewMode?<>{!frame&&<b>CUE —</b>}{range('큐별 글자 크기','relative',MIN_RELATIVE_SCALE,100,1,v=>v+'%')}<button disabled={busy} onClick={()=>{setDraft(baseOverride(settings.style));setReset(true)}}>전역값 복원</button></>:<>
 <label>폰트 <select aria-label={operatorOnly?"운영자 자막 폰트":"관객 자막 폰트"} value={style.font} onChange={e=>change('font',e.target.value)}>{CAPTION_FONTS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
 {range(operatorOnly?'운영자 자막 크기':'관객 자막 크기','scale',MIN_SCALE,MAX_SCALE,SCALE_STEP,v=>v+'%')}<div className="style-presets">{[500,600,700].map((w,i)=><button key={w} aria-pressed={style.weight===w} disabled={busy} onClick={()=>change('weight',w)}>{['Medium','SemiBold','Bold'][i]} · {w}</button>)}</div>{range('수직 위치','yOffset',MIN_Y_OFFSET,MAX_Y_OFFSET,1,v=>(v>0?'+':'')+v+'%')}<div className="style-presets">{[-40,-30,-15,0].map(y=><button key={y} disabled={busy} aria-pressed={style.yOffset===y} onClick={()=>change('yOffset',y)}>{y===0?'중앙':y+'%'}</button>)}</div><small className="muted">음수는 위로 · 양수는 아래로 · 자막 크기 유지, 화면 가장자리에서만 위치 자동 보정</small></>}
 {splitLayout?<details className="style-advanced"><summary>세부 설정 <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></summary><div className="style-advanced-fields">{range('줄 간격','lineHeight',1.2,1.9,.05,v=>v.toFixed(2))}{range('자간','tracking',-.025,.075,.005,v=>v.toFixed(3)+'em')}
 <label>장문 정책 <select aria-label="장문 정책" value={style.policy} onChange={e=>change('policy',e.target.value)}><option value="prefer-two">2줄 우선</option><option value="readable">가독성 우선</option></select></label></div></details>:<>{range('줄 간격','lineHeight',1.2,1.9,.05,v=>v.toFixed(2))}{range('자간','tracking',-.025,.075,.005,v=>v.toFixed(3)+'em')}
 <label>장문 정책 <select aria-label="장문 정책" value={style.policy} onChange={e=>change('policy',e.target.value)}><option value="prefer-two">2줄 우선</option><option value="readable">가독성 우선</option></select></label></>}
</>}
 </div></div>
 </div></div>
 {liveError&&<p role="alert">{liveError}</p>}{fontError&&<p role="alert">{fontError}</p>}{error&&<p role="alert">{error}</p>}
 <div className="review-actions"><button className="editor-secondary-action" disabled={busy} onClick={onClose}>취소</button><button className="primary" disabled={blocked||!dirty} onClick={apply}>{reviewMode?'큐 스타일 저장':live?'라이브 스타일 저장':operatorOnly?'운영자 설정 저장':'스타일 적용'}</button></div>
 </div>
}
