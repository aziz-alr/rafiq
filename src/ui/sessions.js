// «سجل التسميع»: what the teacher heard from each student — the passage, where the mistakes were, a note —
// and from it a note for the student (whose mushaf then shows those places) and a short weekly report
// for the parent. The judgment recorded here is the teacher's own; the app assesses nothing.
import {S,g,sa,pageOf} from '../data/quran.js';
import {L,T,EN,LOC,fmt,nameOf,rangeText,relDay} from '../i18n/index.js';
import {DAY,startOfDay} from '../core/time.js';
import {cleanText} from '../core/sanitize.js';
import {toCode,NP} from '../core/codes.js';
import {$,h,toast} from './dom.js';
import {state,save} from '../core/store.js';
import {renderAll} from './nav.js';
import {latinDigits} from './fields.js';
import {openCode,shareText} from './halaqa.js';
import {openMushaf,mushafAvailable} from './mushaf.js';
import {SITE_URL} from '../config.js';

const RES=[[3,'متقن'],[2,'متوسط'],[1,'ضعيف']];
export const resText=r=>T((RES.find(x=>x[0]===r)||[0,''])[1]);
// «الملك ٣، ٧ · القلم ٢»
export function marksText(marks){
  const by=new Map();for(const v of marks){const[s,a]=sa(v);if(!by.has(s))by.set(s,[]);by.get(s).push(a);}
  return[...by].map(([s,as])=>nameOf(s)+' '+as.map(a=>fmt(a)).join(L('، ',', '))).join(' · ');
}
const student=sid=>state.students.find(x=>x.report.sid===sid);

