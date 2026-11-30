import React,{useState} from 'react';
export default function DramaEditor({target,remove,busy,error,onSave,onClose}){
 const [actor,setActor]=useState(''),[text,setText]=useState('');
 return <div className="cue-editor"><p>{remove?'이 드라마를 운영 대본에서 삭제합니다. 연결된 단독 BLACK 큐도 함께 삭제되며 수정 이력에서 복원할 수 있습니다.':'선택한 카드 다음에 드라마를 추가합니다. 관객에게는 BLACK만 송출됩니다.'}</p><div className="cue-editor-source">{target.actor} · {target.text}</div>
 {!remove&&<><label>등장인물<input autoFocus aria-label="드라마 등장인물" value={actor} maxLength={100} disabled={busy} onChange={e=>setActor(e.target.value)}/></label><label>대사<textarea aria-label="드라마 대사" rows={5} maxLength={4000} value={text} disabled={busy} onChange={e=>setText(e.target.value)}/></label></>}
 {error&&<p role="alert" className="import-error">{error}</p>}<div className="review-actions"><button disabled={busy} onClick={onClose}>취소</button><button className={remove?'danger':'primary'} disabled={busy||!remove&&(!actor.trim()||!text.trim())} onClick={()=>onSave(remove?{action:'delete-drama',blockId:target.id}:{action:'add-drama',afterBlockId:target.id,blockId:'drama-'+crypto.randomUUID(),actor,text})}>{remove?'드라마 삭제':'드라마 추가 저장'}</button></div></div>
}
