// «المصحف»: the page the hafiz memorizes from, inside the app — today's portion highlighted, with
// self-testing tools (hide, verse openings) and mistake marks. These are aids for the user's own
// self-test: the app does not listen, judge or measure anything.
import {S,PAGES,sa,g,pageStart,pageEnd,pageOf,juzOfVerse,rubOfVerse} from '../data/quran.js';
import {QURAN_FILE,QURAN_SHA256,parseQuran,splitBasmala,splitOpening,sha256Hex} from '../core/qtext.js';
import {L,T,EN,fmt,nameOf,rangeText} from '../i18n/index.js';
import {$,h,toast} from './dom.js';
import {state,save} from '../core/store.js';
import {latinDigits} from './fields.js';
import {SINGLE} from '../config.js';

// the single-file edition cannot carry the text (it would triple the file), so the mushaf lives in the app only
export const mushafAvailable=()=>!SINGLE;

let verses=null,loading=null,credit=null;
// fetched once, then kept for the session; the service worker keeps it for offline use
export function loadQuran(){
  if(verses)return Promise.resolve(verses);
  if(!loading)loading=(async()=>{
    const res=await fetch(QURAN_FILE);
    if(!res.ok)throw new Error('http '+res.status);
    const buf=await res.arrayBuffer();
    // refuse a file that is not byte-for-byte the verified one
    if(globalThis.crypto&&crypto.subtle){const sum=await sha256Hex(buf);if(sum!==QURAN_SHA256)throw new Error('checksum');}
    verses=parseQuran(new TextDecoder('utf-8').decode(buf));
    return verses;
  })().catch(e=>{loading=null;throw e;});
  return loading;
}

const view={page:1,mode:'read',marking:false,hl:[],shown:new Set(),pick:null};
const AR_DIGITS='٠١٢٣٤٥٦٧٨٩';
const ayahNo=n=>String(n).replace(/\d/g,d=>AR_DIGITS[d]);          // verse numbers are always Arabic-Indic, as in the mushaf
const inHl=gi=>view.hl.some(([a,b])=>gi>=a&&gi<=b);
const marked=gi=>view.pick?view.pick.set.has(gi):state.mistakes.some(m=>m.v===gi);

