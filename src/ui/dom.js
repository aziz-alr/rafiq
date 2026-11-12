import {L, T} from '../i18n/index.js';
import {ui} from './state.js';

export const $=id=>document.getElementById(id);
// ---------- DOM helper (text only, never HTML strings) ----------
export function h(tag,props,...kids){
  const el=document.createElement(tag);
  for(const[k,v]of Object.entries(props||{})){if(k==='on')for(const[e,f]of Object.entries(v))el.addEventListener(e,f);else el.setAttribute(k,(k==='aria-label'||k==='title'||k==='placeholder')?T(v):v);}
  el.append(...kids.flat(Infinity).filter(k=>k!=null&&k!==false).map(k=>k instanceof Node?k:document.createTextNode(T(String(k)))));
  return el;
}
export const ICON={
  new:'M12 5v14M5 12h14',
  recent:'M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4',
  old:'M4 6.5C6 5.5 9 5.5 12 7c3-1.5 6-1.5 8-.5V19c-2-1-5-1-8 .5-3-1.5-6-1.5-8-.5z'
};
export const icon=k=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','2');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',ICON[k]);s.append(p);return s;};
// ---------- toast & confirm ----------
export let tt;
export let pendingUndo=null;
// err=true: problem the user must read (stays 6s, red); undo: offers «تراجع» for 6s
export function toast(msg,undo,err){
  const el=$('toast'),b=$('toastUndo');
  // a modal dialog covers the rest of the page, so the message (and its «تراجع») must live inside it
  const host=document.querySelector('dialog[open]')||document.body;if(el.parentNode!==host)host.append(el);
  $('toastMsg').textContent=(undo?'✓ ':'')+T(msg)+(undo?T(' · تلقائيًا'):'');pendingUndo=undo||null;b.hidden=!undo;
  el.classList.toggle('err',!!err);el.setAttribute('role',err?'alert':'status');
  el.classList.add('show');clearTimeout(tt);
  tt=setTimeout(()=>{el.classList.remove('show');pendingUndo=null;b.hidden=true;},undo||err?6000:3000);
  return b;
}
export function askConfirm(msg,okLabel){
  const d=$('confirmDlg');
  if(typeof d.showModal!=='function')return Promise.resolve(window.confirm(T(msg)));
  $('dlgText').textContent=T(msg);$('dlgOk').textContent=T(okLabel);$('dlgCancel').textContent=L('إلغاء','Cancel');
  return new Promise(res=>{
    const done=v=>{d.removeEventListener('close',onClose);if(d.open)d.close();res(v);};
    const onClose=()=>done(false);
    $('dlgOk').onclick=()=>done(true);$('dlgCancel').onclick=()=>done(false);
    d.onclick=e=>{if(e.target===d)done(false);};
    d.addEventListener('close',onClose);d.showModal();
  });
}
export const locked=()=>{if(Date.now()<ui.lockUntil)return true;ui.lockUntil=Date.now()+700;return false;};

// event wiring, run once from main.js after the page is parsed
export function init(){
  $('toastUndo').addEventListener('click',()=>{const f=pendingUndo;pendingUndo=null;if(f)f();});
}
