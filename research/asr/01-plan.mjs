// Chooses the verses and the trials, and downloads the audio. Deterministic.
import fs from 'node:fs';import path from 'node:path';
import {CACHE,RECITERS,loadText,verseText,words,align,fetchClip,duration} from './lib.mjs';
const text=loadText(path.join(CACHE,'quran-simple-clean.txt'));
const keys=[...text.keys()],W=new Map(keys.map(k=>[k,words(verseText(text,k))]));
let seed=20261113;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
const pick=(lo,hi,n)=>{const pool=keys.filter(k=>{const l=W.get(k).length;return l>=lo&&l<=hi;}),out=[];while(out.length<n){const k=pool[Math.floor(rnd()*pool.length)];if(!out.includes(k))out.push(k);}return out;};
const sample=[...pick(3,6,14),...pick(7,13,16),...pick(14,22,15)];
// «similar verses»: for a sampled verse, another verse that differs from it by 1–3 words
const pairs=[];
const cands=keys.filter(k=>{const l=W.get(k).length;return l>=5&&l<=22;});
// cheap pre-filter: two verses can only be 1–3 words apart if they share almost all their words
const SETS=new Map(cands.map(k=>[k,new Set(W.get(k))]));
let tries=0;
while(pairs.length<24&&tries++<600){
  const v=cands[Math.floor(rnd()*cands.length)],wv=W.get(v),sv=SETS.get(v);let best=null;
  for(const u of cands){
    if(u===v)continue;const wu=W.get(u);if(Math.abs(wu.length-wv.length)>3)continue;
    let common=0;for(const w of SETS.get(u))if(sv.has(w))common++;
    if(common<Math.max(sv.size,SETS.get(u).size)-3)continue;
    const d=align(wv,wu).dist;if(d>=1&&d<=3&&(!best||d<best.d))best={u,d};
  }
  if(best&&!pairs.some(p=>p.expected===v||p.recited===v||p.expected===best.u))pairs.push({expected:v,recited:best.u,diff:best.d});
}
const MAIN=Object.keys(RECITERS),FEW=['husary','minshawi','alafasy','sudais'];
const need=new Map();const want=(rec,key)=>need.set(rec+'|'+key,[rec,key]);
for(const r of MAIN)for(const k of sample)want(r,k);
for(const r of FEW)for(const p of pairs){want(r,p.recited);want(r,p.expected);}
console.log(`verses ${sample.length}, similar pairs ${pairs.length}, clips to have ${need.size}`);
const clips=[];let i=0;
const jobs=[...need.values()];
await Promise.all([0,1,2,3].map(async()=>{while(i<jobs.length){const[rec,key]=jobs[i++];const f=await fetchClip(rec,key);if(f)clips.push({rec,key,file:path.relative(CACHE,f),sec:duration(f)});else console.log('missing',rec,key);}}));
clips.sort((a,b)=>(a.rec+a.key).localeCompare(b.rec+b.key));
fs.writeFileSync(path.join(CACHE,'plan.json'),JSON.stringify({sample,pairs,clips},null,1));
const by={};for(const c of clips){(by[c.rec]=by[c.rec]||[]).push(c.sec);}
for(const[r,l]of Object.entries(by))console.log(r.padEnd(15),l.length,'clips, mean',(l.reduce((a,b)=>a+b,0)/l.length).toFixed(1)+'s, max',Math.max(...l).toFixed(1)+'s, over 29s:',l.filter(x=>x>29).length);
