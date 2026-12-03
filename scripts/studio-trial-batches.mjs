import {readFile} from 'node:fs/promises';
import {prepareBatchPlan,batchRequest,mergeBatchResults} from '../src/studio-trial-batches.mjs';
import {verifyOriginal} from '../src/studio-original.mjs';
const [mode,source,original,answers,...args]=process.argv.slice(2);
const load=async p=>JSON.parse(await readFile(p,'utf8'));
try{
 if(!source||!original||!answers)throw Error('원본 증거 JSON, 실제 PDF/DOCX, 전체 확정 답변 JSON이 필요합니다.');
 const evidence=await load(source),confirmed=await load(answers);
 await verifyOriginal(evidence,new Blob([await readFile(original)]));
 let out;
 if(mode==='plan'&&args.length===0)out=(await prepareBatchPlan(evidence,confirmed)).plan;
 else if(mode==='request'&&args.length===1)out=await batchRequest(await prepareBatchPlan(evidence,confirmed),args[0]);
 else if(mode==='merge'&&args.length){const merged=await mergeBatchResults(evidence,confirmed,await Promise.all(args.map(load)));out=merged.response;console.error('분할 결과 검증 완료:',JSON.stringify(merged.summary))}
 else throw Error('Usage: studio-trial-batches.mjs plan EVIDENCE ORIGINAL ANSWERS | request EVIDENCE ORIGINAL ANSWERS batch-001 | merge EVIDENCE ORIGINAL ANSWERS RESULT1 RESULT2 ...');
 console.log(JSON.stringify(out,null,2));
}catch(e){console.error(e.message);process.exitCode=1}
