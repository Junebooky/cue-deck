import React,{useEffect,useRef,useState} from 'react';
import OperatorCaption from './OperatorCaption.jsx';
import ImageFitControl from './ImageFitControl.jsx';
import ImagePlacementFields from './ImagePlacementFields.jsx';
export default function ProgramImageDialog({target,active,outputOpen,ready,busy,error,preview,save,onClose}){
 const [draft,setDraft]=useState(target.image),[token]=useState(()=>crypto.randomUUID()),[live]=useState(()=>!!(outputOpen&&preview)),[failure,setFailure]=useState(''),[pending,setPending]=useState(false);
 const dirty=JSON.stringify(draft)!==JSON.stringify(target.image),timer=useRef(null),sent=useRef(false);
 useEffect(()=>{if(!live)return;return()=>{clearTimeout(timer.current);preview(active,token,target.id,null).catch(()=>{})}},[live,active,token,target.id,preview]);
 useEffect(()=>{if(!live||!outputOpen||busy||(!dirty&&!sent.current))return;setPending(true);setFailure('');timer.current=setTimeout(()=>{sent.current=true;preview(active,token,target.id,draft).then(ok=>{setPending(false);if(ok===false)setFailure('편집 세션이 종료되었습니다.')}).catch(e=>{setPending(false);setFailure(e.message)})},40);return()=>clearTimeout(timer.current)},[draft,live,outputOpen,busy,dirty,active,token,target.id,preview]);
 const apply=async()=>{clearTimeout(timer.current);const result=await save(target,draft,live?token:null);if(result)onClose()};
 return <div className="caption-style-dialog"><p>{live?'LIVE · 현재 관객 화면의 이미지 배치만 조절합니다. 취소하면 복원됩니다.':'선택한 이미지 큐의 배치만 변경합니다.'}</p>{live&&<small role="status">{!outputOpen?'송출 연결 종료':pending||!ready?'송출 반영 중':'송출 화면 연동'}</small>}<div className="width-preview"><OperatorCaption view={{kind:'image',columns:[],image:draft}} exact/></div><ImageFitControl value={draft.fit} disabled={busy} onChange={fit=>setDraft(v=>({...v,fit}))}/><ImagePlacementFields value={draft} disabled={busy} onChange={(key,value)=>setDraft(v=>({...v,[key]:value}))}/>{(failure||error)&&<p role="alert">{failure||error}</p>}<div className="review-actions"><button className="editor-secondary-action" disabled={busy} onClick={onClose}>취소</button><button className="primary" disabled={busy||!dirty||!!failure||(live&&!outputOpen)} onClick={apply}>{live?'라이브 이미지 저장':'이미지 설정 저장'}</button></div></div>
}
