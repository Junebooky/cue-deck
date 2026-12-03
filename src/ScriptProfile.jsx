import React,{useMemo,useState} from 'react';
import {discoverRules,choices,labels,classifyEvidence,readProfiles,saveProfile} from './script-profile.mjs';
export default function ScriptProfile({rows,initial,onConfirm,onBack}){
 const [profiles]=useState(()=>readProfiles(localStorage)),[name,setName]=useState(initial?.name??''),[selected,setSelected]=useState(initial?.name??''),[mapping,setMapping]=useState(initial?.mapping??{}),[error,setError]=useState('');
 const candidates=useMemo(()=>discoverRules(rows),[rows]);
 const result=useMemo(()=>classifyEvidence(rows,mapping),[rows,mapping]);
 const pending=candidates.some(c=>!Object.hasOwn(mapping,c.id));
 const count=result.filter(r=>r.kind!=='review').length;
 function selectProfile(value){const p=profiles.find(x=>x.name===value);setSelected(p?.name??'');setName(p?.name??'');setMapping(p?.mapping??{});setError('')}
 function confirm(){try{if(profiles.some(p=>p.name===name.trim())&&selected!==name.trim())throw Error('같은 이름의 프로필이 있습니다. 기존 작품에서 선택하세요.');const profile=saveProfile(localStorage,name,mapping);onConfirm({profile,assignments:result})}catch(e){setError(e.message)}}
 return <section className="script-profile">
 <header><h3>대본 작성 규칙</h3><p>발견된 형식만 확인하세요. 확실하지 않으면 개별 확인을 선택하세요.</p></header>
 {profiles.length>0&&<label>기존 작품<select aria-label="기존 작품 프로필" value={selected} onChange={e=>selectProfile(e.target.value)}><option value="">새 작품</option>{profiles.map(p=><option key={p.name}>{p.name}</option>)}</select></label>}
 <label>작품 이름<input aria-label="작품 이름" value={name} maxLength={100} onChange={e=>setName(e.target.value)} placeholder="작품명"/></label>
 {candidates.length===0&&<p>확인할 수 있는 작성 패턴이 없습니다. 모든 문단은 개별 확인 대상으로 남습니다.</p>}
 <div className="profile-rules">{candidates.map(c=><div className="profile-rule" key={c.id}><div><strong>{c.label}</strong><small>{c.count}개 · 제안: {labels[c.suggestion]}</small><details><summary>원문 예시</summary>{c.examples.map(e=><p key={e.id}>{e.text}</p>)}</details></div><select aria-label={c.label} value={mapping[c.id]??''} onChange={e=>setMapping(m=>({...m,[c.id]:e.target.value}))}><option value="" disabled>선택</option>{choices.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></div>)}</div>
 <p role="status">{count}개 규칙 일치 · {result.length-count}개 개별 확인</p>
 {error&&<p role="alert">{error}</p>}
 <footer><button onClick={onBack}>이전</button><button className="primary" disabled={pending||!name.trim()} onClick={confirm}>규칙 저장</button></footer>
 </section>
}
