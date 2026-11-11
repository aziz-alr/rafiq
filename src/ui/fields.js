import {T} from '../i18n/index.js';
import {$} from './dom.js';

export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// ---------- digits & validation ----------
export const latinDigits=s=>String(s??'').replace(/[\u0660-\u0669]/g,d=>d.charCodeAt(0)-0x660).replace(/[\u06F0-\u06F9]/g,d=>d.charCodeAt(0)-0x6F0).trim();
export const INT_RE=/^(\d+|\d{1,3}([,\u066C\u060C]\d{3})+)$/;
export function readField(el){
  const raw=latinDigits(el.value);
  if(raw==='')return{ok:true,v:NaN,empty:true};
  if(!INT_RE.test(raw))return{ok:false,v:NaN};
  const v=parseInt(raw.replace(/[,\u066C\u060C]/g,''),10);
  return{ok:Number.isFinite(v),v};
}
export function checkField(el,commit,strict){
  const r=readField(el),err=$('err-'+el.id);
  const missing=r.empty&&strict&&!!el.dataset.req;
  if(r.ok&&!missing){if(commit&&Number.isFinite(r.v))el._last=r.v;el.removeAttribute('aria-invalid');err.hidden=true;err.textContent='';return true;}
  el.setAttribute('aria-invalid','true');
  err.textContent=T(missing?'هذا الحقل مطلوب، أدخل رقمًا':'أدخل أرقامًا فقط، مثل ١٢ أو 12، دون حروف أو رموز');
  err.hidden=false;return false;
}
export const intOf=el=>{const r=readField(el);if(r.empty)return el._last??NaN;return r.ok?r.v:(el._last??NaN);};
export const hasIndic=s=>/[\u0660-\u0669\u06F0-\u06F9]/.test(s);
export function setNum(el,v){const s=String(v);el.value=hasIndic(el.value)?s.replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]):s;checkField(el,true);}
