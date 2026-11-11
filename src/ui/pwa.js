// Installable app: service worker (offline + safe updates), install prompt, the «انتقلنا» bridge,
// and the optional in-app reminder.
import {h,toast} from './dom.js';
import {T} from '../i18n/index.js';
import {state,save} from '../core/store.js';
import {startOfDay} from '../core/time.js';
import {SINGLE,NEW_URL,VERSION} from '../config.js';
import {exportBackup,transferLink,importFromHash} from './backup.js';
import {renderAll} from './nav.js';

let deferred=null;
export const canInstall=()=>!!deferred;
export const isStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}catch(e){return false;}};
export const isIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export async function promptInstall(){if(!deferred)return;const d=deferred;deferred=null;try{d.prompt();await d.userChoice;}catch(e){}}

export const notifyState=()=>typeof Notification==='undefined'?'unsupported':Notification.permission;
export async function askNotify(){try{await Notification.requestPermission();}catch(e){}}

// a thin strip under the header; one at a time per id
function strip(id,kids){
  let el=document.getElementById(id);
  if(!kids){if(el)el.remove();return;}
  if(!el){el=h('section',{class:'cover strip',id,role:'status'});document.querySelector('main').prepend(el);}
  el.replaceChildren(...kids);
}

// ----- safe updates: a new version waits until the user chooses to switch to it -----
function offerUpdate(reg){
  strip('updStrip',[h('span',null,'✨ تحديث جديد جاهز.'),
    h('div',{class:'btn-row'},h('button',{type:'button',class:'btn',id:'updNow',on:{click:()=>{if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});}}},'حدّث الآن'),
      h('button',{type:'button',class:'btn sec',on:{click:()=>strip('updStrip',null)}},'لاحقًا'))]);
}
function registerSw(){
  if(!('serviceWorker' in navigator))return;
  const ok=location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1';
  if(!ok)return;
  let reloading=false,hadController=!!navigator.serviceWorker.controller;
  // reload only for an update the user accepted (not for the very first install)
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadController){hadController=true;return;}if(reloading)return;reloading=true;save();location.reload();});
  navigator.serviceWorker.register('sw.js').then(reg=>{
    if(reg.waiting&&navigator.serviceWorker.controller)offerUpdate(reg);
    reg.addEventListener('updatefound',()=>{const nw=reg.installing;if(!nw)return;
      nw.addEventListener('statechange',()=>{if(nw.state==='installed'&&navigator.serviceWorker.controller)offerUpdate(reg);});});
    // look for a new version when the app comes back to the foreground
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{});});
  }).catch(()=>{});
}

// ----- «انتقلنا»: shown only in the single-file edition once the new address is known -----
function movedStrip(){
  if(!SINGLE||!NEW_URL)return;
  if(state.settings.movedSeen===startOfDay())return strip('movedStrip',null);
  const link=transferLink(NEW_URL),hasData=!!(state.plan||state.log.length||state.students.length);
  strip('movedStrip',[h('b',null,'📦 انتقل «رفيق حفظ القرآن» إلى عنوان جديد'),
    h('p',{style:'margin:4px 0 8px'},'العنوان الجديد يُثبَّت كتطبيق ويعمل دون إنترنت. بياناتك هنا لا تنتقل وحدها، فانقلها الآن بضغطة.'),
    h('div',{class:'bk-row'},
      hasData&&link?h('a',{class:'btn',id:'movedGo',href:link,target:'_blank',rel:'noopener noreferrer',style:'text-decoration:none'},'انقل بياناتي وافتح العنوان الجديد')
        :h('a',{class:'btn',id:'movedGo',href:NEW_URL,target:'_blank',rel:'noopener noreferrer',style:'text-decoration:none'},'افتح العنوان الجديد'),
      hasData?h('button',{type:'button',class:'btn ghost',id:'movedExport',on:{click:exportBackup}},'⬇ احفظ نسختي في ملف'):null),
    hasData&&!link?h('p',{class:'hint'},'سجلك كبير على النقل بالرابط: احفظ نسختك في ملف، ثم استعدها في العنوان الجديد من «خطتي» ← «استعادة نسخة».'):null,
    h('button',{type:'button',class:'link plain',on:{click:()=>{state.settings.movedSeen=startOfDay();renderAll();movedStrip();}}},'لاحقًا')]);
}

// ----- optional reminder while the app is open -----
let remindedDay=0;
function checkReminder(){
  const t=state.settings.remind;if(!t||notifyState()!=='granted')return;
  const now=new Date(),[hh,mm]=t.split(':').map(Number),due=new Date(now);due.setHours(hh,mm,0,0);
  const day=startOfDay();
  if(now<due||now-due>60*60000||remindedDay===day)return;
  if(state.log.some(e=>e.ts>=day)){remindedDay=day;return;}        // already recorded something today
  remindedDay=day;
  try{new Notification(T('رفيق حفظ القرآن'),{body:T('حان موعد وردك اليومي.'),tag:'rafiq-wird',lang:state.lang});}catch(e){}
}

export function initPwa(){
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;if(state.tab==='plan')renderAll();});
  window.addEventListener('appinstalled',()=>{deferred=null;toast('ثُبّت التطبيق على جهازك');if(state.tab==='plan')renderAll();});
  if(!SINGLE&&VERSION!=='dev')registerSw();   // sources opened directly have no built sw.js
  movedStrip();
  importFromHash();
  setInterval(checkReminder,30000);checkReminder();
}
