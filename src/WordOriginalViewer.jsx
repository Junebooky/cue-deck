import React,{useMemo,useRef,useState,useEffect} from 'react';
import {layoutWordTable,wordRunStyle,wordAlignment,wordSections} from './word-original.mjs';
import OriginalZoom from './OriginalZoom.jsx';
function Paragraph({block}){
 return <p className="word-original-paragraph" data-source-row-id={block.id} style={{textAlign:wordAlignment(block.alignment)}}>{block.runs?.length?block.runs.map((r,i)=><span key={i} style={wordRunStyle(r.format)}>{r.text}</span>):block.text||'\u00a0'}</p>
}
function WordTable({block}){
 const plan=layoutWordTable(block);
 return <div className="word-original-table-wrap" data-source-table-id={block.id}>
 {plan.uncertain&&<small className="word-layout-warning">병합 구조 미확정 · 원본 셀을 유지합니다.</small>}
 <table className="word-original-table"><tbody>{plan.rows.map((row,i)=><tr key={i}>{row.map(entry=>entry.gap?<td key={entry.key} colSpan={entry.colSpan} className="word-grid-gap" aria-hidden="true"/>:<td key={entry.key} colSpan={entry.colSpan} rowSpan={entry.rowSpan} data-source-cell={entry.key}>
 <Blocks blocks={entry.cell.blocks}/>{entry.continuations.map(b=><span key={b.id} data-source-row-id={b.id} className="word-merge-anchor" aria-hidden="true"/>)}
 </td>)}</tr>)}</tbody></table></div>
}
function Blocks({blocks}){return blocks.map(b=>b.kind==='paragraph'?<Paragraph key={b.id} block={b}/>:<WordTable key={b.id} block={b}/>)}
export default function WordOriginalViewer({evidence}){
 const sections=useMemo(()=>wordSections(evidence.blocks),[evidence]),[section,setSection]=useState(0),[zoom,setZoom]=useState(100);
 const scroll=useRef(null),at=Math.min(section,sections.length-1);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[at]);
 return <section className="word-original" aria-label="Word 원본 뷰어">
 <div className="pdf-original-toolbar">{sections.length>1&&<><button aria-label="이전 Word 구간" disabled={at===0} onClick={()=>setSection(n=>Math.max(0,n-1))}>←</button><span className="word-section-count">구간 {at+1} / {sections.length}</span><button aria-label="다음 Word 구간" disabled={at===sections.length-1} onClick={()=>setSection(n=>Math.min(sections.length-1,n+1))}>→</button></>}<OriginalZoom format="Word" zoom={zoom} onChange={setZoom}/></div>
 <small className="word-original-note">본문 서식 재현 · 실제 Word 페이지 배치와 다를 수 있습니다.</small>
 <div className="pdf-original-scroll" ref={scroll}><div className="word-original-paper" data-zoom={zoom} style={{width:Math.max(25,zoom)+'%',fontSize:11*zoom/100+'pt'}}><Blocks blocks={sections[at]}/></div></div>
 </section>
}
