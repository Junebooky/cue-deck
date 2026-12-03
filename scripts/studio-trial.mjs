import {readFile} from 'node:fs/promises';
import {prepareTrial,freezeTrial,evaluateTrial} from '../src/studio-trial.mjs';
import {verifyOriginal} from '../src/studio-original.mjs';
const [mode,source,original,...args]=process.argv.slice(2);
const load=async p=>JSON.parse(await readFile(p,'utf8'));
try{
 if(!source||!original)throw Error('원본 증거 JSON과 실제 PDF 또는 DOCX가 필요합니다.');
 const evidence=await load(source);
 await verifyOriginal(evidence,new Blob([await readFile(original)]));
 let out;
 if(mode==='prepare'&&args.length===0)out=(await prepareTrial(evidence)).request;
 else if(mode==='freeze'&&args.length===2)out=await freezeTrial(evidence,await load(args[0]),await load(args[1]));
 else if(mode==='evaluate'&&(args.length===2||args.length===3)){
  const [frozen,final,reference]=args;
  out=await evaluateTrial(evidence,await load(frozen),await load(final),{reference:reference?await load(reference):null});
 }else throw Error('Usage: studio-trial.mjs prepare EVIDENCE ORIGINAL | freeze EVIDENCE ORIGINAL ANSWERS RESULT | evaluate EVIDENCE ORIGINAL FROZEN FINAL [REFERENCE]');
 console.log(JSON.stringify(out,null,2));
}catch(e){console.error(e.message);process.exitCode=1}
