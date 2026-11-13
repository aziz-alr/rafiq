// Turns the transcripts into the numbers reported in RESULTS.md.
import fs from 'node:fs';import path from 'node:path';
import {CACHE,loadText,verseText,words,align} from './lib.mjs';
const text=loadText(path.join(CACHE,'quran-simple-clean.txt')),plan=JSON.parse(fs.readFileSync(path.join(CACHE,'plan.json'),'utf8'));
const ref=k=>words(verseText(text,k));
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
const MODELS=process.argv.slice(2);const out={};
for(const name of MODELS){
  const H=new Map(fs.readFileSync(path.join(CACHE,`hyp-${name}.jsonl`),'utf8').split('\n').filter(Boolean).map(l=>{const j=JSON.parse(l);return[j.id,j];}));
  const R={};
  // ---- E1: plain transcription of correct recitation
  const byRec={};let teachDouble=0,teachN=0;
  for(const c of plan.clips){
    if(!plan.sample.includes(c.key))continue;const h=H.get(c.rec+'|'+c.key);if(!h)continue;
    const r=ref(c.key),hw=words(h.text);let d=align(r,hw).dist,len=r.length;
    if(c.rec==='minshawi_teach'){teachN++;const d2=align([...r,...r],hw).dist;if(d2<d){teachDouble++;d=d2;len=2*r.length;}}     // the verse is heard twice in these recordings
    const b=byRec[c.rec]=byRec[c.rec]||{clips:0,words:0,errs:0,exact:0,sec:0,ms:0};
    b.clips++;b.words+=len;b.errs+=d;b.exact+=d===0?1:0;b.sec+=h.sec;b.ms+=h.ms;
  }
  R.transcription=Object.fromEntries(Object.entries(byRec).map(([k,b])=>[k,{clips:b.clips,WER:pct(b.errs,b.words),exactVerses:pct(b.exact,b.clips),realTimeFactor:+(b.ms/1000/b.sec).toFixed(2)}]));
  const tot=Object.values(byRec).reduce((a,b)=>({clips:a.clips+b.clips,words:a.words+b.words,errs:a.errs+b.errs,exact:a.exact+b.exact}),{clips:0,words:0,errs:0,exact:0});
  R.transcriptionAll={clips:tot.clips,WER:pct(tot.errs,tot.words),exactVerses:pct(tot.exact,tot.clips)};
  R.minshawiTeachHeardTwice=`${teachDouble} of ${teachN}`;
  // ---- E2: «did the reciter say the expected verse?» at several tolerances (share of the expected words that may differ)
  const trials={correct:[],similar:[],cut:[]};
  for(const c of plan.clips){
    if(c.rec==='minshawi_teach')continue;const h=H.get(c.rec+'|'+c.key);if(!h)continue;
    const r=ref(c.key);trials.correct.push({rec:c.rec,err:align(r,words(h.text)).dist/r.length});
    const cut=H.get(c.rec+'|'+c.key+'|cut');if(cut)trials.cut.push({rec:c.rec,err:align(r,words(cut.text)).dist/r.length});
  }
  let loc={n:0,hit:0,exact:0},heardAsExpected=0;
  for(const p of plan.pairs)for(const rec of ['husary','minshawi','alafasy','sudais']){
    const h=H.get(rec+'|'+p.recited);if(!h)continue;
    const exp=ref(p.expected),said=ref(p.recited),hw=words(h.text),a=align(exp,hw);
    trials.similar.push({rec,err:a.dist/exp.length,diff:p.diff});
    if(a.dist===0)heardAsExpected++;
    // where the app would point vs where the wording truly differs
    const pos=ops=>new Set(ops.filter(o=>o[0]!=='=').map(o=>o[1]>=0?o[1]:-1).filter(x=>x>=0));
    const truth=pos(align(exp,said).ops),flag=pos(a.ops);
    if(truth.size){loc.n++;const hit=[...flag].some(x=>truth.has(x));if(hit)loc.hit++;if(hit&&[...flag].every(x=>truth.has(x))&&flag.size===truth.size)loc.exact++;}
  }
  R.verification={};
  for(const tol of [0,0.1,0.2]){
    const rej=l=>l.filter(t=>t.err>tol).length;
    R.verification['tolerance '+tol]={
      correctWronglyFlagged:`${rej(trials.correct)} of ${trials.correct.length} (${pct(rej(trials.correct),trials.correct.length)})`,
      similarVerseMissed:`${trials.similar.length-rej(trials.similar)} of ${trials.similar.length} (${pct(trials.similar.length-rej(trials.similar),trials.similar.length)})`,
      skippedPartMissed:`${trials.cut.length-rej(trials.cut)} of ${trials.cut.length} (${pct(trials.cut.length-rej(trials.cut),trials.cut.length)})`};
  }
  const one=trials.similar.filter(t=>t.diff===1);
  R.similarOneWordApartMissedAtZero=`${one.filter(t=>t.err===0).length} of ${one.length}`;
  R.heardTheOtherVerseButWroteTheExpectedOne=`${heardAsExpected} of ${trials.similar.length}`;
  R.pointsAtTheRightWord={atLeastOneRightPlace:`${loc.hit} of ${loc.n} (${pct(loc.hit,loc.n)})`,exactlyTheRightPlaces:`${loc.exact} of ${loc.n} (${pct(loc.exact,loc.n)})`};
  // false alarms by reciter at zero tolerance
  const fr={};for(const t of trials.correct){const b=fr[t.rec]=fr[t.rec]||[0,0];b[1]++;if(t.err>0)b[0]++;}
  R.correctWronglyFlaggedByReciterAtZero=Object.fromEntries(Object.entries(fr).map(([k,[a,b]])=>[k,`${a} of ${b}`]));
  out[name]=R;
}
fs.writeFileSync('results.json',JSON.stringify({generated:new Date().toISOString().slice(0,10),verses:plan.sample.length,similarPairs:plan.pairs.length,models:out},null,1));
console.log(JSON.stringify(out,null,1));
