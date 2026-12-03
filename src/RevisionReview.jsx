import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import EmptyState from './EmptyState.jsx';
import {cueTextDiff} from './cue-text-diff.mjs';
import {Segments} from './CueTextDiff.jsx';
const labels={scene:'장면',block:'원본 대본',cue:'송출 큐'};
const statusLabels={added:'추가',removed:'삭제',changed:'수정',moved:'순서 변경'};
const kinds={lyric:'가사',dialogue:'드라마',nar:'NAR',direction:'무대 지시',place:'시간·장소',heading:'제목',solo:'CUE',overlap:'DUET',black:'BLACK',scene:'장면'};
const fieldLabels={sceneId:'장면',act:'막',label:'장면명',number:'넘버',numbers:'넘버 목록',kind:'유형',actor:'화자',text:'텍스트',sourceCells:'표 셀',runs:'글자 서식',cellRuns:'표 서식',blockId:'원본 연결',sourceBlockIds:'연결 카드 목록',trigger:'GO 신호',columns:'관객 자막 / 열',anchorContent:'원본 앵커 내용'};
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const formatPos=(category,d)=>d?(category==='cue'?'CUE ':'#')+String(d.position).padStart(category==='cue'?3:1,'0'):'—';
const detailFields=[
 {key:'trigger',label:'송출 기준',fields:['trigger']},
 {key:'anchor',label:'원본 대본',fields:['anchorContent','blockId','sourceBlockIds']},
 {key:'blockId',label:'원본 연결 ID',fields:['blockId']},
 {key:'sourceBlockIds',label:'연결 카드 목록',fields:['sourceBlockIds']},
 {key:'sceneId',label:'장면 연결',fields:['sceneId']},
 {key:'number',label:'넘버',fields:['number','numbers']},
 {key:'runs',label:'글자 서식',fields:['runs']},
 {key:'cellRuns',label:'표 서식',fields:['cellRuns']}
];
function DetailValue({field,value}){
 if(value==null)return <span className="muted">—</span>;
 if(field==='anchor')return <div className="review-anchor"><small>{value.actor} · {kinds[value.kind]||value.kind}</small><span>{value.text}</span>{value.sceneId&&<small>장면: {value.sceneId}</small>}{value.cells&&<div className="review-cells" style={{gridTemplateColumns:'repeat('+value.cells.length+', minmax(0,1fr))'}}>{value.cells.map((cell,i)=><span key={i}>{cell||'빈 칸'}</span>)}</div>}</div>;
 return typeof value==='string'?value:Array.isArray(value)&&value.every(x=>typeof x==='string')?value.join(' / '):<code className="review-detail-json">{JSON.stringify(value)}</code>;
}
function DiffValue({value,other,before}){
 const text=String(value??'');
 if(!text)return <span className="muted">빈 칸</span>;
 if(other==null||same(value,other))return text;
 const diff=before?cueTextDiff(text,other):cueTextDiff(other,text);
 return <Segments parts={before?diff.before:diff.after}/>;
}
function Side({data,other,title,before,sharedActor,category,changedDetails}){
 return <div className="review-side"><div className="review-side-label">{title}{data?' · '+formatPos(category,data):''}</div>{!data?<p>해당 없음</p>:<><div className="review-meta">{kinds[data.kind]||data.kind}{!sharedActor&&data.actor&&' · '+data.actor}</div>{data.cells?<div className="review-cells" style={{gridTemplateColumns:'repeat('+data.cells.length+', minmax(0,1fr))'}}>{data.cells.map((cell,i)=><span key={i}><DiffValue value={cell} other={other?.cells?.[i]} before={before}/></span>)}</div>:data.columns?.length?<div className="review-cells" style={{gridTemplateColumns:'repeat('+data.columns.length+', minmax(0,1fr))'}}>{data.columns.map((col,i)=><div key={i}><small>{col.actor}</small><div className="review-lyric-lines"><DiffValue value={col.lines.join('\n')} other={other?.columns?.[i]?.actor===col.actor?other.columns[i].lines.join('\n'):null} before={before}/></div></div>)}</div>:<div className="review-text">{data.text?<DiffValue value={data.text} other={other?.text} before={before}/>:'검정 화면'}</div>}{changedDetails.map(f=><div className="review-detail review-changed-detail" key={f.key}><b>{f.label}</b><div><DetailValue field={f.key} value={data[f.key]}/></div></div>)}</>}</div>
}
function ReviewCard({item:x}){
 const paired=!!(x.before&&x.after),sharedActor=paired&&same(x.before.actor,x.after.actor)?x.before.actor:null;
 const relevant=detailFields.filter(f=>x.before?.[f.key]!=null||x.after?.[f.key]!=null||x.fields.some(k=>f.fields.includes(k)));
 const changedDetails=relevant.filter(f=>!paired||!same(x.before?.[f.key],x.after?.[f.key])||x.fields.some(k=>f.fields.includes(k)));
 const sharedDetails=relevant.filter(f=>!changedDetails.includes(f));
 const before=formatPos(x.category,x.before),after=formatPos(x.category,x.after);
 return <article className="review-item compact-revision-card"><div className="review-item-header"><span className={'delta-'+x.status}>{statusLabels[x.status]}</span><b>{labels[x.category]} · {paired&&before!==after?before+' → '+after:x.after?after:before}</b>{sharedActor&&<span>{sharedActor}</span>}<span className="muted">{x.fields.map(k=>fieldLabels[k]||k).join(' · ')}{x.moved&&x.status!=='moved'?' · 순서 변경':''}</span></div><div className="review-pair"><Side data={x.before} other={x.after} title="기존" before sharedActor={sharedActor} category={x.category} changedDetails={changedDetails}/><Side data={x.after} other={x.before} title="수정" before={false} sharedActor={sharedActor} category={x.category} changedDetails={changedDetails}/></div>{sharedDetails.length>0&&<details className="review-shared-details"><summary>변경되지 않은 연결 정보 · {sharedDetails.length}개</summary>{sharedDetails.map(f=><div key={f.key} className="review-detail"><b>{f.label}</b><div><DetailValue field={f.key} value={x.before[f.key]}/></div></div>)}</details>}</article>;
}
export default function RevisionReview({review,onApprove,onBack,busy}){
 const [category,setCategory]=useState('cue'),[status,setStatus]=useState('all'),[checked,setChecked]=useState(false),[page,setPage]=useState(0);
 const items=useMemo(()=>review.changes.filter(x=>(category==='all'||x.category===category)&&(status==='all'||x.status===status)),[review,category,status]);
 const pages=Math.max(1,Math.ceil(items.length/20)),listRef=useRef(null),currentPage=Math.min(page,pages-1);
 useLayoutEffect(()=>{if(listRef.current)listRef.current.scrollTop=0},[currentPage,category,status]);
 const range=items.length?(currentPage*20+1)+'–'+Math.min((currentPage+1)*20,items.length)+' / '+items.length+'건':'변경 사항 0건';
 return <div className="revision-review"><div className="review-versions"><div><small>현재 대본</small><b>{review.beforeRevision}</b><span>{review.totals.before} CUES</span></div><span aria-hidden="true">→</span><div><small>선택한 대본</small><b>{review.afterRevision}</b><span>{review.totals.after} CUES</span></div></div><p className="review-caution">ID 기준 비교입니다. 새 ID 또는 삭제된 ID는 추가·삭제로 표시하며, 동일 가사로 자동 연결하지 않습니다. 반복 가사와 송출 타이밍은 원본 및 리허설에서 검토하세요.</p>
 <div className="review-summary" role="group" aria-label="비교 범위">{[['all',null],...Object.entries(review.counts)].map(([key,c])=><button type="button" key={key} aria-pressed={category===key} onClick={()=>{setCategory(key);setPage(0)}}><b>{key==='all'?'전체':labels[key]}</b><strong>{c?Object.values(c).reduce((a,b)=>a+b,0):review.changes.length}</strong>{c&&<small><span className="delta-added">+{c.added}</span> <span className="delta-removed">−{c.removed}</span> <span className="delta-changed">수정 {c.changed}</span> · 순서 {c.moved}</small>}</button>)}</div>
 <div className="review-filters"><div className="review-status-filter" role="group" aria-label="변경 유형">{[['all','전체'],...Object.entries(statusLabels)].map(([k,v])=><button key={k} type="button" aria-pressed={status===k} onClick={()=>{setStatus(k);setPage(0)}}>{v}</button>)}</div></div>
 <div className="review-page-toolbar"><span role="status">{range}</span><div className="review-pagination" role="group" aria-label="변경 사항 페이지 이동"><button type="button" aria-label="이전" title="이전 페이지" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><span>{currentPage+1} / {pages}</span><button type="button" aria-label="다음" title="다음 페이지" disabled={currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div></div>
 <div className="review-list" ref={listRef}>{items.length?items.slice(currentPage*20,currentPage*20+20).map(x=><ReviewCard key={x.category+':'+x.id} item={x}/>):<EmptyState title={review.changes.length?'해당 변경 사항이 없어요':'두 버전의 비교 항목에 변경 사항이 없어요'} description={review.changes.length?'다른 비교 범위나 변경 유형을 확인해 주세요.':'기존 ID 기준 비교 결과입니다.'} actionLabel={review.changes.length&&(category!=='all'||status!=='all')?'전체 변경 사항 보기':undefined} onAction={()=>{setCategory('all');setStatus('all');setPage(0)}}/>}</div>
 <label className="review-check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> 변경 사항 및 원본 연결을 검토했습니다.</label><div className="review-actions"><button disabled={busy} onClick={onBack}>버전 목록</button><button className="primary" disabled={!checked||busy} onClick={onApprove}>검토 후 활성화</button></div></div>
}
