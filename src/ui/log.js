import {S, PAGES, g, pageStart, pageEnd, sa, juzOf, juzEnd} from '../data/quran.js';
import {L, T, nameOf, locText, fmt, verses, pages, pagesRange, saText, pagesText, DAY_FMT} from '../i18n/index.js';
import {DAY, startOfDay} from '../core/time.js';
import {$, h, toast, askConfirm} from './dom.js';
import {clamp, readField, checkField, intOf, setNum} from './fields.js';
import {newId, memo, countIn} from '../core/plan.js';
import {renderAll} from './nav.js';
import {state} from '../core/store.js';
import {ui} from './state.js';

// ---------- LOG (manual recording) ----------
export const sel=$('surah');
export const fromI=$('from');
export const toI=$('to');
export const fromP=$('fromP');
export const toP=$('toP');
export function fillSurahs(){const v=sel.value;sel.replaceChildren(...S.map(s=>h('option',{value:String(s.id)},L(`${fmt(s.id)}. سورة ${s.name} (${fmt(s.verses)} آية)`,`${s.id}. ${nameOf(s.id)} (${s.verses} verses)`))));if(v)sel.value=v;}
export const surah=()=>S[(parseInt(sel.value,10)||1)-1];
export function vEnds(){const n=surah().verses;const f=clamp(intOf(fromI)||1,1,n);return [f,clamp(intOf(toI)||f,1,n)];}
export function pEnds(){const f=clamp(intOf(fromP)||1,1,PAGES);return [f,clamp(intOf(toP)||f,1,PAGES)];}
export const vRange=()=>{const[f,t]=vEnds();return[f,Math.max(f,t)];};
export const pRange=()=>{const[f,t]=pEnds();return[f,Math.max(f,t)];};
export function checkOrder(mode){
  const toEl=mode==='v'?toI:toP,frEl=mode==='v'?fromI:fromP,[f,t]=mode==='v'?vEnds():pEnds();
  if(!readField(toEl).ok||readField(toEl).empty||readField(frEl).empty||t>=f)return true;
  const err=$('err-'+toEl.id);toEl.setAttribute('aria-invalid','true');
  err.textContent=T(mode==='v'?'يجب أن تكون آية النهاية أكبر من أو مساوية لآية البداية.':'يجب أن تكون صفحة النهاية أكبر من أو مساوية لصفحة البداية.');
  err.hidden=false;return false;
}
export const FIELDS=[fromI,toI,fromP,toP];
export function renderLog(){
  const mode=state.mode;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-checked',b.dataset.mode===mode));
  document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-checked',b.dataset.kind===state.kind));
  document.querySelectorAll('[data-show]').forEach(el=>el.hidden=el.dataset.show!==mode);
  const s=surah();$('sNum').textContent=fmt(s.id);$('sTotal').textContent=fmt(s.verses);
  if(mode==='p'){const[f,t]=pRange();const a=pageStart(f),b=pageEnd(t);
    $('cover').replaceChildren(T('من '),h('b',null,saText(a)),T(' إلى '),h('b',null,saText(b)),h('br'),`${verses(b-a+1)} · ${locText(a)}`);}
  $('record').lastChild.textContent=T(state.kind==='r'?' تسجيل المراجعة':' تسجيل الحفظ');
  $('logCount').textContent=fmt(state.log.length);
  const body=$('logBody');
  // rebuild the list only when the log (or the day) changed — typing in the form must stay instant
  const sig=startOfDay()+'|'+state.log.map(e=>e.id).join(',');
  if(body.dataset.sig===sig)return;
  body.dataset.sig=sig;
  if(!state.log.length){body.replaceChildren(h('p',{class:'empty'},'لا يوجد شيء مسجّل بعد.'));return;}
  const t0=startOfDay(),groups=[];
  for(const e of state.log){
    const d=startOfDay(e.ts),g=groups[groups.length-1];
    if(g&&g.d===d)g.items.push(e);else groups.push({d,items:[e]});
  }
  const dayLabel=d=>d===t0?'اليوم':d===t0-DAY?'أمس':DAY_FMT.format(new Date(d));
  body.replaceChildren(...groups.flatMap(g=>[h('h3',{class:'log-day'},dayLabel(g.d)),h('ul',null,g.items.map(e=>{
    const n=e.b-e.a+1;
    const del=h('button',{type:'button',class:'x','data-del':String(e.id),'aria-label':'حذف هذا السطر'},'✕');
    const type=h('span',{class:'type '+e.t},e.t==='r'?'مراجعة':'حفظ جديد');
    let title,detail,amount;
    if(e.k==='p'){title=pagesRange(e.pf,e.pt);detail=`${saText(e.a)} – ${saText(e.b)}`;amount=h('span',{class:'count'},pages(e.pt-e.pf+1),h('small',null,verses(n)));}
    else{const[s1,a1]=sa(e.a),[s2,a2]=sa(e.b);
      if(s1===s2){title=L('سورة ','Surah ')+nameOf(s1);detail=L('الآيات ','Verses ')+`${fmt(a1)}–${fmt(a2)}`;}else{title=pagesText(e.a,e.b);detail=`${saText(e.a)} – ${saText(e.b)}`;}
      amount=h('span',{class:'count'},verses(n));}
    return h('li',{class:'le '+e.t},h('div',{class:'le-main'},h('div',{class:'le-title'},title,type),h('div',{class:'le-det'},detail)),amount,del);
  }))]));
}
export function setSurah(id){sel.value=String(id);const s=surah();setNum(fromI,1);setNum(toI,Math.min(20,s.verses));state.surahId=s.id;renderAll();}
export function setPages(f,n){f=clamp(f,1,PAGES);setNum(fromP,f);setNum(toP,clamp(f+n-1,f,PAGES));renderAll();}

