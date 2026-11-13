// Shared helpers for the recitation-recognition research (not part of the app).
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
export const CACHE=path.resolve('cache');
export const RECITERS={
  husary:'Husary_64kbps',minshawi:'Minshawy_Murattal_128kbps',husary_teach:'Husary_Muallim_128kbps',minshawi_teach:'Minshawy_Teacher_128kbps',
  alafasy:'Alafasy_64kbps',abdulbasit:'Abdul_Basit_Murattal_64kbps',sudais:'Abdurrahmaan_As-Sudais_64kbps',ghamadi:'Ghamadi_40kbps'};
// Arabic text reduced to its bare letters, so that spelling conventions do not count as recitation errors
export function norm(s){
  return s.normalize('NFC')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ࣓-ࣿ]/g,'')   // tashkeel, Quranic marks, tatweel
    .replace(/[آأإٱٲٳ]/g,'ا')                          // alef forms → ا
    .replace(/ى/g,'ي').replace(/ة/g,'ه')                             // ى → ي, ة → ه
    .replace(/[ؤ]/g,'و').replace(/[ئ]/g,'ي').replace(/ء/g,'')     // hamza carriers
    .replace(/[^ء-ي\s]/g,' ').replace(/\s+/g,' ').trim();
}
export const words=s=>{const n=norm(s);return n?n.split(' '):[];};
// word-level edit distance with the alignment operations
export function align(ref,hyp){
  const n=ref.length,m=hyp.length,d=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=0;i<=n;i++)d[i][0]=i;for(let j=0;j<=m;j++)d[0][j]=j;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(ref[i-1]===hyp[j-1]?0:1));
  const ops=[];let i=n,j=m;
  while(i>0||j>0){
    if(i>0&&j>0&&d[i][j]===d[i-1][j-1]+(ref[i-1]===hyp[j-1]?0:1)){ops.push(ref[i-1]===hyp[j-1]?['=',i-1,j-1]:['sub',i-1,j-1]);i--;j--;}
    else if(i>0&&d[i][j]===d[i-1][j]+1){ops.push(['del',i-1,-1]);i--;}
    else{ops.push(['ins',-1,j-1]);j--;}
  }
  return{dist:d[n][m],ops:ops.reverse()};
}
export const charDist=(a,b)=>align([...a],[...b]).dist;
export function loadText(file){
  const out=new Map();
  for(const l of fs.readFileSync(file,'utf8').split('\n')){const m=/^(\d+)\|(\d+)\|(.*)$/.exec(l);if(m)out.set(m[1]+':'+m[2],m[3]);}
  return out;
}
// the basmala written at the head of verse 1 is not part of the per-verse audio
export function verseText(map,key){
  let t=map.get(key);const[s,a]=key.split(':').map(Number);
  if(a===1&&s!==1&&s!==9)t=t.split(' ').slice(4).join(' ');
  return t;
}
export const mp3Name=key=>{const[s,a]=key.split(':');return s.padStart(3,'0')+a.padStart(3,'0')+'.mp3';};
export async function fetchClip(rec,key){
  const dir=path.join(CACHE,'audio',rec),f=path.join(dir,mp3Name(key));
  if(fs.existsSync(f)&&fs.statSync(f).size>500)return f;
  fs.mkdirSync(dir,{recursive:true});
  for(let t=0;t<4;t++){
    try{const r=await fetch(`https://everyayah.com/data/${RECITERS[rec]}/${mp3Name(key)}`);if(r.ok){fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()));return f;}}catch(e){}
    await new Promise(r=>setTimeout(r,1500*(t+1)));
  }
  return null;
}
export function duration(file){return Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file]).toString().trim());}
// 16 kHz mono float samples, as the models expect; optional [from,to] removes that slice of the clip
export function pcm(file,cut){
  const args=['-v','error','-i',file];
  if(cut)args.push('-af',`aselect='not(between(t,${cut[0]},${cut[1]}))',asetpts=N/SR/TB`);
  args.push('-ac','1','-ar','16000','-f','f32le','-');
  const buf=execFileSync('ffmpeg',args,{maxBuffer:1<<28});
  return new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4).slice();
}
