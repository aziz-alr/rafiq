import {canShowQr, showQr, canScan, scanQr} from './qr.js';
import {openSession, sessionsBlock, parentReport} from './sessions.js';
import {cleanMistakes} from '../core/sanitize.js';
import {runs} from '../core/review.js';
import {SITE_URL} from '../config.js';
import {EN, L, LOC, T, fmt, pct, unit, cnt, verses, pages, perWeek, pagesRange, saText, rangeText, reviewText, scopeText, goalText, amountText, DAY_FMT, relDay} from '../i18n/index.js';
import {dayGap, DAY, startOfDay} from '../core/time.js';
import {$, h, toast, askConfirm} from './dom.js';
import {isInt, cleanPlan, cleanText, randId, cleanReport} from '../core/sanitize.js';
import {memo, nextNew, mergeRanges, cycleStats, goalStats, streakInfo} from '../core/plan.js';
import {updateBack, showTab, renderAll} from './nav.js';
import {todayTotals} from './today.js';
import {planFor} from './plan.js';
import {getDownloads} from './backup.js';
import {RP, PP, NP, toCode, findCodes, fromCode} from '../core/codes.js';
import {state, save} from '../core/store.js';
import {ui} from './state.js';

export function buildReport(){
  const p=state.plan,m=memo(),t0=startOfDay(),days=[];
  for(let i=0;i<7;i++){const d0=t0-i*DAY,inDay=e=>e.ts>=d0&&e.ts<d0+DAY;
    days.push({d:d0,n:mergeRanges(state.log.filter(e=>e.t==='n'&&inDay(e))),r:mergeRanges(state.log.filter(e=>e.t==='r'&&inDay(e)))});}
  const nx=p?nextNew(p,m):null;
  return{app:'rafiq-hifz',kind:'report',sid:state.sid,name:state.profile.name,halaqa:state.profile.halaqa,at:Date.now(),
    goal:p?p.goal:null,dir:p?p.dir:null,unit:p?p.unit:null,amount:p?p.amount:null,mode:p?p.mode:null,prior:p?p.prior:[],revPtr:state.revPtr,
    ratio:p?Math.round((p.mode==='review'?cycleStats(p,m):goalStats(p,m)).ratio*1000)/1000:null,
    next:nx?{a:nx.a,b:nx.b}:null,streak:streakInfo().n,last:state.log.length?Math.max(...state.log.map(e=>e.ts)):0,days};
}
export let codeFileHandler=null;
export function openCode({title,hint,text,readonly,actions,fileHandler}){
  const d=$('codeDlg'),ta=$('codeText');
  $('codeTitle').textContent=T(title);$('codeHint').textContent=T(hint||'');
  ta.removeAttribute('maxlength');ta.value=text||'';ta.readOnly=!!readonly;ta.placeholder=readonly?'':T('الصق الرسالة أو الرمز هنا');
  const err=$('err-codeText');err.hidden=true;ta.removeAttribute('aria-invalid');
  codeFileHandler=fileHandler||null;
  $('codeActions').replaceChildren(...actions.map(a=>a.href?h('a',{class:'btn',href:a.href,target:'_blank',rel:'noopener noreferrer',style:'text-decoration:none'},a.label):h('button',{type:'button',class:'btn'+(a.ghost?' ghost':'')+(a.wide?' wide':''),on:{click:a.onClick}},a.label)));
  $('codeText').readOnly&&$('codeText').addEventListener('focus',()=>$('codeText').select(),{once:true});
  if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');updateBack();
  if(!readonly)ta.focus();
}
export function codeError(msg){const err=$('err-codeText');err.textContent=T(msg);err.hidden=false;$('codeText').setAttribute('aria-invalid','true');$('codeText').focus();}
// Copy that also works where the Clipboard API is blocked (sandboxed frames): legacy execCommand on a selection
export function copyText(text){
  return new Promise(res=>{
    const legacy=()=>{let ok=false;try{const ta=$('codeText');ta.focus();ta.select();ta.setSelectionRange(0,ta.value.length);ok=document.execCommand('copy');}catch(_){ok=false;}res(ok);};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(()=>res(true),legacy);else legacy();
  });
}
export async function shareText(text,filename){
  const acts=[];
  // a real link (not window.open): opening WhatsApp is a user-initiated navigation
  acts.push({label:'واتساب',href:'https://wa.me/?text='+encodeURIComponent(text)});
  acts.push({label:'⧉ نسخ',onClick:async()=>{
    if(await copyText(text))toast('نُسخت الرسالة');
    else{const ta=$('codeText');ta.focus();ta.select();toast('اضغط مطولًا على النص المحدّد ثم «نسخ»',null,true);}}});
  if(navigator.share)acts.push({label:'↗ مشاركة',onClick:async()=>{try{await navigator.share({text});}catch(e){if(e&&e.name!=='AbortError')toast('تعذّرت المشاركة هنا؛ استخدم «نسخ» أو «حفظ كملف»',null,true);}}});
  if(canShowQr(text))acts.push({label:'▦ رمز QR',onClick:()=>showQr(text)});
  acts.push({label:'⬇ حفظ كملف',ghost:true,onClick:async()=>{
    const dl=await getDownloads();
    if(dl){try{await dl.save({filename,data:text});toast('حُفظ الملف — أرسله من تطبيق الملفات');}catch(e){toast('لم يُحفظ الملف',null,true);}return;}
    const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));const a=h('a',{href:url,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}});
  return acts;
}
export async function sendReport(){
  if(!state.profile.name){toast('اكتب اسمك أولًا في «طريقة الاستخدام»',null,true);showTab('plan');setTimeout(()=>{const i=$('pfName');if(i)i.focus();},50);return;}
  const r=buildReport(),tt=todayTotals(),p=state.plan,d=new Date();
  const week=r.days.filter(x=>x.n.length).length,weekR=r.days.filter(x=>x.r.length).length;
  const rng=list=>list.map(([a,b])=>rangeText(a,b)).join(L('، ',', '));
  const revParts=[tt.recentRanges.length?rng(tt.recentRanges):'',tt.revPages?runs(tt.pageRev.flatMap(e=>{const l=[];for(let q=e.pf;q<=e.pt;q++)l.push(q);return l;})).map(([a,b])=>pagesRange(a,b)).join(L('، ',', '))+' ('+pages(tt.revPages)+')':''].filter(Boolean).join(' + ');
  const lines=[
    L(`📖 *تقرير ${r.name}*`,`📖 *${r.name}'s report*`)+(r.halaqa?' · '+r.halaqa:''),
    '📅 '+d.toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'long'}),
    '',
    p&&p.mode!=='review'?(tt.newVerses?L('✅ الحفظ: ','✅ Memorized: ')+rng(tt.newRanges)+' ('+verses(tt.newVerses)+')':L('⬜ الحفظ: لم يُسجَّل اليوم','⬜ Memorization: not recorded today')):null,
    revParts?L('✅ المراجعة: ','✅ Reviewed: ')+revParts:L('⬜ المراجعة: لم تُسجَّل اليوم','⬜ Review: not recorded today'),
    state.weak.length?L(`⚑ مواضع تحتاج تثبيتًا: ${fmt(state.weak.length)}`,`⚑ Places needing consolidation: ${state.weak.length}`):null,
    '',
    (p&&p.mode==='review'?L(`📈 آخر ٧ أيام: أيام المراجعة ${fmt(weekR)} من ٧`,`📈 Last 7 days: reviewed on ${weekR} of 7 days`):L(`📈 آخر ٧ أيام: أيام الحفظ ${fmt(week)} من ٧ · أيام المراجعة ${fmt(weekR)} من ٧`,`📈 Last 7 days: memorized on ${week} of 7 · reviewed on ${weekR} of 7 days`)),
    (p&&p.mode==='review'?L('🎯 دورة المراجعة عند صفحة ','🎯 Review cycle at page ')+fmt(r.revPtr):r.next?L('🎯 التالي: ','🎯 Next: ')+saText(r.next.a)+(r.ratio!=null?L(' · أنجز ',' · ')+pct(r.ratio*100)+L(' من هدفه',' of goal'):''):null)+(r.streak&&state.settings.streak?' · 🔥 '+fmt(r.streak):''),
    '',
    L('للمعلم: انسخ الرسالة كاملة والصقها في «حلقتي» ← «📥 إضافة تقرير طالب»','Teacher: copy this whole message and paste it in “My Halaqa” → “📥 Add a student report”'),
    SITE_URL,
    toCode(RP,r)
  ];
  const text=lines.filter(x=>x!==null).join('\n');
  openCode({title:'📤 تقريري للمعلم',hint:'يحتوي اسمك وتقدّمك في آخر ٧ أيام فقط، ويصل لمن ترسله له.',text,readonly:true,actions:await shareText(text,`report-${r.sid}.txt`)});
}
export async function sendPlanCode(pl,who){
  const obj={app:'rafiq-hifz',kind:'plan',from:state.profile.name,halaqa:state.profile.halaqa,plan:pl};
  const text=EN()?`📋 ${pl.mode==='review'?'Consolidation plan':'Memorization plan'} from ${state.profile.name||'the teacher'}${state.profile.halaqa?' — '+state.profile.halaqa:''}\n${pl.mode==='review'?'Consolidating '+scopeText(pl)+' · '+reviewText(pl.review)+' daily':goalText(pl.goal)+' · '+amountText(pl)} · ${perWeek(pl.days)}\nStudent: open ${SITE_URL}, then “My Plan” → “📥 Import a plan from my teacher”, and paste this message.\n${toCode(PP,obj)}`:`📋 ${pl.mode==='review'?'خطة تثبيت':'خطة حفظ'} من ${state.profile.name||'المعلم'}${state.profile.halaqa?' — '+state.profile.halaqa:''}\n${pl.mode==='review'?'تثبيت '+scopeText(pl)+' · '+reviewText(pl.review)+' يوميًا':goalText(pl.goal)+' · '+amountText(pl)} · ${unit(pl.days,'يوم','يومان','أيام')} في الأسبوع\nللطالب: افتح الموقع ${SITE_URL} ثم «خطتي» ← «📥 استيراد خطة من المعلم» والصق هذه الرسالة.\n${toCode(PP,obj)}`;
  openCode({title:'📋 رمز الخطة',hint:who?L(`أرسله لـ${who.name}. خطته الحالية تُستبدل عند الاستيراد، وسجله يبقى.`,`Send it to ${who.name}. Their current plan is replaced on import; their log stays.`):'أرسله لطالب، أو في مجموعة الحلقة على الواتساب ليستورده كل طالب في جهازه. خطة كل طالب تُستبدل عند الاستيراد، وسجله يبقى.',text,readonly:true,actions:await shareText(text,'plan.txt')});
}
export function addReportFrom(text){
  let list=findCodes(RP,text);
  if(!list.length){try{const j=JSON.parse(text);if(j&&j.kind==='report')list=[j];}catch(e){}}
  const reps=list.map(cleanReport).filter(Boolean);
  if(!reps.length){codeError(fromCode(NP,text)?'هذه رسالة ملاحظة من المعلم، وتُلصق عند الطالب في «خطتي» ← «📥 استيراد من المعلم».':fromCode(PP,text)?'هذه رسالة خطة من معلم، وتُلصق عند الطالب في «خطتي». أما هنا فتُلصق رسائل تقارير الطلاب.':list.length?'التقرير غير صالح أو تالف':'هذا النص ليس رسالة تقرير. انسخ رسالة الطالب كاملة من الواتساب (في آخرها رمز يبدأ بـ RAFIQ1) والصقها هنا.');return;}
  // newest report per student within what was pasted
  const best=new Map();reps.forEach(r=>{const x=best.get(r.sid);if(!x||r.at>x.at)best.set(r.sid,r);});
  const plan=[...best.values()].map(r=>{const cur=state.students.find(s=>s.report.sid===r.sid)||state.students.find(s=>!s.report.at&&normName(s.report.name)===normName(r.name));return{r,status:!cur?'new':r.at>cur.report.at?'update':r.at===cur.report.at?'same':'older'};});
  const apply=plan.filter(x=>x.status==='new'||x.status==='update');
  if(!apply.length){codeError(plan.some(x=>x.status==='same')?'هذا التقرير مضاف من قبل':'لديك تقرير أحدث من هذا للطالب نفسه');return;}
  const doIt=()=>{
    const prev=state.students.slice();
    apply.forEach(({r})=>{let i=state.students.findIndex(s=>s.report.sid===r.sid);
    if(i<0)i=state.students.findIndex(s=>!s.report.at&&normName(s.report.name)===normName(r.name));
    const item={...(i>=0?state.students[i]:{}),report:r,receivedAt:Date.now()};if(i>=0)state.students[i]=item;else state.students.push(item);});
    $('codeDlg').close();renderAll();
    const one=apply.length===1?apply[0]:null;
    toast(one?(one.status==='update'?L(`حُدّث تقرير ${one.r.name} (${relDay(one.r.at)})`,`${one.r.name}'s report updated (${relDay(one.r.at)})`):L(`أُضيف ${one.r.name} إلى حلقتك (تقرير ${relDay(one.r.at)})`,`${one.r.name} added to your halaqa (report from ${relDay(one.r.at)})`)):L(`أُضيفت/حُدّثت تقارير ${fmt(apply.length)} طلاب`,`${apply.length} reports added or updated`),()=>{state.students=prev;renderAll();toast('أُلغيت الإضافة');});
  };
  if(plan.length===1)return doIt();
  const c=k=>plan.filter(x=>x.status===k).length;
  $('codeDlg').close();
  askConfirm(L(`وجدتُ ${fmt(plan.length)} تقارير: جديدة ${fmt(c('new'))}، وتحديث ${fmt(c('update'))}، ومُضافة من قبل ${fmt(c('same'))}، وأقدم من الموجود ${fmt(c('older'))} (تُتجاهل). أضيف الجديدة والمحدّثة؟`,`Found ${plan.length} reports: ${c('new')} new, ${c('update')} updates, ${c('same')} already added, ${c('older')} older than what you have (ignored). Add the new and updated ones?`),'إضافة').then(y=>{if(y)doIt();});
}
export function importNoteFrom(text){
  const o=fromCode(NP,text);
  const ok=o&&o.app==='rafiq-hifz'&&o.kind==='note'&&cleanText(o.text,300);
  if(!ok)return false;
  const n={text:cleanText(o.text,300),from:cleanText(o.from),at:isInt(o.at,0,Date.now()+DAY)?o.at:Date.now(),seen:false};
  if(state.notes.some(x=>x.at===n.at&&x.text===n.text)){codeError('هذه الملاحظة وصلتك من قبل');return true;}
  if($('codeDlg').open)$('codeDlg').close();
  state.notes.unshift(n);state.notes=state.notes.slice(0,30);
  // places the teacher marked while listening become marks in the student's own mushaf
  const have=new Set(state.mistakes.map(m=>m.v)),fresh=cleanMistakes((Array.isArray(o.marks)?o.marks:[]).slice(0,120).map(v=>({v,at:Date.now()}))).filter(m=>!have.has(m.v));
  state.mistakes=[...fresh,...state.mistakes].slice(0,3000);
  showTab('today');toast(fresh.length?L(`وصلتك ملاحظة المعلم، ومعها ${fresh.length===1?'موضع واحد':fresh.length===2?'موضعان':fmt(fresh.length)+' مواضع'} عُلّمت في مصحفك`,`Your teacher's note arrived, with ${fresh.length} place${fresh.length===1?'':'s'} marked in your mushaf`):'وصلتك ملاحظة المعلم');
  return true;
}
export function importPlanFrom(text){
  if(importNoteFrom(text))return;
  const o=fromCode(PP,text);const pl=o&&o.app==='rafiq-hifz'&&o.kind==='plan'?cleanPlan(o.plan):null;
  if(!pl){codeError(fromCode(RP,text)?'هذه رسالة تقرير طالب، وتُلصق عند المعلم: «خطتي» ← «طريقة الاستخدام» ← «معلم حلقة»، ثم «حلقتي» ← «📥 إضافة تقرير طالب».':'لم أجد رمز خطة صالحًا. الصق رسالة المعلم كاملة.');return;}
  $('codeDlg').close();
  askConfirm(L(`ستحل خطة ${cleanText(o.from)||'المعلم'} (${pl.mode==='review'?'تثبيت '+scopeText(pl)+'، '+reviewText(pl.review)+' يوميًا':goalText(pl.goal)+'، '+amountText(pl)}) محل خطتك الحالية. سجلك يبقى كما هو. متابعة؟`,`${cleanText(o.from)||'The teacher'}'s plan (${pl.mode==='review'?'consolidating '+scopeText(pl)+', '+reviewText(pl.review)+' daily':goalText(pl.goal)+', '+amountText(pl)}) will replace your current plan. Your log stays. Continue?`),'استيراد').then(yes=>{
    if(!yes)return;const prev=state.plan;state.plan=pl;showTab('today');
    toast('استُوردت خطة المعلم',()=>{state.plan=prev;renderAll();toast('أُعيدت خطتك السابقة');});
  });
}
// ----- role choice -----
export let onboardRole=null;
export const ROLES=[{v:'personal',i:'🙋',t:'متابعة شخصية',s:'أتابع حفظي ومراجعتي بنفسي'},{v:'student',i:'🎒',t:'طالب في حلقة',s:'أتابع حفظي وأرسل تقريري لمعلمي'},{v:'teacher',i:'👥',t:'معلم حلقة',s:'أتابع تقارير طلابي وأضع خططهم'}];
export function profileFields(onDone){
  const nm=h('input',{id:'pfName',class:'field',type:'text',maxlength:'40',autocomplete:'name','aria-describedby':'err-pfName'});nm.value=state.profile.name;
  const hq=h('input',{id:'pfHalaqa',class:'field',type:'text',maxlength:'40',autocomplete:'off'});hq.value=state.profile.halaqa;
  const err=h('p',{class:'err',id:'err-pfName',role:'alert',hidden:''});
  const commit=()=>{state.profile.name=cleanText(nm.value);state.profile.halaqa=cleanText(hq.value);save();};
  nm.addEventListener('change',commit);hq.addEventListener('change',commit);
  const check=()=>{commit();if(state.profile.name.length<2){nm.setAttribute('aria-invalid','true');err.textContent=T('اكتب اسمك (حرفان على الأقل)');err.hidden=false;nm.focus();return false;}nm.removeAttribute('aria-invalid');err.hidden=true;return true;};
  const box=h('div',{class:'stack',style:'gap:12px'},
    h('div',null,h('label',{for:'pfName'},'الاسم'),nm,err),
    h('div',null,h('label',{for:'pfHalaqa'},'اسم الحلقة ',h('span',{class:'muted small'},'(اختياري)')),hq));
  if(onDone)box.append(h('button',{type:'button',class:'btn',on:{click:()=>{if(check())onDone();}}},'متابعة'));
  return{box,check};
}
export function roleButtons(current,onPick){
  return h('div',{class:'role-opts',role:'radiogroup','aria-label':'طريقة الاستخدام'},ROLES.map(r=>h('button',{type:'button',class:'role-opt',role:'radio','aria-checked':String(current===r.v),on:{click:()=>onPick(r.v)}},
    h('span',{class:'ri','aria-hidden':'true'},r.i),h('span',null,h('b',null,r.t),h('small',null,r.s)))));
}
export function roleChooser(){
  const card=h('section',{class:'card'},h('div',{class:'big','aria-hidden':'true',style:'font-size:2rem;text-align:center'},'👋'),
    h('h2',{style:'text-align:center;margin:6px 0 4px'},'أهلًا بك في رفيق حفظ القرآن'),
    h('p',{class:'muted',style:'text-align:center;margin:0 0 16px'},'كيف ستستخدم الرفيق؟ يمكنك تغيير ذلك لاحقًا من «خطتي».'));
  card.append(roleButtons(onboardRole,v=>{
    if(v==='personal'){state.role='personal';ui.planEditing=true;showTab('plan');return;}
    onboardRole=v;renderAll();}));
  if(onboardRole){
    const go=()=>{state.role=onboardRole;state.settings.halaqa=true;onboardRole=null;if(state.role==='teacher')showTab('halaqa');else{ui.planEditing=true;showTab('plan');}};
    card.append(h('div',{class:'reveal',style:'margin-top:16px'},profileFields(go).box));
  }
  card.append(h('button',{type:'button',class:'link',style:'display:block;margin:10px auto 0',on:{click:()=>showTab('guide')}},'كيف أستخدم الموقع؟'));
  return card;
}
export function roleCard(){
  const card=h('section',{class:'card',id:'roleCard'},h('h2',{style:'margin-bottom:12px'},'طريقة الاستخدام'));
  card.append(roleButtons(state.role||'personal',v=>{
    const prev=state.role;state.role=v;showTab('plan');
    if(v==='teacher'&&prev!=='teacher')toast('ظهرت خانة «حلقتي» في الشريط');
  }));
  if(state.role==='student'||state.role==='teacher'){
    const f=profileFields();card.append(h('div',{style:'margin-top:14px'},f.box));
  }
  if(state.role!=='teacher'&&state.students.length)card.append(h('p',{class:'hint'},L(`تقارير ${unit(state.students.length,'طالب','طالبين','طلاب')} محفوظة، وتظهر إذا عدت إلى «معلم حلقة».`,`Reports from ${cnt(state.students.length,'student')} are saved and reappear if you switch back to “Halaqa teacher”.`)));
  return card;
}
export function studentCard(){
  return h('section',{class:'card'},h('h2',{style:'margin-bottom:4px'},T('🎒 حلقتي')+(state.profile.halaqa?': '+state.profile.halaqa:'')),
    h('p',{class:'hint',style:'margin:0 0 14px'},'أرسل تقريرك لمعلمك، أو استورد خطة أو ملاحظة أرسلها لك.'),
    h('div',{class:'bk-row'},
      h('button',{type:'button',class:'btn',on:{click:sendReport}},'📤 أرسل تقريري'),
      h('button',{type:'button',class:'btn ghost',on:{click:()=>openCode({title:'📥 استيراد من المعلم',hint:'الصق رسالة المعلم كما وصلتك: خطة أو ملاحظة.',actions:[{label:'استيراد',wide:!canScan(),onClick:()=>importPlanFrom($('codeText').value)},...(canScan()?[{label:'📷 مسح رمز QR',onClick:()=>scanQr(importPlanFrom)}]:[])]})}},'📥 استيراد من المعلم')),
    state.notes.length?h('div',{class:'note-card',style:'margin-top:14px'},h('div',{class:'small muted'},T('آخر ملاحظة من المعلم')+(state.notes[0].from?' · '+state.notes[0].from:'')+' · '+relDay(state.notes[0].at)),h('div',{class:'nt'},state.notes[0].text)):null);
}
// ----- teacher: «حلقتي» -----
export const openStu=new Set();
export const normName=s=>cleanText(s).toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
export function studentStatus(r){
  if(!r.at)return{k:'wait',t:'بانتظار أول تقرير',why:'',o:1.5};
  const now=Date.now(),repAge=dayGap(now,r.at),idle=r.last?dayGap(r.at,r.last):99;
  const weekRev=r.days.some(d=>d.r.length);
  if(idle>3)return{k:'off',t:'يحتاج سؤالًا عنه',why:r.last?L(`آخر إنجاز قبل ${fmt(dayGap(now,r.last))} أيام`,`last activity ${cnt(dayGap(now,r.last),'day')} ago`):'لا إنجاز مسجّل',o:0};
  if(repAge>3)return{k:'stale',t:'لم يرسل تقريرًا',why:L(`آخر تقرير قبل ${fmt(repAge)} أيام`,`last report ${cnt(repAge,'day')} ago`),o:1};
  if(!weekRev)return{k:'norev',t:'لا مراجعة هذا الأسبوع',why:'',o:2};
  return{k:'ok',t:'منتظم',why:'',o:3};
}
export function studentItem(s){
  const r=s.report,st=studentStatus(r),open=openStu.has(r.sid);
  const actions=h('span',{style:'display:flex;flex-wrap:wrap;gap:2px;align-items:center'},
    h('button',{type:'button',class:'link',on:{click:()=>planFor(r)}},'📋 خطة'),
    h('button',{type:'button',class:'link',on:{click:()=>composeNote(r)}},'✍️ ملاحظة'),
    h('button',{type:'button',class:'link',on:{click:()=>openSession(r)}},'🎧 تسميع'),
    h('button',{type:'button',class:'link',on:{click:()=>parentReport(s)}},'👪 ولي الأمر'),
    r.at?h('button',{type:'button',class:'link',on:{click:()=>{open?openStu.delete(r.sid):openStu.add(r.sid);renderAll();}}},open?'إخفاء التفاصيل':'التفاصيل'):null,
    h('button',{type:'button',class:'x','aria-label':L('حذف '+r.name+' من الحلقة','Remove '+r.name+' from the halaqa'),on:{click:()=>{const prev=state.students.slice();state.students=state.students.filter(x=>x.report.sid!==r.sid);renderAll();toast(L(`حُذف ${r.name}`,`${r.name} removed`),()=>{state.students=prev;renderAll();toast('أُعيد الطالب');});}}},'✕'));
  const sent=[s.planSent?h('div',{class:'stu-line'},T('آخر خطة أرسلتها: ')+(s.planSent.plan.mode==='review'?L('تثبيت ','Consolidation · ')+scopeText(s.planSent.plan):goalText(s.planSent.plan.goal)+' · '+amountText(s.planSent.plan))+' · '+relDay(s.planSent.at)):null,
    s.note?h('div',{class:'stu-line'},T('آخر ملاحظة أرسلتها: ')+'«'+s.note.text+'» · '+relDay(s.note.at)):null];
  if(!r.at)return h('li',{class:'stu s-wait'},
    h('div',{class:'stu-head'},h('span',{class:'stu-name'},r.name),h('span',{class:'st-badge'},st.t)),
    h('div',{class:'stu-line'},'أرسل له رابط الموقع ليختار «طالب في حلقة» ويرسل تقريره؛ وحين يصل تقرير بالاسم نفسه يُربط به تلقائيًا.'),
    ...sent,sessionsBlock(s),h('div',{class:'stu-foot'},h('span',null,''),actions));
  const week=h('div',{class:'week','aria-label':T('آخر ٧ أيام: ')+r.days.slice().reverse().map(d=>(d.n.length?T('حفظ'):'')+(d.n.length&&d.r.length?T(' و'):'')+(d.r.length?T('مراجعة'):'')||T('لا شيء')).join(L('، ',', '))},
    r.days.slice().reverse().map(d=>h('span',{class:'wd '+(d.n.length&&d.r.length?'nr':d.n.length?'n':d.r.length?'r':''),title:DAY_FMT.format(new Date(d.d))},(EN()?['S','M','T','W','T','F','S']:['ح','ن','ث','ر','خ','ج','س'])[new Date(d.d).getDay()])));
  const item=h('li',{class:'stu s-'+st.k},
    h('div',{class:'stu-head'},h('span',{class:'stu-name'},r.name),h('span',{class:'st-badge'},st.t),st.why?h('span',{class:'muted small'},st.why):null,
      r.streak&&state.settings.streak?h('span',{class:'small',style:'margin-inline-start:auto'},'🔥 '+fmt(r.streak)):null),   // the day counter is shown only to those who switched it on
    h('div',{class:'stu-line'},r.mode==='review'?['تثبيت ',r.scope===30?T('القرآن كاملًا'):cnt(r.scope,'juz'),' · المراجعة عند ',h('b',null,L('صفحة ','page ')+fmt(r.revPtr)),r.ratio!=null?T(' · دورة المراجعة ')+pct(r.ratio*100):'']:
      [r.next?['وصل إلى: ',h('b',null,saText(r.next.a))]:r.goal?h('b',null,'أتمّ هدفه'):'لا خطة',r.goal?' · '+goalText(r.goal):'',r.ratio!=null?' · '+pct(r.ratio*100):'']),
    week,
    ...sent,
    open?h('div',{class:'stu-days'},r.days.map(d=>h('div',null,h('b',null,relDay(d.d)+': '),
      d.n.length?T('حفظ ')+d.n.map(([a,b])=>rangeText(a,b)).join(L('، ',', ')):'',d.n.length&&d.r.length?' — ':'',d.r.length?T('مراجعة ')+d.r.map(([a,b])=>rangeText(a,b)).join(L('، ',', ')):'',!d.n.length&&!d.r.length?'لا شيء':''))):null,
    sessionsBlock(s),
    h('div',{class:'stu-foot'},h('span',null,T('آخر تقرير: ')+relDay(r.at)),
      actions));
  return item;
}
export const NOTE_QUICK=['ممتاز، بارك الله فيك','أحسنت، ثبّتك الله','ركّز على المراجعة هذا الأسبوع','أعد حفظ المقطع الأخير قبل الجديد','انتبه للمتشابهات'];
export function composeNote(r){
  r=r||{sid:'',name:L('الحلقة','the halaqa')};
  openCode({title:L('✍️ ملاحظة إلى ','✍️ Note to ')+r.name,hint:'اكتب ملاحظتك للطالب، أو اختر عبارة جاهزة، ثم «إنشاء رسالة الملاحظة» وأرسلها له.',
    actions:[...NOTE_QUICK.map(q=>({label:q,ghost:true,onClick:()=>{const ta=$('codeText');ta.value=T(q);ta.focus();}})),
      {label:'إنشاء رسالة الملاحظة',wide:true,onClick:()=>{
        const text=cleanText($('codeText').value,300);
        if(!text){codeError('اكتب الملاحظة أولًا');return;}
        const at=Date.now(),obj={app:'rafiq-hifz',kind:'note',from:state.profile.name,halaqa:state.profile.halaqa,to:{sid:r.sid,name:r.name},text,at};
        const i=state.students.findIndex(x=>x.report.sid===r.sid);if(i>=0)state.students[i].note={text,at};save();
        $('codeDlg').close();
        const msg=L(`✉️ ملاحظة من ${state.profile.name||'المعلم'} إلى ${r.name}\n«${text}»\nللطالب: افتح الموقع ${SITE_URL} ثم «خطتي» ← «📥 استيراد من المعلم» والصق هذه الرسالة.\n${toCode(NP,obj)}`,
          `✉️ Note from ${state.profile.name||'the teacher'} to ${r.name}\n“${text}”\nStudent: open ${SITE_URL}, then “My Plan” → “📥 Import from my teacher”, and paste this message.\n${toCode(NP,obj)}`);
        setTimeout(async()=>{openCode({title:'✉️ رسالة الملاحظة',hint:'أرسلها للطالب بالواتساب.',text:msg,readonly:true,actions:await shareText(msg,'note.txt')});renderAll();},60);
      }}]});
  $('codeText').maxLength=300;
}
export function addStudentsFrom(text){
  const names=[...new Set(String(text||'').split(/\n|،|,/).map(x=>cleanText(x)).filter(x=>x.length>=2))];
  if(!names.length){codeError('اكتب اسمًا واحدًا على الأقل (حرفان أو أكثر)');return;}
  const have=new Set(state.students.map(s=>normName(s.report.name)));
  const fresh=names.filter(n=>!have.has(normName(n)));
  if(!fresh.length){codeError('هؤلاء موجودون في الحلقة من قبل');return;}
  const prev=state.students.slice();
  fresh.forEach(n=>state.students.push({report:cleanReport({app:'rafiq-hifz',kind:'report',sid:randId(),name:n,halaqa:state.profile.halaqa,at:0,days:[]}),receivedAt:0,note:null,planSent:null}));
  $('codeDlg').close();renderAll();
  toast(L(`أُضيف ${fmt(fresh.length)} إلى الحلقة`,`${fresh.length} added to the halaqa`)+(fresh.length<names.length?L(` (وتُرك ${fmt(names.length-fresh.length)} مكرر)`,` (${names.length-fresh.length} already there)`):''),()=>{state.students=prev;renderAll();});
}
export function renderHalaqa(){
  const box=$('halaqaBody');box.replaceChildren();box.classList.toggle('stagger',ui.animateNext);
  const list=state.students.slice().sort((x,y)=>{const a=studentStatus(x.report),b=studentStatus(y.report);return a.o-b.o||x.report.name.localeCompare(y.report.name,'ar');});
  const addReport=()=>openCode({title:'📥 إضافة تقرير طالب',hint:'هنا يلصق المعلم رسالة التقرير التي يرسلها الطالب بالواتساب من زر «📤 أرسل تقريري للمعلم». تبدأ الرسالة بـ «📖 تقرير» وفي آخرها رمز يبدأ بـ RAFIQ1. الصقها كاملة كما هي، أو اختر ملف التقرير.',
    actions:[{label:'إضافة التقرير',onClick:()=>addReportFrom($('codeText').value)},...(canScan()?[{label:'📷 مسح رمز QR',onClick:()=>scanQr(addReportFrom)}]:[]),{label:'اختيار ملف',ghost:true,onClick:()=>$('codeFile').click()}],fileHandler:addReportFrom});
  box.append(h('section',{class:'card'},
    h('h2',{style:'margin-bottom:2px'},T('👥 حلقتي')+(state.profile.halaqa?': '+state.profile.halaqa:'')),
    h('p',{class:'hint',style:'margin:0 0 14px'},(state.profile.name?T('المعلم: ')+state.profile.name+' · ':'')+(EN()?cnt(state.students.length,'student'):unit(state.students.length,'طالب واحد','طالبان','طلاب'))),
    h('p',{class:'hint',style:'margin:-6px 0 12px'},'أضف أسماء طلابك، ثم يرسل كل طالب تقريره من جهازه بالواتساب فتلصقه هنا. ومن كل طالب: خطة أو ملاحظة. لا توجد مزامنة تلقائية.'),
    h('div',{class:'bk-row'},h('button',{type:'button',class:'btn',on:{click:addReport}},'📥 إضافة تقرير طالب'),
      h('button',{type:'button',class:'btn ghost',on:{click:()=>openCode({title:'＋ إضافة طلاب للحلقة',hint:'اكتب اسم كل طالب في سطر (أو افصل بين الأسماء بفاصلة). يمكنك إضافة الحلقة كلها مرة واحدة.',actions:[{label:'إضافة',wide:true,onClick:()=>addStudentsFrom($('codeText').value)}]})}},'＋ إضافة طلاب')),
    h('div',{class:'bk-row',style:'margin-top:10px'},h('button',{type:'button',class:'btn ghost',on:{click:()=>planFor(null)}},'📋 خطة للحلقة'),
      h('button',{type:'button',class:'btn ghost',on:{click:()=>composeNote(null)}},'✉️ ملاحظة للحلقة'))));
  if(!list.length){
    box.append(h('section',{class:'card empty-state'},h('div',{class:'big','aria-hidden':'true'},'📨'),h('h2',{style:'margin:8px 0 6px'},'حلقتك فارغة'),
      h('p',{class:'muted',style:'margin:0'},'اطلب من طلابك اختيار «طالب في حلقة» في الموقع، ثم الضغط على «📤 أرسل تقريري للمعلم» وإرسال الرسالة لك بالواتساب. الصقها هنا.')));
    return;
  }
  const doneToday=list.filter(s=>s.report.at&&dayGap(Date.now(),s.report.at)===0&&s.report.days[0]&&(s.report.days[0].n.length||s.report.days[0].r.length)).length;
  const off=list.filter(s=>studentStatus(s.report).k==='off').length,stale=list.filter(s=>['stale','wait'].includes(studentStatus(s.report).k)).length;
  box.append(h('section',{class:'card'},h('div',{class:'stats'},
    h('div',{class:'stat'},h('b',{style:'color:var(--success)'},fmt(doneToday)),h('span',null,'أنجزوا اليوم')),
    h('div',{class:'stat'},h('b',{style:'color:var(--t-old)'},fmt(off)),h('span',null,'يحتاجون سؤالًا')),
    h('div',{class:'stat'},h('b',null,fmt(stale)),h('span',null,'لم يرسلوا'))),
    h('p',{class:'hint',style:'margin-top:10px'},'يظهر هنا آخر تقرير أرسله كل طالب، وليس لحظيًا. الترتيب: من يحتاج متابعة أولًا.')));
  box.append(h('ul',{class:'stack',style:'list-style:none;margin:0;padding:0;gap:10px'},list.map(studentItem)));
}

// event wiring, run once from main.js after the page is parsed
export function init(){
  $('codeClose').addEventListener('click',()=>$('codeDlg').close());
  $('codeFile').addEventListener('change',async e=>{
    const f=e.target.files&&e.target.files[0];e.target.value='';if(!f||!codeFileHandler)return;
    if(f.size>200*1024){codeError('الملف كبير جدًا');return;}
    codeFileHandler(await f.text());
  });
}