// event wiring, run once from main.js after the page is parsed
export function init(){
  fillSurahs();
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{state.mode=b.dataset.mode;renderAll();}));
  document.querySelectorAll('[data-kind]').forEach(b=>b.addEventListener('click',()=>{state.kind=b.dataset.kind;renderAll();}));
  sel.addEventListener('change',()=>setSurah(sel.value));
  FIELDS.forEach(i=>{
    i.addEventListener('input',()=>{checkField(i);renderAll();});
    // validate on leaving the field (also when the value was retyped unchanged)
    i.addEventListener('blur',()=>{
      const v=i===fromI||i===toI;const a=v?fromI:fromP,b=v?toI:toP;
      if(!checkField(a,false,true)|!checkField(b,false,true))return;
      const[f,t]=v?vEnds():pEnds();setNum(a,f);setNum(b,t);checkOrder(v?'v':'p');renderAll();
    });
  });
  document.querySelectorAll('[data-vp]').forEach(b=>b.addEventListener('click',()=>{const s=surah(),p=b.dataset.vp;setNum(fromI,1);setNum(toI,p==='all'?s.verses:Math.max(1,Math.floor(s.verses/(p==='half'?2:4))));renderAll();}));
  document.querySelectorAll('[data-pp]').forEach(b=>b.addEventListener('click',()=>{const[f]=pRange(),p=b.dataset.pp;if(p==='juz'){setNum(fromP,f);setNum(toP,juzEnd(juzOf(f)));renderAll();}else setPages(f,Number(p));}));
  $('record').addEventListener('click',()=>{
    if(Date.now()<ui.lockUntil)return;
    const vis=FIELDS.filter(f=>!f.closest('[hidden]'));
    const inv=vis.filter(f=>!checkField(f,false,true));
    if(inv.length){toast('صحّح الحقول المحددة باللون الأحمر أولًا',null,true);inv[0].focus();return;}
    if(!checkOrder(state.mode)){toast('صحّح الحقول المحددة باللون الأحمر أولًا',null,true);(state.mode==='v'?toI:toP).focus();return;}
    let e;
    if(state.mode==='v'){const s=surah(),[f,t]=vEnds();setNum(fromI,f);setNum(toI,t);e={k:'v',a:g(s.id,f),b:g(s.id,t)};}
    else{const[f,t]=pEnds();setNum(fromP,f);setNum(toP,t);e={k:'p',a:pageStart(f),b:pageEnd(t),pf:f,pt:t};}
    e.t=state.kind;
    if(e.t==='n'){const m=memo();if(countIn(m,e.a,e.b)===e.b-e.a+1){toast('هذا المقطع محفوظ ومسجّل سابقًا');return;}}
    ui.lockUntil=Date.now()+700;$('record').setAttribute('aria-disabled','true');setTimeout(()=>$('record').removeAttribute('aria-disabled'),700);
    const id=newId();state.log.unshift({id,ts:Date.now(),...e});
    if(e.k==='p'){const n=e.pt-e.pf+1;if(e.pt<PAGES)setPages(e.pt+1,n);}
    renderAll();
    toast(e.t==='r'?'سُجّلت المراجعة':'سُجّل الحفظ',()=>{state.log=state.log.filter(x=>x.id!==id);renderAll();toast('أُلغي التسجيل');});
  });
  $('logBody').addEventListener('click',e=>{
    const b=e.target.closest('[data-del]');if(!b)return;
    const idx=state.log.findIndex(x=>x.id===Number(b.dataset.del));if(idx<0)return;
    const[removed]=state.log.splice(idx,1);
    const prevPtr=state.revPtr;
    if(removed.t==='r'&&removed.k==='p'&&(removed.task==='old'||removed.task==='oldx')&&removed.pt===state.revPtr)state.revPtr=Math.max(0,removed.pf-1);
    renderAll();
    const undoBtn=toast('حُذف السطر من السجل',()=>{if(state.log.some(x=>x.id===removed.id))return;state.log.splice(Math.min(idx,state.log.length),0,removed);state.revPtr=prevPtr;renderAll();toast('أُعيد السطر إلى السجل');});
    if(e.detail===0)undoBtn.focus();
  });
  $('clear').addEventListener('click',async()=>{
    if(!state.log.length)return;
    if(!await askConfirm('هل تريد مسح السجل كاملًا؟ لا يمكن التراجع عن ذلك. (خطتك لن تُحذف)','مسح السجل'))return;
    state.log=[];state.revPtr=0;renderAll();toast('مُسح السجل');
  });
}

// first paint of the manual-recording form
export function start(){
  sel.value=String(state.surahId);
  const s=surah();setNum(fromI,1);setNum(toI,Math.min(20,s.verses));setNum(fromP,1);setNum(toP,1);
}
