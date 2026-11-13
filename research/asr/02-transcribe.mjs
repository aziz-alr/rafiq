// Transcribes every planned clip with one model, on CPU, with the same ONNX files a browser would run.
//   node 02-transcribe.mjs <name> <hf-model-id> [limit|0] [plain]
import fs from 'node:fs';import path from 'node:path';
import {pipeline,env} from '@huggingface/transformers';
import {CACHE,pcm} from './lib.mjs';
const[name,model,limit,plain]=process.argv.slice(2);
env.cacheDir=path.join(CACHE,'models');env.allowLocalModels=false;
const plan=JSON.parse(fs.readFileSync(path.join(CACHE,'plan.json'),'utf8'));
const jobs=plan.clips.map(c=>({id:c.rec+'|'+c.key,file:c.file,sec:c.sec}));
// «skipped part» trials: the same recordings with the middle 30% cut out (real voice, artificial splice)
const long=new Set(plan.sample.slice(14));
for(const c of plan.clips)if(['husary','alafasy','sudais'].includes(c.rec)&&long.has(c.key)&&c.sec>=8)jobs.push({id:c.rec+'|'+c.key+'|cut',file:c.file,sec:c.sec*0.7,cut:[c.sec*0.35,c.sec*0.65]});
const out=path.join(CACHE,`hyp-${name}.jsonl`),done=new Set(fs.existsSync(out)?fs.readFileSync(out,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l).id):[]);
const t0=Date.now();
const asr=await pipeline('automatic-speech-recognition',model,{dtype:'q8'});
console.log(name,'loaded in',((Date.now()-t0)/1000).toFixed(1)+'s;',jobs.length,'clips,',done.size,'already done');
let n=0,audio=0,spent=0;
for(const j of jobs){
  if(done.has(j.id))continue;if(Number(limit)>0&&n>=Number(limit))break;
  const samples=pcm(path.join(CACHE,j.file),j.cut),t=Date.now();
  // the Quran-tuned conversion ships without the multilingual flags, so it is called with its own defaults
  const r=await asr(samples,plain==='plain'?{chunk_length_s:30,stride_length_s:5}:{language:'arabic',task:'transcribe',chunk_length_s:30,stride_length_s:5});
  const ms=Date.now()-t;n++;audio+=samples.length/16000;spent+=ms/1000;
  fs.appendFileSync(out,JSON.stringify({id:j.id,text:r.text.trim(),sec:+(samples.length/16000).toFixed(2),ms})+'\n');
  if(n%25===0)console.log(name,n,'done · real-time factor',(spent/audio).toFixed(2));
}
console.log(name,'finished',n,'clips · audio',audio.toFixed(0)+'s · compute',spent.toFixed(0)+'s · real-time factor',(spent/Math.max(1,audio)).toFixed(2));
