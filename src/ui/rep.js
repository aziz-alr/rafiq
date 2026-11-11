import {inClaude} from '../config.js';
import {sa} from '../data/quran.js';
import {L, T, nameOf, fmt, rangeText} from '../i18n/index.js';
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
  $('recReciter').value=state.reciter;$('recPer').value=String(state.ayahRep);$('recStatus').textContent='';
  $('repTitle').textContent=rangeText(a,b);
  $('repDone').hidden=true;$('repDone').dataset.t='';
  paintRep();
  const d=$('repDlg');
  if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
  $('repTap').focus();
}

// ---------- recitation: play the portion verse by verse with Al-Husary or Al-Minshawi ----------
// Audio files: everyayah.com (one MP3 per ayah, SSSAAA.mp3), streamed on demand. Blocked inside claude.ai's sandbox;
// works on the standalone site. Credit to the reciters and everyayah.com is shown in the session.
export const RECITERS={husary:{folder:'Husary_64kbps',ar:'الحصري',en:'Al-Husary'},minshawi:{folder:'Minshawy_Murattal_128kbps',ar:'المنشاوي',en:'Al-Minshawi'}};
export const pad3=n=>String(n).padStart(3,'0');
export const ayahUrl=(gi,rec)=>{const[s,a]=sa(gi);return `https://everyayah.com/data/${RECITERS[rec].folder}/${pad3(s)}${pad3(a)}.mp3`;};
export let recAudio=null,recOn=false,recIdx=0,recRound=0;
export function recStatus(msg){$('recStatus').textContent=T(msg);}
export function recStop(){
  recOn=false;if(recAudio){recAudio.onended=recAudio.onerror=null;try{recAudio.pause();}catch(_){}recAudio.removeAttribute('src');}
  const b=$('recPlay');if(b){b.setAttribute('aria-pressed','false');b.textContent=T('▶ استمع وردّد مع القارئ');}
}
export function recPlayCurrent(){
  if(!recOn||!repRange)return;
  const gi=repRange.a+recIdx,[s,a]=sa(gi);
  recStatus(L(`يتلو الآن: ${nameOf(s)} ${fmt(a)}`,`Now reciting: ${nameOf(s)} ${fmt(a)}`)+(state.ayahRep>1?L(` (${fmt(recRound+1)} من ${fmt(state.ayahRep)})`,` (${recRound+1} of ${state.ayahRep})`):''));
  recAudio=recAudio||new Audio();
  recAudio.onended=recNext;
  recAudio.onerror=()=>recFail();
  recAudio.src=ayahUrl(gi,state.reciter);
  try{if('mediaSession' in navigator&&window.MediaMetadata){navigator.mediaSession.metadata=new MediaMetadata({title:`${nameOf(s)} ${fmt(a)}`,artist:L(RECITERS[state.reciter].ar,RECITERS[state.reciter].en),album:L('رفيق حفظ القرآن','Quran Hifz Companion')});navigator.mediaSession.setActionHandler('pause',()=>{recStop();recStatus('أُوقفت التلاوة');});navigator.mediaSession.setActionHandler('stop',()=>recStop());}}catch(_){}
  const p=recAudio.play();if(p&&p.catch)p.catch(e=>{if(e&&e.name!=='AbortError')recFail(e);});
}
export function recNext(){
  if(!recOn)return;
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
  const code=recAudio&&recAudio.error?recAudio.error.code:0,url=recAudio?recAudio.currentSrc||recAudio.src:'';
  recStop();
  const manual=' يمكنك العدّ يدويًا بالضغط على الدائرة.',say=(a,m)=>recStatus(T(a)+(m?T(manual):''));
  if(inClaude())return say('تشغيل التلاوة غير متاح داخل إطار claude.ai. افتح التطبيق من عنوانه المستقل لتعمل التلاوة.',1);
  if(navigator.onLine===false)return say('لا يوجد اتصال بالإنترنت، والتلاوة تحتاج اتصالًا.',1);
  if(err&&err.name==='NotAllowedError')return recStatus('منع المتصفح تشغيل الصوت تلقائيًا. اضغط زر الاستماع مرة أخرى.');
  if(code===3)return say('ملف هذه الآية تالف أو لا يستطيع المتصفح تشغيله. جرّب القارئ الآخر.',1);
  recStatus('تعذّر تشغيل التلاوة، وجارٍ معرفة السبب…');
  // can the recitation server be reached at all?
  const probe=typeof fetch==='function'&&url?fetch(url,{method:'HEAD',mode:'no-cors',cache:'no-store'}):Promise.reject();
  probe.then(()=>say('ملف هذه الآية غير متاح الآن في مصدر التلاوة (everyayah.com). جرّب القارئ الآخر أو حاول لاحقًا.',1),
             ()=>say('تعذّر الوصول إلى خادم التلاوة (everyayah.com). تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.',1));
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
  $('recReciter').addEventListener('change',e=>{state.reciter=e.target.value==='minshawi'?'minshawi':'husary';save();if(recOn){recRound=0;recPlayCurrent();}});
  $('recPer').addEventListener('change',e=>{const v=Number(e.target.value);state.ayahRep=[1,3,5].includes(v)?v:1;save();});
}
