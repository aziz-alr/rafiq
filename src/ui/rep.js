import {inClaude, SINGLE} from '../config.js';
import {S, sa, g, juzA, juzB, juzOfVerse} from '../data/quran.js';
import {L, T, nameOf, fmt, rangeText, verses} from '../i18n/index.js';
import {startOfDay} from '../core/time.js';
import {$, h, locked} from './dom.js';
import {memo, countIn} from '../core/plan.js';
import {renderAll} from './nav.js';
import {recordNew} from './today.js';
import {state, save} from '../core/store.js';

// ---------- repetition session ----------
export let repNx=null,repTask='new';
export function repState(a,b){
  const key=a+'-'+b,day=startOfDay();
  if(!state.rep||state.rep.key!==key||state.rep.day!==day)state.rep={key,count:0,target:state.rep?.target||20,day};
  return state.rep;
}
export function paintRep(){
  const r=state.rep;if(!r)return;
  const num=$('repNum');
  const disp=r.count?fmt(r.count):T('ابدأ');if(num.textContent!==disp){num.textContent=disp;num.classList.remove('bump');void num.offsetWidth;num.classList.add('bump');}
  $('repTap').classList.toggle('goal',r.count>=r.target);
  $('repOf').textContent=L('من ','of ')+fmt(r.target);
  $('repArc').setAttribute('stroke-dashoffset',String(289.03*(1-Math.min(1,r.count/r.target))));
  document.querySelectorAll('#repTargets [data-target]').forEach(b=>b.setAttribute('aria-checked',String(Number(b.dataset.target)===r.target)));
  $('repTap').setAttribute('aria-label',disp+' '+L('من ','of ')+fmt(r.target)+L(' — عدّاد التكرار، اضغط بعد كل تكرار',' — repetition counter, tap after each repetition'));
  const done=$('repDone');
  if(r.count>=r.target){
    const already=repNx?countIn(memo(),repNx.a,repNx.b)===repNx.b-repNx.a+1:true;
    const kids=[h('div',null,'✨ ما شاء الله! أتممت ',h('b',null,fmt(r.target)),' تكرارًا. ثبّتك الله.')];
    if(repNx&&!already)kids.push(h('button',{type:'button',class:'btn',id:'repLog',on:{click:()=>{if(locked())return;const nx=repNx,tk=repTask;$('repDlg').close();recordNew(nx,tk);}}},'✓ تسجيل المقدار كمنجز اليوم'));
    else kids.push(h('div',{class:'small muted'},'هذا المقطع مسجّل مسبقًا.'));
    if(done.hidden||done.dataset.t!==String(r.target)){done.replaceChildren(...kids);done.dataset.t=String(r.target);}
    done.hidden=false;
  }else{done.hidden=true;done.dataset.t='';}
}
export let repRange=null;
export function openRep(a,b,nx,task='new'){
  repNx=nx;repTask=task;repState(a,b);save();repRange={a,b};recStop();
  $('recReciter').value=state.reciter;$('recPer').value=String(state.ayahRep);$('recGap').value=String(state.recGap);$('recRate').value=String(state.recRate);$('recStatus').textContent='';
  if(job)job.cancel=true;
  paintDownload();
  $('repTitle').textContent=rangeText(a,b);
  $('repDone').hidden=true;$('repDone').dataset.t='';
  paintRep();
  const d=$('repDlg');
  if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
  $('repTap').focus();
}

// ---------- recitation: the portion verse by verse, to listen and repeat after the reciter ----------
// Audio: everyayah.com (one MP3 per verse, SSSAAA.mp3). The app hosts no audio: the user's own device fetches
// each file from that site, either as it plays or ahead of time («تنزيل») into the device's own cache.
// The site publishes no licence text — see docs/SOURCES.md. Blocked inside claude.ai's sandbox.
export const RECITERS={
  husary:{folder:'Husary_64kbps',ar:'الحصري (مرتّل)',en:'Al-Husary (murattal)'},
  husary_muallim:{folder:'Husary_Muallim_128kbps',ar:'الحصري (المعلّم)',en:'Al-Husary (teaching)'},
  minshawi:{folder:'Minshawy_Murattal_128kbps',ar:'المنشاوي (مرتّل)',en:'Al-Minshawi (murattal)'},
  minshawi_muallim:{folder:'Minshawy_Teacher_128kbps',ar:'المنشاوي (المعلّم)',en:'Al-Minshawi (teaching)'}
};
export const pad3=n=>String(n).padStart(3,'0');
export const ayahUrl=(gi,rec)=>{const[s,a]=sa(gi);return `https://everyayah.com/data/${RECITERS[rec].folder}/${pad3(s)}${pad3(a)}.mp3`;};
export let recAudio=null,recOn=false,recIdx=0,recRound=0;
let curUrl='',inGap=false,paused=false,blobUrl=null;
export function recStatus(msg){$('recStatus').textContent=T(msg);}