function setHint(){
  const a=pageStart(view.page),b=pageEnd(view.page),n=view.pick?[...view.pick.set].filter(v=>v>=a&&v<=b).length:state.mistakes.filter(m=>m.v>=a&&m.v<=b).length;
  const parts=[];
  if(view.pick)parts.push(view.pick.label);
  if(view.mode==='hide')parts.push(T('الآيات مخفية: سمّع من حفظك، ثم اضغط الآية لتتحقق.'));
  if(view.mode==='first')parts.push(T('يظهر أول كل آية فقط: أكملها من حفظك، ثم اضغط الآية لتتحقق.'));
  if(view.marking&&!view.pick)parts.push(T('تعليم الأخطاء يعمل: اضغط الآية التي أخطأت فيها لتعلّمها، واضغطها ثانية لإزالة العلامة.'));
  if(n)parts.push(L(`في هذه الصفحة ${n===1?'موضع واحد معلَّم':n===2?'موضعان معلَّمان':fmt(n)+' مواضع معلَّمة'}.`,`${n} marked place${n===1?'':'s'} on this page.`));
  $('mshHint').textContent=parts.join(' ');
}
function paintControls(){
  document.querySelectorAll('#mshModes [data-mode]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.mode===view.mode)));
  $('mshMark').setAttribute('aria-pressed',String(view.marking));$('mshMark').hidden=!!view.pick;
  $('mshAll').hidden=view.mode==='read';
  $('mshAll').textContent=T(view.shown.size?'أخفِ الكل':'أظهر الكل');
  $('mshPrev').disabled=view.page<=1;$('mshNext').disabled=view.page>=PAGES;
  $('mshGo').value=EN()?String(view.page):ayahNo(view.page);
  $('mshPage').dataset.size=String(state.settings.mushafSize);
  $('mshSmaller').disabled=state.settings.mushafSize<=0;$('mshBigger').disabled=state.settings.mushafSize>=2;
  setHint();
}
function ayahEl(gi,text){
  const[s,a]=sa(gi),veiled=view.mode!=='read'&&!view.shown.has(gi);
  const[head,tail]=view.mode==='first'?splitOpening(text):['',text];
  const el=h('span',{class:'ay'+(inHl(gi)?' hl':'')+(marked(gi)?' err':'')+(veiled?' veiled':''),'data-v':String(gi)});
  if(head)el.append(h('span',{class:'ay-head'},head));
  const body=h('span',{class:'ay-body'},tail);
  if(veiled)body.setAttribute('aria-hidden','true');
  el.append(h('span',{class:'ay-veil'},body));     // the wrapper draws the dotted line while the words themselves are not rendered
  const interactive=view.mode!=='read'||view.marking;
  if(interactive){
    el.setAttribute('role','button');el.tabIndex=0;
    // a visible verse is named by its own words; a hidden one needs a spoken name (which still begins with
    // whatever part of it is on screen)
    if(veiled)el.setAttribute('aria-label',view.mode==='first'?head+' — '+L(`بقية الآية ${fmt(a)} مخفية: اضغط لإظهارها`,`rest of verse ${a} is hidden: press to show`):L(`الآية ${fmt(a)}، مخفية: اضغط لإظهارها`,`Verse ${a}, hidden: press to show`));
    else if(view.marking)el.setAttribute('aria-pressed',String(marked(gi)));
  }
  // the verse-end sign with its number, as in the mushaf
  return[el,h('span',{class:'ay-n'},'\u00A0\u06DD'+ayahNo(a)+' ')];   // no-break space: the sign never starts a line alone
}
function paintPage(){
  const box=$('mshPage');box.replaceChildren();
  const a=pageStart(view.page),b=pageEnd(view.page),[s1]=sa(a),[s2]=sa(b);
  $('mshTitle').textContent=L('صفحة ','Page ')+fmt(view.page)+' · '+(s1===s2?L('سورة ','')+nameOf(s1):nameOf(s1)+' – '+nameOf(s2));
  $('mshLoc').textContent=L(`الجزء ${fmt(juzOfVerse(a))} · الحزب ${fmt(Math.ceil(rubOfVerse(a)/4))}`,`Juz ${juzOfVerse(a)} · Hizb ${Math.ceil(rubOfVerse(a)/4)}`)+(view.hl.some(([x,y])=>x<=b&&y>=a)?' · '+T('ورد اليوم مظلَّل'):'');
  if(!verses){box.append(h('p',{class:'msh-wait',role:'status'},'جارٍ تحميل نص المصحف…'));paintControls();return;}
  let para=null;
  for(let gi=a;gi<=b;gi++){
    const[s,n]=sa(gi);let text=verses[gi];
    if(n===1){
      box.append(h('h3',{class:'msh-surah'},'سورة '+S[s-1].name));
      const[bsm,rest]=splitBasmala(s,n,text);
      if(bsm){box.append(h('p',{class:'msh-bsm'},bsm));text=rest;}
      para=null;
    }
    if(!para){para=h('p',{class:'msh-text'});box.append(para);}
    para.append(...ayahEl(gi,text));
  }
  if(credit)box.append(credit);     // the source line sits at the foot of every page
  paintControls();
}
function go(p){
  p=Math.min(PAGES,Math.max(1,p|0));
  if(p!==view.page){view.page=p;view.shown=new Set();}
  if(!view.pick){state.mushafPage=view.page;save();}
  paintPage();$('mshPage').scrollTop=0;
}
function tapAyah(el){
  const gi=Number(el.dataset.v);
  if(view.mode!=='read'&&!view.shown.has(gi)){view.shown.add(gi);paintPage();focusAyah(gi);return;}
  if(view.pick){const s=view.pick.set;s.has(gi)?s.delete(gi):s.add(gi);paintPage();focusAyah(gi);return;}
  if(view.marking){
    const prev=state.mistakes.slice(),on=marked(gi);
    state.mistakes=on?state.mistakes.filter(m=>m.v!==gi):[{v:gi,at:Date.now()},...state.mistakes].slice(0,3000);
    save();paintPage();focusAyah(gi);
    const[s,n]=sa(gi);
    toast(on?L(`أُزيلت العلامة عن ${nameOf(s)} ${fmt(n)}`,`Mark removed from ${nameOf(s)} ${n}`):L(`عُلِّمت ${nameOf(s)} ${fmt(n)} موضعَ خطأ`,`${nameOf(s)} ${n} marked as a mistake`),()=>{state.mistakes=prev;save();paintPage();});
    return;
  }
  if(view.mode!=='read'){view.shown.delete(gi);paintPage();focusAyah(gi);}
}
function focusAyah(gi){const el=document.querySelector(`#mshPage .ay[data-v="${gi}"]`);if(el&&el.tabIndex===0)el.focus({preventScroll:true});}

// open at a page, optionally highlighting verse ranges [[a,b],…] (today's portion)
export function openMushaf({page,ranges,pick}={}){
  view.hl=ranges||[];view.pick=pick||null;
  view.page=Math.min(PAGES,Math.max(1,page||(view.hl.length?pageOf(view.hl[0][0]):state.mushafPage||1)));
  view.mode='read';view.marking=!!view.pick;view.shown=new Set();
  if(!view.pick)state.mushafPage=view.page;
  const d=$('mshDlg');
  paintPage();
  if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
  $('mshPage').focus();
  loadQuran().then(()=>{if(d.open)paintPage();},e=>{
    if(!d.open)return;
    $('mshPage').replaceChildren(h('p',{class:'msh-wait',role:'alert'},T(e&&e.message==='checksum'?'ملف نص المصحف لا يطابق النسخة الموثّقة، فلن يُعرض. أعد تحميل التطبيق.':navigator.onLine===false?'نص المصحف لم يُحمَّل بعد على هذا الجهاز، ولا يوجد اتصال الآن. يحتاج اتصالًا في المرة الأولى فقط.':'تعذّر تحميل نص المصحف. حاول مرة أخرى.')),
      h('button',{type:'button',class:'btn ghost',on:{click:()=>openMushaf({page:view.page,ranges:view.hl,pick:view.pick})}},'إعادة المحاولة'));
  });
}
// the button offered on «اليوم» for a task's verse ranges
export function mushafButton(ranges,label='📖 افتح في المصحف'){
  if(!mushafAvailable())return null;
  return h('button',{type:'button',class:'btn ghost msh-open',style:'width:100%',on:{click:()=>openMushaf({ranges})}},label);
}

// event wiring, run once from main.js
export function init(){
  const gm=$('guideMushaf');if(gm)gm.hidden=!mushafAvailable();
  const d=$('mshDlg');if(!d)return;
  credit=$('mshCredit');
  $('mshClose').addEventListener('click',()=>d.close());
  d.addEventListener('close',()=>{const p=view.pick;view.pick=null;if(p&&p.onClose)p.onClose();});
  $('mshPrev').addEventListener('click',()=>go(view.page-1));
  $('mshNext').addEventListener('click',()=>go(view.page+1));
  document.querySelectorAll('#mshModes [data-mode]').forEach(b=>b.addEventListener('click',()=>{view.mode=b.dataset.mode;view.shown=new Set();paintPage();}));
  $('mshMark').addEventListener('click',()=>{view.marking=!view.marking;paintPage();});
  $('mshAll').addEventListener('click',()=>{
    if(view.shown.size)view.shown=new Set();else for(let gi=pageStart(view.page);gi<=pageEnd(view.page);gi++)view.shown.add(gi);
    paintPage();});
  const size=d=>{state.settings.mushafSize=Math.min(2,Math.max(0,state.settings.mushafSize+d));save();paintControls();};
  $('mshSmaller').addEventListener('click',()=>size(-1));$('mshBigger').addEventListener('click',()=>size(1));
  const jump=()=>{const n=parseInt(latinDigits($('mshGo').value),10);if(Number.isInteger(n)&&n>=1&&n<=PAGES)go(n);else paintControls();};
  $('mshGo').addEventListener('change',jump);
  $('mshGo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();jump();}});
  const page=$('mshPage');
  page.addEventListener('click',e=>{const el=e.target.closest('.ay[role="button"]');if(el)tapAyah(el);});
  page.addEventListener('keydown',e=>{
    const el=e.target.closest&&e.target.closest('.ay[role="button"]');
    if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();tapAyah(el);return;}
    // a mushaf opens right to left: the next page is to the left
    if(e.target===page&&e.key==='ArrowLeft'){e.preventDefault();go(view.page+1);}
    if(e.target===page&&e.key==='ArrowRight'){e.preventDefault();go(view.page-1);}
  });
  // swipe like turning a page: dragging to the right brings the next page
  let x0=null,y0=0;
  page.addEventListener('touchstart',e=>{x0=e.touches.length===1?e.touches[0].clientX:null;y0=e.touches[0].clientY;},{passive:true});
  page.addEventListener('touchend',e=>{
    if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(dy))go(view.page+(dx>0?1:-1));
  },{passive:true});
}
