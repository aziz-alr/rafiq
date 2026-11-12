import {LANG, setLangCode, EN, L, T} from '../i18n/index.js';
import {$} from './dom.js';
import {fillSurahs} from './log.js';
import {state} from '../core/store.js';

// ---------- language switching ----------
export const STATIC=[];
export function collectStatic(){
  const AR=/[\u0600-\u06FF]/;
  const skip=n=>n.closest&&n.closest('[lang="ar"]:not(html),#todayBody,#planBody,#halaqaBody,#logBody,#cover,select,script,style');
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=w.nextNode();n;n=w.nextNode()){if(AR.test(n.nodeValue)&&!skip(n.parentElement))STATIC.push({n,ar:n.nodeValue});}
  document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(el=>{if(skip(el))return;['aria-label','title','placeholder'].forEach(a=>{const v=el.getAttribute(a);if(v&&AR.test(v))STATIC.push({el,a,ar:v});});});
}
export function applyStatic(){
  for(const s of STATIC){
    const tr=x=>{const k=x.trim();const v=T(k);return v===k?x:x.replace(k,v);};
    if(s.n)s.n.nodeValue=EN()?tr(s.ar):s.ar;else s.el.setAttribute(s.a,EN()?tr(s.ar):s.ar);
  }
}
export function setLang(l){
  state.lang=l==='en'?'en':'ar';setLangCode(state.lang);
  const root=document.documentElement;root.lang=LANG;root.dir=EN()?'ltr':'rtl';
  document.title=L('رفيق حفظ القرآن','Quran Hifz Companion');
  const b=$('langBtn');b.textContent=EN()?'عربي':'EN';b.lang=EN()?'ar':'en';b.setAttribute('aria-label',EN()?'عربي — التبديل إلى العربية':'EN — Switch to English');
  applyStatic();fillSurahs();
  document.querySelectorAll('#recReciter option,#recPer option,#recGap option,#recRate option,#recDlScope option').forEach(o=>{o.dataset.ar=o.dataset.ar||o.textContent;o.textContent=T(o.dataset.ar);});
  $('logBody').dataset.sig='';
}

// event wiring, run once from main.js after the page is parsed
export function init(){
  collectStatic();
}