let draft=null;
export function openSession(r){
  draft={sid:r.sid,name:r.name,t:'n',surah:67,from:'1',to:'',res:0,note:'',marks:new Set(),err:''};
  const last=(student(r.sid)||{}).sessions;
  if(last&&last.length){const[s,a]=sa(last[0].b);if(a<S[s-1].verses){draft.surah=s;draft.from=String(a+1);}else if(s<114){draft.surah=s+1;}}   // continue where the last session ended
  else if(r.next){const[s,a]=sa(r.next.a);draft.surah=s;draft.from=String(a);}
  $('sesTitle').textContent=L('🎧 تسميع ','🎧 Listening: ')+r.name;
  render();
  const d=$('sesDlg');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
}
const num=v=>{const n=parseInt(latinDigits(v),10);return Number.isInteger(n)?n:NaN;};
// the verse range typed so far, or null with a message
function rangeOf(){
  const n=S[draft.surah-1].verses,f=num(draft.from),t=draft.to===''?f:num(draft.to);
  if(!(f>=1&&f<=n)||!(t>=1&&t<=n))return{err:L(`أدخل رقمَي آيتين من ١ إلى ${fmt(n)}`,`Enter verse numbers from 1 to ${n}`)};
  if(t<f)return{err:'يجب أن تكون آية النهاية بعد آية البداية أو مساوية لها.'};
  return{a:g(draft.surah,f),b:g(draft.surah,t)};
}
function render(){
  const d=draft,box=$('sesBody'),rg=rangeOf();
  if(!rg.err)for(const v of[...d.marks])if(v<rg.a||v>rg.b)d.marks.delete(v);
  const seg=(label,items,cur,pick)=>{const id='ses'+label.length+items.length;return h('div',null,h('span',{class:'lbl',id},label),h('div',{class:'opts',role:'radiogroup','aria-labelledby':id},items.map(([v,t])=>h('button',{type:'button',class:'opt',role:'radio','aria-checked':String(cur===v),on:{click:()=>{pick(v);render();}}},t))));};
  const sel=h('select',{id:'sesSurah',class:'field'},S.map(s=>{const o=h('option',{value:String(s.id)},`${fmt(s.id)}. ${nameOf(s.id)}`);if(s.id===d.surah)o.selected=true;return o;}));
  sel.addEventListener('change',()=>{d.surah=parseInt(sel.value,10)||1;d.from='1';d.to='';d.marks.clear();render();});
  const inp=(id,label,key)=>{const i=h('input',{id,class:'field',type:'text',inputmode:'numeric',autocomplete:'off'});i.value=d[key];i.addEventListener('change',()=>{d[key]=i.value.trim();render();});return h('div',null,h('label',{for:id},label),i);};
  const note=h('textarea',{id:'sesNote',class:'field',rows:'3',maxlength:'300'});note.value=d.note;note.addEventListener('input',()=>{d.note=note.value;});
  const add=h('input',{id:'sesAdd',class:'field',type:'text',inputmode:'numeric',autocomplete:'off',style:'max-width:7em'});
  const addMark=()=>{const r=rangeOf(),n=num(add.value);if(r.err)return;const v=g(d.surah,n);if(!(v>=r.a&&v<=r.b)){toast('رقم الآية خارج المقطع المسموع',null,true);return;}d.marks.add(v);render();$('sesAdd').focus();};
  add.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addMark();}});
  const marks=[...d.marks].sort((x,y)=>x-y);
  box.replaceChildren(
    seg('ما الذي سمّعه؟',[['n','حفظ جديد'],['r','مراجعة']],d.t,v=>{d.t=v;}),
    h('div',null,h('label',{for:'sesSurah'},'السورة'),sel),
    h('div',{class:'two'},inp('sesFrom','من آية','from'),inp('sesTo','إلى آية','to')),
    rg.err?h('p',{class:'err',role:'alert',id:'sesErr'},rg.err):h('p',{class:'cover',style:'margin:0'},rangeText(rg.a,rg.b)+L(' · ص ',' · p. ')+fmt(pageOf(rg.a))),
    h('div',null,h('span',{class:'lbl',id:'sesMarksL'},'مواضع الخطأ (اختياري)'),
      h('div',{class:'ses-marks',role:'group','aria-labelledby':'sesMarksL'},
        marks.map(v=>h('button',{type:'button',class:'chip','aria-label':L('أزل الآية ','Remove verse ')+fmt(sa(v)[1]),on:{click:()=>{d.marks.delete(v);render();}}},fmt(sa(v)[1])+' ✕')),
        marks.length?null:h('span',{class:'small muted'},'لا شيء معلَّم')),
      h('div',{style:'display:flex;gap:8px;align-items:end;flex-wrap:wrap;margin-top:8px'},
        h('div',null,h('label',{for:'sesAdd'},'رقم الآية'),add),
        h('button',{type:'button',class:'btn ghost',style:'width:auto',on:{click:addMark}},'أضف'),
        mushafAvailable()&&!rg.err?h('button',{type:'button',class:'btn ghost',id:'sesPick',style:'width:auto;flex:1 1 auto',on:{click:()=>openMushaf({page:pageOf(rg.a),ranges:[[rg.a,rg.b]],
          pick:{set:d.marks,label:L(`أخطاء ${d.name}: اضغط الآية التي أخطأ فيها، واضغطها ثانية لإزالتها.`,`${d.name}'s mistakes: press a verse they got wrong; press again to remove.`),onClose:render}})}},'📖 علّمها في المصحف'):null)),
    seg('تقدير المعلم (اختياري)',[...RES,[0,'بلا تقدير']],d.res,v=>{d.res=v;}),
    h('div',null,h('label',{for:'sesNote'},'ملاحظة (اختياري)'),note),
    h('button',{type:'button',class:'btn',id:'sesSave',on:{click:saveSession}},'احفظ في سجل التسميع'),
    h('button',{type:'button',class:'link plain',on:{click:()=>$('sesDlg').close()}},'إلغاء'));
}
function saveSession(){
  const d=draft,rg=rangeOf(),st=student(d.sid);
  if(rg.err||!st){render();const e=$('sesErr');if(e)e.scrollIntoView({block:'center'});return;}
  const at=Date.now(),ses={id:at,at,t:d.t,a:rg.a,b:rg.b,res:d.res,marks:[...d.marks].filter(v=>v>=rg.a&&v<=rg.b).sort((x,y)=>x-y),note:cleanText(d.note,300)};
  const prev=(st.sessions||[]).slice();
  st.sessions=[ses,...prev].slice(0,300);
  openSes.add(d.sid);
  $('sesDlg').close();draft=null;renderAll();
  toast(L(`حُفظ تسميع ${st.report.name}`,`${st.report.name}'s session saved`),()=>{st.sessions=prev;renderAll();});
}
// ----- shown on the student's card -----
const openSes=new Set();
function sessionLine(s,x){
  const prev=()=>(s.sessions||[]).slice();
  return h('li',null,
    h('div',null,h('b',null,relDay(x.at)+' · '+T(x.t==='r'?'مراجعة':'حفظ جديد')+': '),rangeText(x.a,x.b),x.res?' · '+resText(x.res):''),
    x.marks.length?h('div',null,T('مواضع الخطأ: ')+marksText(x.marks)):null,
    x.note?h('div',{class:'muted'},'«'+x.note+'»'):null,
    h('div',{class:'ses-acts'},
      h('button',{type:'button',class:'link',on:{click:()=>sessionNote(s,x)}},'✉️ أرسلها للطالب'),
      h('button',{type:'button',class:'link danger',on:{click:()=>{const p=prev();s.sessions=p.filter(y=>y.id!==x.id);renderAll();toast('حُذف التسميع من السجل',()=>{s.sessions=p;renderAll();});}}},'حذف')));
}
export function sessionsBlock(s){
  const list=s.sessions||[];if(!list.length)return null;
  const sid=s.report.sid,open=openSes.has(sid);
  return h('div',{class:'stu-ses'},
    h('button',{type:'button',class:'link','aria-expanded':String(open),on:{click:()=>{open?openSes.delete(sid):openSes.add(sid);renderAll();}}},L(`🎧 سجل التسميع (${fmt(list.length)})`,`🎧 Listening log (${list.length})`)+(open?' ▴':' ▾')),
    open?h('ul',{class:'ses-list'},list.slice(0,10).map(x=>sessionLine(s,x)),list.length>10?h('li',{class:'muted'},L(`و${fmt(list.length-10)} أقدم محفوظة في النسخة الاحتياطية`,`and ${list.length-10} older ones kept in the backup`)):null):null);
}
// a note for the student built from one session; the marked places travel with it
export async function sessionNote(s,x){
  const r=s.report,parts=[T(x.t==='r'?'مراجعة':'حفظ جديد')+': '+rangeText(x.a,x.b)+(x.res?' — '+resText(x.res):''),x.marks.length?T('راجع هذه المواضع: ')+marksText(x.marks):'',x.note].filter(Boolean);
  const text=cleanText(parts.join(L('. ','. ')),300),at=Date.now();
  const obj={app:'rafiq-hifz',kind:'note',from:state.profile.name,halaqa:state.profile.halaqa,to:{sid:r.sid,name:r.name},text,at,marks:x.marks};
  s.note={text,at};save();
  const msg=L(`✉️ ملاحظة من ${state.profile.name||'المعلم'} إلى ${r.name}\n«${text}»\nللطالب: افتح الموقع ${SITE_URL} ثم «خطتي» ← «📥 استيراد من المعلم» والصق هذه الرسالة.\n${toCode(NP,obj)}`,
    `✉️ Note from ${state.profile.name||'the teacher'} to ${r.name}\n“${text}”\nStudent: open ${SITE_URL}, then “My Plan” → “📥 Import from my teacher”, and paste this message.\n${toCode(NP,obj)}`);
  openCode({title:'✉️ رسالة الملاحظة',hint:'أرسلها للطالب، أو اعرضها له رمز QR. مواضع الخطأ ستظهر معلَّمة في مصحفه.',text:msg,readonly:true,actions:await shareText(msg,'note.txt')});
  renderAll();
}
// ----- a short weekly report for the parent: plain words, nothing to decode -----
export function parentReportText(s,now=Date.now()){
  const r=s.report,from=startOfDay(now)-6*DAY,week=(s.sessions||[]).filter(x=>x.at>=from).sort((x,y)=>x.at-y.at);
  const df=new Intl.DateTimeFormat(LOC(),{weekday:'long',day:'numeric',month:'long'}),day=ts=>df.format(new Date(ts));
  const lines=[L(`📖 تقرير أسبوعي — ${r.name}`,`📖 Weekly report — ${r.name}`)+(state.profile.halaqa?' · '+state.profile.halaqa:''),
    L(`📅 من ${day(from)} إلى ${day(now)}`,`📅 ${day(from)} to ${day(now)}`),''];
  if(week.length){
    lines.push(L(`🎧 سمّع عند المعلم ${week.length===1?'مرة واحدة':week.length===2?'مرتين':fmt(week.length)+' مرات'}:`,`🎧 Recited to the teacher ${week.length} time${week.length===1?'':'s'}:`));
    for(const x of week){
      lines.push('• '+day(x.at)+L('، ',', ')+T(x.t==='r'?'مراجعة':'حفظ جديد')+': '+rangeText(x.a,x.b)+(x.res?' — '+resText(x.res):''));
      if(x.marks.length)lines.push('   '+T('مواضع يراجعها: ')+marksText(x.marks));
      if(x.note)lines.push('   '+T('ملاحظة المعلم: ')+x.note);
    }
  }else lines.push(T('🎧 لم يُسجَّل له تسميع عند المعلم هذا الأسبوع.'));
  if(r.at&&r.at>=from){
    const n=r.days.filter(d=>d.n.length).length,rv=r.days.filter(d=>d.r.length).length;
    lines.push('',L(`📈 من تقريره هو (${relDay(r.at)}): حفظ في ${fmt(n)} من آخر ٧ أيام، وراجع في ${fmt(rv)}.`,`📈 From the student's own report (${relDay(r.at)}): memorized on ${n} of the last 7 days, reviewed on ${rv}.`));
  }
  lines.push('',L('— ','— ')+(state.profile.name||T('المعلم')));
  return lines.join('\n');
}
export async function parentReport(s){
  const text=parentReportText(s);
  openCode({title:L('👪 تقرير ولي الأمر — ','👪 Parent report — ')+s.report.name,hint:'تقرير مختصر من سجل التسميع لآخر ٧ أيام. راجعه ثم أرسله لولي الأمر.',text,readonly:true,actions:await shareText(text,'weekly-report.txt')});
}
export function init(){
  const d=$('sesDlg');if(!d)return;
  $('sesClose').addEventListener('click',()=>d.close());
}
