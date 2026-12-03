import {effectiveFrame} from './universal-cue.mjs';
import {assetPattern} from './image-assets.mjs';
export async function checkShowResources(deck,style,{checkOpening,checkFont,checkImage,checkLocalAsset}){
 const failures=[],images=new Map(),views=deck.frames.map(effectiveFrame);
 const attempt=async(label,fn,details)=>{try{await fn()}catch(error){failures.push({label,message:error?.message||String(error),...details})}};
 await attempt('오프닝 이미지',checkOpening,{kind:'opening'});
 await attempt('관객 자막 폰트',()=>checkFont(style.font,style.weight,...views),{kind:'font',font:style.font});
 views.forEach((view,index)=>{if(view?.kind==='image'){const key=view.image.path;const entry=images.get(key)??{image:view.image,indices:[]};entry.indices.push(index+1);images.set(key,entry)}});
 for(const [path,{image,indices}] of images)await attempt('CUE '+indices.map(i=>String(i).padStart(3,'0')).join(', ')+' · '+(image.name??path),async()=>{if(assetPattern.test(path)&&checkLocalAsset)await checkLocalAsset(path);await checkImage(image)},{kind:'image',name:image.name??path,path,indices});
 return {ok:failures.length===0,failures,imageCount:images.size};
}
