// Stress tests for the Quran-tuned model: the same recordings made harder (noise, phone band, higher
// pitch, faster, echo), and the second voice of the «teaching» recordings (the group that repeats after
// the sheikh). These are approximations — NOT recordings of real learners.
import fs from 'node:fs';import path from 'node:path';import {execFileSync,spawnSync} from 'node:child_process';
import {pipeline,env} from '@huggingface/transformers';
import {CACHE,loadText,verseText,words,align} from './lib.mjs';
env.cacheDir=path.join(CACHE,'models');
const text=loadText(path.join(CACHE,'quran-simple-clean.txt')),plan=JSON.parse(fs.readFileSync(path.join(CACHE,'plan.json'),'utf8'));
const ref=k=>words(verseText(text,k));
function pcmAf(file,af,from){
  const args=['-v','error'];if(from)args.push('-ss',String(from));args.push('-i',file);if(af)args.push('-af',af);
  args.push('-ac','1','-ar','16000','-f','f32le','-');
  const b=execFileSync('ffmpeg',args,{maxBuffer:1<<28});return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4).slice();
}
let seed=7;const gauss=()=>{let u=0,v=0;while(!u)u=(seed=(seed*1664525+1013904223)>>>0)/4294967296;v=(seed=(seed*1664525+1013904223)>>>0)/4294967296;return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
function addNoise(x,snrDb){let p=0;for(const s of x)p+=s*s;const sd=Math.sqrt(p/x.length/Math.pow(10,snrDb/10));const y=new Float32Array(x.length);for(let i=0;i<x.length;i++)y[i]=x[i]+sd*gauss();return y;}
const COND={
  clean:f=>pcmAf(f),
  'noise 10 dB':f=>addNoise(pcmAf(f),10),
  'noise 0 dB':f=>addNoise(pcmAf(f),0),
  'phone band':f=>pcmAf(f,'highpass=f=300,lowpass=f=3400'),
  'pitch +4 semitones':f=>pcmAf(f,'aresample=44100,asetrate=44100*1.26,aresample=44100,atempo=0.7937'),
  'pitch +7 semitones':f=>pcmAf(f,'aresample=44100,asetrate=44100*1.498,aresample=44100,atempo=0.6675'),
  '35% faster':f=>pcmAf(f,'atempo=1.35'),
  echo:f=>pcmAf(f,'aecho=0.8:0.9:60|120:0.4|0.3')
};
const asr=await pipeline('automatic-speech-recognition','Mustanad/whisper-base-ar-quran-onnx',{dtype:'q8'});
// one clip must not stop the run: cap the output length, and count a crash as «nothing recognised»
let failed=0;const say=async x=>{try{return words((await asr(x,{chunk_length_s:30,stride_length_s:5,max_new_tokens:400})).text);}catch(e){failed++;return[];}};
const RECS=['husary','alafasy','sudais','abdulbasit'],out=fs.existsSync('results-stress.json')&&process.env.ONLY?JSON.parse(fs.readFileSync('results-stress.json','utf8')):{conditions:{},secondVoice:null};
// ONLY=pitch reruns the matching conditions and keeps the rest of the saved results
const ONLY=process.env.ONLY;
const clip=(rec,key)=>plan.clips.find(c=>c.rec===rec&&c.key===key);
for(const[name,make]of Object.entries(COND)){
  if(ONLY&&!name.includes(ONLY))continue;
  let W=0,E=0,exact=0,n=0,missed=0,pairs=0;failed=0;
  for(const rec of RECS)for(const key of plan.sample){const c=clip(rec,key);if(!c)continue;const r=ref(key),d=align(r,await say(make(path.join(CACHE,c.file)))).dist;W+=r.length;E+=d;n++;if(!d)exact++;}
  // mistakes under the same condition: the reciter says a verse 1–3 words away from the expected one
  for(const rec of ['husary','alafasy'])for(const p of plan.pairs){const c=clip(rec,p.recited);if(!c)continue;pairs++;if(align(ref(p.expected),await say(make(path.join(CACHE,c.file)))).dist===0)missed++;}
  out.conditions[name]={clips:n,WER:(100*E/W).toFixed(1)+'%',correctWronglyFlagged:`${n-exact} of ${n} (${(100*(n-exact)/n).toFixed(1)}%)`,similarVerseMissed:`${missed} of ${pairs}`,modelFailures:failed};
  fs.writeFileSync('results-stress.json',JSON.stringify(out,null,1));
  console.log(name,JSON.stringify(out.conditions[name]));
}
if(ONLY)process.exit(0);
// the second voice in the «teaching» recordings: split at the pause nearest the middle
failed=0;let W=0,E=0,exact=0,n=0,skipped=0;const examples=[];
for(const key of plan.sample){
  const c=clip('minshawi_teach',key);if(!c)continue;const f=path.join(CACHE,c.file);
  const m=[...String(execSilence(f)).matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map(x=>({end:+x[1],start:+x[1]-+x[2]}));
  const mid=m.filter(s=>s.start>c.sec*0.3&&s.end<c.sec*0.72).sort((a,b)=>Math.abs((a.start+a.end)/2-c.sec/2)-Math.abs((b.start+b.end)/2-c.sec/2))[0];
  if(!mid){skipped++;continue;}
  const r=ref(key),h=await say(pcmAf(f,null,mid.end-0.15)),d=align(r,h).dist;W+=r.length;E+=d;n++;if(!d)exact++;
  if(examples.length<6&&d)examples.push({verse:key,expected:r.join(' '),heard:h.join(' ')});
}
function execSilence(f){return spawnSync('ffmpeg',['-hide_banner','-i',f,'-af','silencedetect=noise=-32dB:d=0.35','-f','null','-'],{encoding:'utf8'}).stderr||'';}
out.secondVoice={clips:n,noPauseFound:skipped,WER:n?(100*E/W).toFixed(1)+'%':'—',exactVerses:`${exact} of ${n}`,modelFailures:failed,examples};
console.log('second voice',JSON.stringify(out.secondVoice,null,1));
fs.writeFileSync('results-stress.json',JSON.stringify(out,null,1));