// ----- verses stored on this device (Cache Storage), so a downloaded portion plays with no connection -----
const AUDIO_CACHE='rafiq-audio-v1',stored=new Set();
export const canDownload=()=>!SINGLE&&!inClaude()&&typeof caches!=='undefined';
export async function loadStored(){
  if(!canDownload())return;
  try{stored.clear();if(!(await caches.has(AUDIO_CACHE)))return;const c=await caches.open(AUDIO_CACHE);(await c.keys()).forEach(r=>stored.add(r.url));}catch(e){}
}
export const storedCount=()=>stored.size;
export async function clearStored(){try{await caches.delete(AUDIO_CACHE);}catch(e){}stored.clear();}
function freeBlob(){if(blobUrl){try{URL.revokeObjectURL(blobUrl);}catch(_){}blobUrl=null;}}
// a stretch of silence as a tiny WAV: the pause in which the listener repeats the verse. Played through
// the same audio element, so the session stays alive on a locked phone (timers alone would be frozen).
const silences=new Map();
function silenceUrl(sec){
  const s=Math.min(60,Math.max(0.5,Math.round(sec*2)/2));
  if(silences.has(s))return silences.get(s);
  const rate=8000,n=Math.round(s*rate),buf=new ArrayBuffer(44+n),v=new DataView(buf),w=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,rate,true);v.setUint32(28,rate,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);
  new Uint8Array(buf,44).fill(128);
  const url=URL.createObjectURL(new Blob([buf],{type:'audio/wav'}));silences.set(s,url);return url;
}
export function recStop(){
  recOn=false;inGap=false;paused=false;curUrl='';
  if(recAudio){recAudio.onended=recAudio.onerror=null;try{recAudio.pause();}catch(_){}recAudio.removeAttribute('src');}
  freeBlob();
  const b=$('recPlay');if(b){b.setAttribute('aria-pressed','false');b.textContent=T('▶ استمع وردّد مع القارئ');}
  try{if('mediaSession' in navigator)navigator.mediaSession.playbackState='none';}catch(_){}
}
function startAudio(){
  try{recAudio.playbackRate=inGap?1:state.recRate;}catch(_){}
  const p=recAudio.play();if(p&&p.catch)p.catch(e=>{if(e&&e.name!=='AbortError')recFail(e);});
  try{if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing';}catch(_){}
}
function mediaSession(s,a){
  try{
    if(!('mediaSession' in navigator)||!window.MediaMetadata)return;
    const ms=navigator.mediaSession;
    ms.metadata=new MediaMetadata({title:`${nameOf(s)} ${fmt(a)}`,artist:L(RECITERS[state.reciter].ar,RECITERS[state.reciter].en),album:L('رفيق حفظ القرآن','Quran Hifz Companion')});
    // lock-screen and headset controls
    ms.setActionHandler('pause',()=>{if(!recOn)return;paused=true;try{recAudio.pause();}catch(_){}ms.playbackState='paused';recStatus('أُوقفت التلاوة مؤقتًا');});
    ms.setActionHandler('play',()=>{if(!recOn)return;paused=false;startAudio();});
    ms.setActionHandler('stop',()=>{recStop();recStatus('أُوقفت التلاوة');});
    ms.setActionHandler('nexttrack',()=>{if(recOn)recSkip(1);});
    ms.setActionHandler('previoustrack',()=>{if(recOn)recSkip(-1);});
  }catch(_){}
}
// jump to the next / previous verse of the portion
function recSkip(d){
  const n=repRange.b-repRange.a+1;recIdx=((recIdx+d)%n+n)%n;recRound=0;recPlayCurrent();
}
export function recPlayCurrent(){
  if(!recOn||!repRange)return;
  const gi=repRange.a+recIdx,[s,a]=sa(gi);
  inGap=false;paused=false;
  recStatus(L(`يتلو الآن: ${nameOf(s)} ${fmt(a)}`,`Now reciting: ${nameOf(s)} ${fmt(a)}`)+(state.ayahRep>1?L(` (${fmt(recRound+1)} من ${fmt(state.ayahRep)})`,` (${recRound+1} of ${state.ayahRep})`):''));
  recAudio=recAudio||new Audio();
  recAudio.onended=recNext;
  recAudio.onerror=()=>recFail();
  const url=ayahUrl(gi,state.reciter);curUrl=url;
  mediaSession(s,a);
  freeBlob();
  if(!stored.has(url)){recAudio.src=url;startAudio();return;}
  // this verse is on the device: play the stored copy
  caches.open(AUDIO_CACHE).then(c=>c.match(url)).then(r=>r?r.blob():null).then(b=>{
    if(!recOn||curUrl!==url)return;
    if(b){blobUrl=URL.createObjectURL(b);recAudio.src=blobUrl;}else{stored.delete(url);recAudio.src=url;}
    startAudio();
  },()=>{if(recOn&&curUrl===url){recAudio.src=url;startAudio();}});
}
export function recNext(){
  if(!recOn)return;
  // an optional pause after each verse, as long as the verse (or twice that), to repeat it aloud
  if(!inGap&&state.recGap>0){
    const d=Number(recAudio.duration);
    if(Number.isFinite(d)&&d>0){
      inGap=true;freeBlob();
      recStatus(L('ردّد الآن…','Your turn: repeat…'));
      recAudio.onended=recNext;recAudio.src=silenceUrl(d*state.recGap);startAudio();
      return;
    }
  }
  inGap=false;
  recRound++;
  if(recRound<state.ayahRep)return recPlayCurrent();
  recRound=0;recIdx++;
  if(repRange.a+recIdx>repRange.b){            // one full pass of the portion = one repetition
    recIdx=0;$('repTap').click();
    const r=state.rep;if(r&&r.count>=r.target){recStop();recStatus('أتممت التكرار مع القارئ، ما شاء الله');return;}
  }
  recPlayCurrent();
}
// Says what actually went wrong: the claude.ai frame, no internet, the browser blocking sound,
// the recitation server being unreachable, or this one file not being available.
export function recFail(err){
  if(!recOn)return;
  const code=recAudio&&recAudio.error?recAudio.error.code:0,url=curUrl;
  recStop();
  const manual=' يمكنك العدّ يدويًا بالضغط على الدائرة.',say=(a,m)=>recStatus(T(a)+(m?T(manual):''));
  if(inClaude())return say('تشغيل التلاوة غير متاح داخل إطار claude.ai. افتح التطبيق من عنوانه المستقل لتعمل التلاوة.',1);
  if(navigator.onLine===false)return say(canDownload()?'لا يوجد اتصال بالإنترنت، وهذه الآية غير منزَّلة على جهازك. نزّل المقطع وأنت متصل لتسمعه دون إنترنت.':'لا يوجد اتصال بالإنترنت، والتلاوة تحتاج اتصالًا.',1);
  if(err&&err.name==='NotAllowedError')return recStatus('منع المتصفح تشغيل الصوت تلقائيًا. اضغط زر الاستماع مرة أخرى.');
  if(code===3)return say('ملف هذه الآية تالف أو لا يستطيع المتصفح تشغيله. جرّب القارئ الآخر.',1);
  recStatus('تعذّر تشغيل التلاوة، وجارٍ معرفة السبب…');
  // can the recitation server be reached at all?
  const probe=typeof fetch==='function'&&url?fetch(url,{method:'HEAD',mode:'no-cors',cache:'no-store'}):Promise.reject();
  probe.then(()=>say('ملف هذه الآية غير متاح الآن في مصدر التلاوة (everyayah.com). جرّب القارئ الآخر أو حاول لاحقًا.',1),
             ()=>say('تعذّر الوصول إلى خادم التلاوة (everyayah.com). تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.',1));
}

// ----- download a portion, its sura or its juz to this device -----
let job=null;
export function scopeRange(scope){
  if(!repRange)return null;
  if(scope==='surah'){const[s]=sa(repRange.a);return[g(s,1),g(s,S[s-1].verses)];}
  if(scope==='juz'){const j=juzOfVerse(repRange.a);return[juzA(j),juzB(j)];}
  return[repRange.a,repRange.b];
}
const dlSay=t=>{const el=$('recDlStatus');if(el)el.textContent=t;};
export function paintDownload(){
  const box=$('recDlBox');if(!box)return;
  box.hidden=!canDownload();
  if(box.hidden||!repRange)return;
  const b=$('recDl');b.textContent=T(job?'إلغاء التنزيل':'⬇ نزّل للاستماع دون إنترنت');
  if(job)return;
  const[a,z]=scopeRange($('recDlScope').value),total=z-a+1;let have=0;
  for(let gi=a;gi<=z;gi++)if(stored.has(ayahUrl(gi,state.reciter)))have++;
  dlSay(have===total?L(`منزَّل على جهازك (${verses(total)}) بصوت ${RECITERS[state.reciter].ar}.`,`Stored on your device (${verses(total)}), ${RECITERS[state.reciter].en}.`)
    :have?L(`منزَّل ${fmt(have)} من ${verses(total)}.`,`${have} of ${verses(total)} stored.`)
    :L(`${verses(total)} بصوت ${RECITERS[state.reciter].ar}. الملفات صوتية وقد تكون كبيرة؛ يُفضَّل Wi-Fi.`,`${verses(total)}, ${RECITERS[state.reciter].en}. Audio files can be large; Wi-Fi is recommended.`));
}
async function download(){
  if(job){job.cancel=true;return;}
  const[a,z]=scopeRange($('recDlScope').value),rec=state.reciter,urls=[];
  for(let gi=a;gi<=z;gi++){const u=ayahUrl(gi,rec);if(!stored.has(u))urls.push(u);}
  if(!urls.length){paintDownload();return;}
  if(navigator.onLine===false){dlSay(T('لا يوجد اتصال بالإنترنت الآن. نزّل وأنت متصل.'));return;}
  const me=job={cancel:false};paintDownload();
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});}catch(_){}
  let done=0,failed=0,full=false,next=0;const total=urls.length;
  const cache=await caches.open(AUDIO_CACHE);
  const tick=()=>dlSay(L(`جارٍ التنزيل: ${fmt(done)} من ${fmt(total)}…`,`Downloading: ${done} of ${total}…`));
  tick();
  const worker=async()=>{
    while(!me.cancel&&!full&&next<urls.length){
      const u=urls[next++];
      try{const r=await fetch(u,{mode:'cors'});if(!r.ok)throw new Error('http');await cache.put(u,r);stored.add(u);done++;}
      catch(e){if(e&&e.name==='QuotaExceededError')full=true;else failed++;}
      tick();
    }
  };
  await Promise.all([worker(),worker(),worker()]);
  job=null;paintDownload();
  if(full)dlSay(L(`امتلأت مساحة التخزين المتاحة للتطبيق بعد ${fmt(done)} آية. احذف تلاوات منزَّلة من «الإعدادات» ثم أعد المحاولة.`,`The app's storage filled up after ${done} verses. Delete stored recitations in Settings, then try again.`));
  else if(me.cancel)dlSay(L(`أُلغي التنزيل. نُزّل ${fmt(done)} من ${fmt(total)}، وتُكمل الباقي متى شئت.`,`Download cancelled. ${done} of ${total} stored; you can finish the rest any time.`));
  else if(failed)dlSay(L(`نُزّل ${fmt(done)} من ${fmt(total)}، وتعذّر ${fmt(failed)}. اضغط التنزيل مرة أخرى لإكمالها.`,`${done} of ${total} stored; ${failed} failed. Press download again to finish.`));
}

