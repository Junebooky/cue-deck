import React,{useEffect,useLayoutEffect,useMemo,useState} from 'react';
import {presentCaption} from './caption-presentation.mjs';
import OperatorCaption from './OperatorCaption.jsx';
import RatioSummary from './RatioSummary.jsx';
import ReviewFilterBar from './ReviewFilterBar.jsx';
import EmptyState from './EmptyState.jsx';
import {useReviewListReturn,ReviewDraftStatus,ReviewOutsideFilter} from './ReviewSelectionNotice.jsx';
import {cueWidths,equalWidths,moveBoundary,limits} from './caption-widths.mjs';
import {measureLayout} from './caption-measure.js';
import {ensureStyledFont} from './local-fonts.js';
const num=i=>String(i+1).padStart(3,'0');
export default function CaptionWidthsDialog({guard,deck,initialIndex,overrides,scale,font,typography,busy,outputOpen,currentIndex,onApply,error}){
 const all=useMemo(()=>deck.frames.map((f,i)=>({f,i})).filter(({f})=>f.kind==='overlap'),[deck]);
 const [index,setIndex]=useState(initialIndex??all[0]?.i??null),[filter,setFilter]=useState('all'),[draft,setDraft]=useState(null),[loaded,setLoaded]=useState(false),[fontError,setFontError]=useState('');
 const frame=deck.frames[index],manual=cueWidths(overrides,frame);
 const [draftSet,setDraftSet]=useState(false);
 const singleActive=frame?.kind==='overlap'&&presentCaption(frame).kind==='solo';
 const selected=draftSet?draft:manual;
 useEffect(()=>{let alive=true;setLoaded(false);setFontError('');ensureStyledFont(font,typography?.weight??600,...(outputOpen?[frame].filter(Boolean):all.map(x=>x.f))).then(()=>{if(alive)setLoaded(true)}).catch(e=>{if(alive)setFontError(e.message)});return()=>{alive=false}},[all,font,outputOpen,index,typography?.weight]);
 const reports=useMemo(()=>all.map(({f,i})=>({f,i,...measureLayout(f,font,scale,cueWidths(overrides,f),typography)})),[all,font,scale,overrides,loaded,JSON.stringify(typography)]);
 const matches=(r,f)=>f==='all'||(f==='risk'?r.risk:f==='shrink'?r.shrink:!!cueWidths(overrides,r.f));
 const rows=reports.filter(r=>matches(r,filter));
 const {listRef,showAll}=useReviewListReturn(index,filter,loaded,rows,setFilter);
 const outsideFilter=!outputOpen&&frame?.kind==='overlap'&&filter!=='all'&&loaded&&!fontError&&!rows.some(r=>r.i===index);
 const filters=[{id:'all',title:'전체',count:all.length},{id:'risk',title:'줄바꿈 예상',count:loaded?reports.filter(r=>matches(r,'risk')).length:'—',disabled:!loaded},{id:'shrink',title:'크기 축소 예상',count:loaded?reports.filter(r=>matches(r,'shrink')).length:'—',disabled:!loaded},{id:'manual',title:'수동 설정',count:all.filter(r=>matches(r,'manual')).length}];
 const auto=frame?measureLayout(frame,font,scale,null,typography).ratios:[];
 const ratios=singleActive?auto:selected??auto;
 const blocked=busy||!loaded||!frame||singleActive||frame.kind!=='overlap'||(outputOpen&&index===currentIndex);
 const choose=i=>{setIndex(i);setDraft(null);setDraftSet(false)};
 const change=value=>{setDraft(value);setDraftSet(true)};
 const dirty=JSON.stringify(selected)!==JSON.stringify(manual);
 const save=async()=>{if(blocked||!dirty)return;const result=await onApply(index,selected);if(result){setDraftSet(false);setDraft(null)}return result};
 useLayoutEffect(()=>{if(!guard)return;const entry={dirty,blocked:busy,save,continueAfterSave:true};guard.current=entry;return()=>{if(guard.current===entry)guard.current=null}});
 return <div className={'caption-widths-dialog'+(!outputOpen?' split-review-dialog':'')}>
 <p>동시 가창을 검수합니다. 한 명만 가사가 있는 큐는 일반 자막 너비를 자동 적용합니다. 수동 조절은 현재 큐에만 저장되며 실제 송출은 GO 시 반영됩니다.</p>
 {fontError&&<p role="alert">{fontError}</p>}{error&&<p role="alert">{error}</p>}
 {!outputOpen&&<ReviewFilterBar label="동시 가창 검수 필터" items={filters} value={filter} onChange={setFilter}/>}
 <div className="review-workspace">{!outputOpen&&<div className="review-list-pane"><div className="review-pane-heading"><b>검수 목록</b><small>{rows.length}개</small></div><div className="width-review-list compact-review-list" ref={listRef}>{rows.map(r=><button key={r.i} data-review-index={r.i} disabled={busy||dirty} aria-pressed={r.i===index} onClick={()=>choose(r.i)}><span className="review-cue-number">{num(r.i)}</span><span className="review-cue-name">{r.f.columns.map(c=>c.actor).join(' / ')}</span><span className="review-cue-metric">{loaded?r.ratios.join(':'):'—'}</span>{loaded&&r.risk&&<span className="review-cue-risk" title="검수 필요" aria-label="검수 필요"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></svg></span>}</button>)}{!rows.length&&<EmptyState kind={fontError||error?'error':!all.length?'empty':!loaded?'loading':'empty'} title={fontError||error?'검수 결과를 확인할 수 없어요':!all.length?'동시 가창 큐가 없어요':!loaded?'폰트 측정 중':'해당 검수 항목이 없어요'} description={fontError||error?'오류 내용을 확인해 주세요.':!all.length?'현재 대본에 이 유형의 큐가 없습니다.':!loaded?'로컬 폰트의 글자 폭을 확인하고 있어요.':(filters.find(f=>f.id===filter)?.title??'선택한 조건')+'에 해당하는 큐가 없습니다.'} actionLabel={filter!=='all'&&all.length>0&&loaded&&!fontError&&!error?'전체 큐 보기':undefined} disabled={busy} onAction={()=>setFilter('all')}/>}</div><small>예상 목록은 16:9 기준 실제 폰트 폭을 측정합니다. 선택한 큐의 미리보기와 실물 화면에서 최종 확인하세요.</small></div>}
 <div className="review-edit-pane">{frame?.kind==='overlap'&&<><div className="width-editor-title"><b>CUE {num(index)}</b><ReviewDraftStatus dirty={dirty}/><span>{singleActive?'일반 자막 자동 적용':selected?'MANUAL':'AUTO'}</span>{!singleActive&&<button className="width-auto-action" aria-pressed={!selected} disabled={blocked} onClick={()=>change(null)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.6 7M3 11V5m0 6h6"/></svg>AUTO 복원</button>}</div><ReviewOutsideFilter visible={outsideFilter} onShowAll={showAll} busy={busy}/><div className="width-preview"><OperatorCaption view={frame} variant="preview" scale={scale} font={font} typography={typography} exact ratios={selected} onRatios={blocked?null:change}/></div>
 {singleActive?<p className="caption-fit-note">가사 있는 배우만 전체 너비로 표시합니다. 원본 동시 가창 정보와 저장된 열 설정은 유지됩니다.</p>:<><RatioSummary ratios={ratios} actors={frame.columns.map(c=>c.actor)}/>
 {ratios.slice(0,-1).map((_,i)=>{const [min,max]=limits(ratios.length),before=ratios.slice(0,i).reduce((a,b)=>a+b,0),total=ratios[i]+ratios[i+1];return <label key={i} className="width-boundary-control"><span>{ratios.length===2?'좌우 너비':'경계 '+(i+1)}</span><input type="range" aria-label={'열 경계 '+(i+1)} min={before+Math.max(min,total-max)} max={before+Math.min(max,total-min)} step={1} value={before+ratios[i]} disabled={blocked} onChange={e=>change(moveBoundary(ratios,i,Number(e.target.value)))}/></label>})}
 <div className="width-presets">{(ratios.length===2?[30,40,50,60,70].map(x=>[x,100-x]):[equalWidths(3)]).map(v=><button key={v.join(':')} disabled={blocked} aria-pressed={!!selected&&v.join(':')===ratios.join(':')} onClick={()=>change(v)}>{v.join(':')}</button>)}</div>
 <div className="review-actions"><button className="editor-secondary-action" disabled={busy||!dirty} onClick={()=>{setDraft(null);setDraftSet(false)}}>변경 취소</button><button className="primary" disabled={blocked||!dirty} onClick={save}>큐 너비 저장</button></div></>}</>}
 {(!frame||frame.kind!=='overlap')&&all.length>0&&!outputOpen&&<p className="muted">검수 목록에서 큐를 선택해 주세요.</p>}</div></div>
 {outputOpen&&!all.length&&<p>동시 가창 큐가 없습니다.</p>}
 </div>
}
