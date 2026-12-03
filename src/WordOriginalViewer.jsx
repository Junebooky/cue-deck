import React,{useMemo,useRef,useState,useEffect} from 'react';
import {layoutWordTable,wordRunStyle,wordAlignment,wordSections} from './word-original.mjs';
import OriginalZoom from './OriginalZoom.jsx';
import {wordSectionIndex} from './source-links.mjs';
import {highlightedWordRuns} from './source-highlight.mjs';
function Paragraph({block,selectable,target}){
 const runs=highlightedWordRuns(block,target),blankTarget=!block.text.length&&target?.rowIds?.includes(block.id)&&!target.refs?.length;
 return <p className={'word-original-paragraph'+(blankTarget?' source-empty-highlight':'')} data-source-row-id={block.id} tabIndex={selectable?0:undefined} style={{textAlign:wordAlignment(block.alignment)}}>{block.text?runs.map((r,i)=><span key={i} style={wordRunStyle(r.format)}>{r.segments.map(s=>s.highlight?<mark key={s.start} className="word-source-highlight" data-source-start={s.start} data-source-end={s.end}>{s.text}</mark>:<React.Fragment key={s.start}>{s.text}</React.Fragment>)}</span>):'\u00a0'}</p>
}
function WordTable({block,selectable,target}){
 const plan=layoutWordTable(block);
 return <div className="word-original-table-wrap" data-source-table-id={block.id}>
 {plan.uncertain&&<small className="word-layout-warning">병합 구조 미확정 · 원본 셀을 유지합니다.</small>}
 <table className="word-original-table"><tbody>{plan.rows.map((row,i)=><tr key={i}>{row.map(entry=>entry.gap?<td key={entry.key} colSpan={entry.colSpan} className="word-grid-gap" aria-hidden="true"/>:<td key={entry.key} colSpan={entry.colSpan} rowSpan={entry.rowSpan} data-source-cell={entry.key}>
 <Blocks blocks={entry.cell.blocks} selectable={selectable} target={target}/>{entry.continuations.map(b=><span key={b.id} data-source-row-id={b.id} className={"word-merge-anchor"+(target?.rowIds?.includes(b.id)&&!target.refs?.length?" source-empty-highlight":"")} aria-hidden="true"/>)}
 </td>)}</tr>)}</tbody></table></div>
}
function Blocks({blocks,selectable,target}){return blocks.map(b=>b.kind==='paragraph'?<Paragraph key={b.id} block={b} selectable={selectable} target={target}/>:<WordTable key={b.id} block={b} selectable={selectable} target={target}/>)}
export default function WordOriginalViewer({evidence,target,onSelectRows}){
 const sections=useMemo(()=>wordSections(evidence.blocks),[evidence]),[section,setSection]=useState(0),[zoom,setZoom]=useState(100);
 const scroll=useRef(null),at=Math.min(section,sections.length-1),sectionIndex=useMemo(()=>wordSectionIndex(sections),[sections]);
 const targetSections=[...new Set((target?.rowIds??[]).map(id=>sectionIndex.get(id)).filter(Number.isInteger))];
 const first=targetSections[0],targetKey=target?JSON.stringify([target.key,target.revision,target.rowIds,target.refs]):'';
 useEffect(()=>{if(Number.isInteger(first))setSection(first)},[targetKey,first]);
 useEffect(()=>{if(!targetKey||!targetSections.includes(at))return;const el=scroll.current;if(!el)return;const ids=new Set(target.rowIds);const row=Array.from(el.querySelectorAll('[data-source-row-id]')).find(n=>ids.has(n.dataset.sourceRowId));const node=row?.querySelector('.word-source-highlight')??row;if(node){const a=node.getBoundingClientRect(),b=el.getBoundingClientRect();el.scrollTop+=a.top-b.top-el.clientHeight/3}},[targetKey,at,zoom]);
 useEffect(()=>{if(scroll.current&&!targetSections.includes(at))scroll.current.scrollTop=0},[at]);
 return <section className="word-original" aria-label="Word 원본 뷰어">
 <div className="pdf-original-toolbar">{sections.length>1&&<><button aria-label="이전 Word 구간" disabled={at===0} onClick={()=>setSection(n=>Math.max(0,n-1))}>←</button><span className="word-section-count">구간 {at+1} / {sections.length}</span><button aria-label="다음 Word 구간" disabled={at===sections.length-1} onClick={()=>setSection(n=>Math.min(sections.length-1,n+1))}>→</button></>}<OriginalZoom format="Word" zoom={zoom} onChange={setZoom}/></div>
 <small className="word-original-note">본문 서식 재현 · 실제 Word 페이지 배치와 다를 수 있습니다.</small>
 {targetSections.length>1&&<small className="word-original-note">원문 구간 {targetSections.map(n=>n+1).join(', ')} · 다른 구간은 이동 버튼으로 확인</small>}
 <div className="pdf-original-scroll" ref={scroll} onKeyDown={e=>{if(!onSelectRows||!['Enter',' '].includes(e.key)||!e.target.dataset.sourceRowId)return;e.preventDefault();e.stopPropagation();onSelectRows([e.target.dataset.sourceRowId])}} onClick={e=>{if(!onSelectRows||window.getSelection()?.toString())return;const n=e.target.closest('[data-source-row-id]');if(n)onSelectRows([n.dataset.sourceRowId])}}><div className="word-original-paper" data-zoom={zoom} style={{width:Math.max(25,zoom)+'%',fontSize:11*zoom/100+'pt'}}><Blocks blocks={sections[at]} selectable={!!onSelectRows} target={target}/></div></div>
 </section>
}