// event wiring, run once from main.js after the page is parsed
export function init(){
  $('repTap').addEventListener('click',()=>{
    const r=state.rep;if(!r)return;
    r.count=Math.min(9999,r.count+1);save();paintRep();
    try{if(navigator.vibrate)navigator.vibrate(r.count===r.target?[30,60,30]:12);}catch(e){}
    const t=$('repTap');t.classList.remove('pulse');void t.offsetWidth;t.classList.add('pulse');setTimeout(()=>t.classList.remove('pulse'),140);
  });
  $('repMinus').addEventListener('click',()=>{if(state.rep&&state.rep.count>0){state.rep.count--;save();paintRep();}});
  $('repReset').addEventListener('click',()=>{if(state.rep){state.rep.count=0;save();paintRep();}});
  document.querySelectorAll('#repTargets [data-target]').forEach(b=>b.addEventListener('click',()=>{if(state.rep){state.rep.target=Number(b.dataset.target);save();paintRep();}}));
  $('repClose').addEventListener('click',()=>$('repDlg').close());
  $('repDlg').addEventListener('close',()=>{recStop();renderAll();});
  $('recPlay').addEventListener('click',()=>{
    if(recOn){recStop();recStatus('أُوقفت التلاوة');return;}
    if(!repRange)return;
    recOn=true;recIdx=0;recRound=0;
    const b=$('recPlay');b.setAttribute('aria-pressed','true');b.textContent=T('⏸ إيقاف التلاوة');
    recPlayCurrent();
  });
  $('recReciter').addEventListener('change',e=>{state.reciter=RECITERS[e.target.value]?e.target.value:'husary';save();paintDownload();if(recOn){recRound=0;recPlayCurrent();}});
  $('recPer').addEventListener('change',e=>{const v=Number(e.target.value);state.ayahRep=[1,2,3,5,7,10].includes(v)?v:1;save();});
  $('recGap').addEventListener('change',e=>{const v=Number(e.target.value);state.recGap=[0,1,2].includes(v)?v:0;save();});
  $('recRate').addEventListener('change',e=>{const v=Number(e.target.value);state.recRate=[0.75,1,1.25,1.5].includes(v)?v:1;save();if(recOn&&recAudio&&!inGap){try{recAudio.playbackRate=state.recRate;}catch(_){}}});
  $('recDl').addEventListener('click',download);
  $('recDlScope').addEventListener('change',paintDownload);
  loadStored().then(paintDownload);
}
