import {validImage} from './universal-cue.mjs';
export function programStyleKind(view){return view?.kind==='opening'?'opening':view?.kind==='image'?'image':['solo','overlap','place'].includes(view?.kind)?'subtitle':null}
export function openingValues(style){return {openingYOffset:style.openingYOffset??-35,openingScale:style.openingScale??100,openingWidth:style.openingWidth??100}}
export function withImageDraft(view,frameId,draft){return view?.kind==='image'&&draft?.frameId===frameId&&validImage(draft.image)?{...view,image:draft.image}:view}
export function imageLayout(frame,values){const original=frame?.operatorCue?.category==='image'?frame.operatorCue.image:null;if(!original||!validImage(original))throw Error('이미지 큐가 변경되었습니다.');const image={...original,fit:values?.fit,scale:values?.scale,x:values?.x,y:values?.y};if(!validImage(image))throw Error('이미지 배치 설정을 확인하세요.');return image}
