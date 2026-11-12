import {EN, L, T, fmt, cnt} from '../i18n/index.js';
import {startOfDay} from '../core/time.js';
import {$, h} from './dom.js';
import {streakInfo} from '../core/plan.js';
import {renderToday} from './today.js';
import {renderPlan} from './plan.js';
import {renderLog} from './log.js';
import {renderHalaqa} from './halaqa.js';
import {setLang} from './lang.js';
import {state, save, effRole} from '../core/store.js';
import {ui} from './state.js';

export function renderStreak(){
  const el=$('streak'),s=streakInfo();
  if(!state.settings.streak||!s.n){el.hidden=true;return;}
  const word=EN()?cnt(s.n,'day')+(s.rest?'':' in a row'):s.n===1?'يوم واحد':s.n===2?(s.rest?'يومان':'يومان متتاليان'):s.n<=10?`${fmt(s.n)} أيام${s.rest?'':' متتالية'}`:`${fmt(s.n)} يومًا${s.rest?'':' متتاليًا'}`;
  el.replaceChildren(h('span',{class:'fl','aria-hidden':'true'},'🔥'),h('span',{class:'sk-full','aria-hidden':'true'},word),h('span',{class:'sk-short','aria-hidden':'true'},fmt(s.n)));
  el.classList.toggle('off',!s.today);
  el.setAttribute('aria-label',L('أيام الاستمرار: ','Streak: ')+word+'.'+T(s.today?' سجّلت ورد اليوم.':' لم تسجّل ورد اليوم بعد.')+(s.rest?T(' أيام الراحة في خطتك لا تقطع السلسلة.'):''));
  el.title=T(s.today?'سجّلت ورد اليوم':'سجّل وردًا اليوم ليستمر العدّ');
  el.hidden=false;
}

// ---------- tabs ----------
export const TABS=['today','plan','log','guide'];
export const visibleTabs=()=>effRole()==='teacher'?[...TABS,'halaqa']:TABS;
// Motion runs only on tab changes (and first load), never on every re-render

// ---------- back: return to the previous screen (or close the open sub-screen) ----------
export const navStack=[];
export let navBack=false;
export function canGoBack(){return ui.planTarget==='student'||(ui.planEditing&&!!state.plan)||ui.moreOpen||ui.moreRev||navStack.length>0;}
export function updateBack(){const b=$('backBtn');if(b)b.hidden=!canGoBack();}
export function goBack(){
  const d=document.querySelector('dialog[open]');
  if(d){d.close();updateBack();return;}
  if(ui.planTarget==='student'){ui.planEditing=false;ui.draft=null;ui.planTarget='self';navBack=true;showTab('halaqa');navBack=false;return;}
  if(ui.planEditing&&state.plan){ui.planEditing=false;ui.draft=null;renderAll();return;}
  if(ui.moreOpen||ui.moreRev){ui.moreOpen=ui.moreRev=false;renderAll();return;}
  if(navStack.length){navBack=true;showTab(navStack.pop());navBack=false;}
  updateBack();
}
export function goHome(){
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  if(ui.planTarget==='student'){ui.planTarget='self';}
  ui.planEditing=false;ui.draft=null;ui.moreOpen=ui.moreRev=false;
  showTab('today');window.scrollTo(0,0);
}
export function showTab(t,focus){
  if(!visibleTabs().includes(t))t='today';
  if(!navBack&&state.tab&&state.tab!==t){navStack.push(state.tab);if(navStack.length>30)navStack.shift();}
  if(t!=='plan'&&ui.planTarget==='student'){ui.planTarget='self';ui.planStudent=null;ui.planEditing=false;ui.draft=null;}
  const changed=state.tab!==t||ui.animateNext;
  state.tab=t;
  $('tab-halaqa').hidden=effRole()!=='teacher';
  $('guideHalaqa').hidden=!effRole()||effRole()==='personal';
  [...TABS,'halaqa'].forEach(x=>{const b=$('tab-'+x);const on=x===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;$('p-'+x).hidden=!on;});
  if(focus)$('tab-'+t).focus();
  if(changed){ui.animateNext=true;const p=$('p-'+t);p.classList.remove('enter');void p.offsetWidth;p.classList.add('enter');}
  renderAll();window.scrollTo(0,0);
}
// progress bars glide from their previous value
export const barMemo={};
export function progressBar(key,ratio,style){
  const pctv=Math.max(0,Math.min(100,ratio*100)),from=barMemo[key]??pctv;
  const i=h('i',{style:`width:${from}%`});barMemo[key]=pctv;
  const bar=h('div',{class:'bar',style:style||'',role:'progressbar','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':String(Math.round(pctv)),'aria-label':'نسبة الإنجاز'},i);
  if(from!==pctv)requestAnimationFrame(()=>requestAnimationFrame(()=>{i.style.width=pctv+'%';}));
  return bar;
}

export function renderAll(){
  renderStreak();
  queueMicrotask(()=>{ui.animateNext=false;ui.justDone=null;});
  if(state.tab==='today')renderToday();
  if(state.tab==='plan')renderPlan();
  if(state.tab==='log')renderLog();
  if(state.tab==='halaqa')renderHalaqa();
  updateBack();
  save();
}
// keep the desktop tab bar just under the sticky header
// keep «today» current: re-render when the page comes back into view, and at midnight
let shownDay=startOfDay();
export function refreshIfVisible(){if(document.visibilityState!=='hidden'){shownDay=startOfDay();renderAll();}}

// event wiring, run once from main.js after the page is parsed
export function init(){
  document.querySelectorAll('.tab').forEach(b=>{
    b.addEventListener('click',()=>showTab(b.dataset.tab));
    b.addEventListener('keydown',e=>{
      const v=visibleTabs(),i=v.indexOf(b.dataset.tab),n=v.length;
      const nextK=EN()?'ArrowRight':'ArrowLeft',prevK=EN()?'ArrowLeft':'ArrowRight';
      if(e.key===nextK){e.preventDefault();showTab(v[(i+1)%n],true);}
      if(e.key===prevK){e.preventDefault();showTab(v[(i+n-1)%n],true);}
    });
  });
  $('backBtn').addEventListener('click',goBack);
  $('homeBtn').addEventListener('click',goHome);
  try{const hd=document.querySelector('header');const setH=()=>document.documentElement.style.setProperty('--hdr-h',hd.offsetHeight+'px');setH();new ResizeObserver(setH).observe(hd);}catch(_){}
  document.querySelectorAll('[data-home]').forEach(b=>b.addEventListener('click',goHome));
  document.querySelectorAll('.dlg-back[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
  if(window.HTMLDialogElement&&HTMLDialogElement.prototype.showModal){const sm=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){const r=sm.apply(this,arguments);updateBack();return r;};}
  document.addEventListener('close',()=>{const t=$('toast');if(t&&t.parentNode!==document.body&&!t.closest('dialog[open]'))document.body.append(t);updateBack();},true);
  $('langBtn').addEventListener('click',()=>{setLang(EN()?'ar':'en');showTab(state.tab);save();});
  document.addEventListener('visibilitychange',refreshIfVisible);
  window.addEventListener('focus',refreshIfVisible);
  window.addEventListener('pageshow',refreshIfVisible);
  setInterval(()=>{if(startOfDay()!==shownDay){shownDay=startOfDay();renderAll();}},60000);
}
