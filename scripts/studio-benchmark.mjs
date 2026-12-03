import {readFile} from 'node:fs/promises';
import {summarizeBenchmark,compareBenchmark,probeExtractedText} from '../src/studio-benchmark.mjs';
import {auditOperatorEdits} from '../src/studio-operator-audit.mjs';
import {buildSourceMapping} from '../src/studio-source-mapping.mjs';
import {verifyOriginal} from '../src/studio-original.mjs';
const args=process.argv.slice(2);
const [mode,ref,candidate]=args;
const load=async p=>JSON.parse(await readFile(p,'utf8'));
try{
 if(mode==='summary'&&ref&&args.length===2)console.log(JSON.stringify(summarizeBenchmark(await load(ref)),null,2));
 else if(mode==='audit-edits'&&ref&&args.length===2)console.log(JSON.stringify(auditOperatorEdits(await load(ref)),null,2));
 else if(mode==='map-source'&&ref&&candidate&&(args.length===4||args.length===5)){
  const evidence=await load(candidate);
  await verifyOriginal(evidence,new Blob([await readFile(args[3])]));
  console.log(JSON.stringify(await buildSourceMapping(await load(ref),evidence,args[4]?await load(args[4]):null),null,2));
 }
 else if(mode==='compare'&&ref&&candidate&&args.length===3)console.log(JSON.stringify(compareBenchmark(await load(ref),await load(candidate)),null,2));
 else if(mode==='probe-text'&&ref&&candidate&&args.length===3)console.log(JSON.stringify(probeExtractedText(await load(ref),await readFile(candidate,'utf8')),null,2));
 else throw Error('Usage: node scripts/studio-benchmark.mjs summary REFERENCE.json | audit-edits REFERENCE.json | map-source REFERENCE.json EVIDENCE.source.json ORIGINAL.pdf [REVIEW.json] | compare REFERENCE.json CANDIDATE.json | probe-text REFERENCE.json EXTRACTED.txt');
}catch(e){console.error(e.message);process.exitCode=1}
