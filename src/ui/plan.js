import {prioText} from './today.js';
import {healthCard} from './health.js';
import {settingsCard} from './settings.js';
import {roleCard, studentCard} from './halaqa.js';
import {effRole} from '../core/store.js';
import {pageStart, pageEnd, pageOf, RUB_G, juzA, juzB, juzStart, juzEnd} from '../data/quran.js';
import {EN, L, LOC, T, nameOf, rubName, fmt, pct, cnt, verses, pages, perWeek, pagesRange, saText, rangeText, reviewText, dayName, scopeText, goalText, amountText, expectText, inDays, relDay} from '../i18n/index.js';
import {$, h, toast} from './dom.js';
import {latinDigits} from './fields.js';
import {AMOUNTS, REVIEW_OPTS, cleanPlan} from '../core/sanitize.js';
import {memo, countIn, restDaysOf, buildSchedule, cycleStats, goalStats} from '../core/plan.js';
import {showTab, progressBar, renderAll} from './nav.js';
import {exportBackup} from './backup.js';
import {sendPlanCode} from './halaqa.js';
import {state} from '../core/store.js';
import {ui} from './state.js';

export const RVP=[{n:5,t:'ربع جزء'},{n:10,t:'نصف جزء'},{n:20,t:'جزء'},{n:40,t:'جزآن'},{n:60,t:'٣ أجزاء'},{n:100,t:'٥ أجزاء'}];
// ---------- PLAN ----------

export function newDraft(){const p=state.plan;return p?JSON.parse(JSON.stringify({...p,hasPrior:p.prior.length>0,revScope:p.prior.length===30?'all':'juz'})):{mode:'new',goal:{type:'all'},dir:'f',unit:'p',amount:1,days:5,prior:[],hasPrior:false,review:5,revScope:'all'};}
export function optGroup(label,items,isOn,onPick,disabledFn){
  const id='lbl'+Math.random().toString(36).slice(2,8);
  return h('div',null,h('span',{class:'lbl',id},label),
    h('div',{class:'opts',role:'radiogroup','aria-labelledby':id},items.map(it=>{
      const b=h('button',{type:'button',class:'opt',role:'radio','aria-checked':String(isOn(it)),on:{click:()=>{onPick(it);renderPlan();}}},it.t);
      if(disabledFn&&disabledFn(it))b.disabled=true;return b;})));
}
export function selectOf(id,label,count,nameOf,value,onChange){
  const s=h('select',{id,class:'field'});
  for(let i=1;i<=count;i++){const o=h('option',{value:String(i)},nameOf(i));if(i===value)o.selected=true;s.append(o);}
  s.addEventListener('change',()=>{onChange(parseInt(s.value,10));renderPlan();});
  return h('div',null,h('label',{for:id},label),s);
}
export let schedDays=7;
export const juzMemo={};
export function scheduleCard(p){
  const rows=buildSchedule(p,schedDays);
  const study=rows.filter(r=>!r.rest);
  const newRanges=study.flatMap(r=>r.news);
  const nVerses=newRanges.reduce((s,r)=>s+r.b-r.a+1,0);
  const revPages=study.reduce((s,r)=>s+(r.old?r.old.pt-r.old.pf+1:0)+(r.extra?r.extra.length:0),0);
  const restNames=restDaysOf(p).map(i=>dayName(i));
  const card=h('section',{class:'card',id:'sched'},
    h('div',{class:'row-between',style:'margin-bottom:12px'},h('h2',null,'جدولي القادم'),
      h('div',{class:'seg',role:'radiogroup','aria-label':'مدة الجدول',style:'width:200px'},
        [7,14].map(n=>h('button',{type:'button',role:'radio','aria-checked':String(schedDays===n),on:{click:()=>{schedDays=n;renderAll();}}},n===7?'أسبوع':'أسبوعان')))),
    h('div',{class:'cover',style:'margin-bottom:12px'},
      p.mode==='review'?['ستراجع ',h('b',null,pages(revPages)),inDays(study.length)+'.']:
      newRanges.length?['ستحفظ ',h('b',null,verses(nVerses)),inDays(study.length)+L('، من ',', from '),h('b',null,saText(newRanges[0].a)),' إلى ',h('b',null,saText(newRanges[newRanges.length-1].b))]:'لا حفظ جديد في هذه المدة؛ أتممت هدفك.',
      revPages&&p.mode!=='review'?[h('br'),'وتراجع من المحفوظ السابق ',h('b',null,pages(revPages)),'.']:null,
      h('br'),h('span',{class:'small muted'},restNames.length?L(`أيام الراحة في الجدول: ${restNames.join(' و')}.`,`Rest days in the schedule: ${restNames.join(' and ')}.`):'جدولك بلا أيام راحة.')));
  const list=h('div',{class:'sched-list'});
  for(const r of rows){
    const head=h('div',{class:'sd-head'},h('b',null,dayName(r.date.getDay())),' ',h('span',{class:'muted'},r.date.toLocaleDateString(LOC(),{day:'numeric',month:'long'})),
      r.today?h('span',{class:'badge'},'اليوم'):null);
    const item=h('div',{class:'sd'+(r.rest?' rest':'')+(r.today?' now':'')},head);
    if(r.rest)item.append(h('div',{class:'sd-line muted'},'🌿 يوم راحة'));
    else{
      if(r.news.length)item.append(h('div',{class:'sd-line'},h('i',{class:'dot',style:'background:var(--c-new)'}),h('span',null,(r.doneNew?'✓ ':'')+T('حفظ: '),h('b',null,r.news.map(x=>rangeText(x.a,x.b)).join(L('، ',', '))))));
      else if(r.goalDone)item.append(h('div',{class:'sd-line'},h('i',{class:'dot',style:'background:var(--c-new)'}),'🎉 أتممت هدف الحفظ'));
      if(r.recent.length)item.append(h('div',{class:'sd-line'},h('i',{class:'dot',style:'background:var(--c-recent)'}),h('span',null,'مراجعة الجديد: ',r.recent.map(([a,b])=>rangeText(a,b)).join(L('، ',', ')))));
      if(r.old)item.append(h('div',{class:'sd-line'},h('i',{class:'dot',style:'background:var(--c-old)'}),h('span',null,(r.doneOld?'✓ ':'')+T(p.mode==='review'?'ورد التثبيت: ':'مراجعة السابق: '),pagesRange(r.old.pf,r.old.pt),h('span',{class:'muted small'},' ('+saText(pageStart(r.old.pf))+' – '+saText(pageEnd(r.old.pt))+')'),r.extra&&r.extra.length?h('span',{class:'sd-x'},T(' + للتثبيت: ')+prioText(r.extra)):null)));
    }
    list.append(item);
  }
  card.append(list,h('p',{class:'hint',style:'margin-top:10px'},'الجدول تقديري، ويتحدّث تلقائيًا بحسب ما تسجّله كل يوم.'));
  return card;
}
export function refCard(){
  const card=h('section',{class:'card ref'},h('h2',{style:'margin-bottom:4px'},'أجزاء المصحف وأرباعه'),
    h('p',{class:'hint',style:'margin:0 0 8px'},'بداية كل جزء وحزب وربع بالسورة ورقم الآية، ورقم الصفحة في مصحف المدينة. اضغط على الجزء لعرض أرباعه.'));
  for(let j=1;j<=30;j++){
    const a=juzA(j);
    const det=h('details',null,h('summary',null,h('span',null,h('b',null,L('الجزء ','Juz ')+fmt(j)),' · يبدأ من ',h('b',null,saText(a))),h('span',{class:'muted'},L('ص ','p. ')+fmt(pageOf(a)))));
    const ol=h('ol');
    for(let k=0;k<8;k++){const q=(j-1)*8+k,gv=RUB_G[q],hz=Math.floor(q/4)+1,r=q%4;
      ol.append(h('li',{class:r===0?'hz':''},h('span',null,(r===0?L('الحزب ','Hizb ')+fmt(hz)+' · ':'')+rubName(r)),h('span',null,saText(gv)+L(' · ص ',' · p. ')+fmt(pageOf(gv)))));}
    det.append(ol);card.append(det);
  }
  return card;
}
export function backupCard(){
  return h('section',{class:'card'},
    h('h2',{style:'margin-bottom:4px'},'النسخ الاحتياطي'),
    h('p',{class:'hint',style:'margin:0 0 14px'},'احفظ خطتك وسجلك في ملف صغير، واستعدها متى شئت على هذا الجهاز أو غيره. الملف يحتوي سجلك، فاحفظه في مكان آمن.'),
    h('p',{class:'small',style:'margin:-8px 0 12px;font-weight:700'},state.lastBackup?L('آخر نسخة: ','Last backup: ')+relDay(state.lastBackup):'لم تحفظ نسخة احتياطية بعد'),
    h('div',{class:'bk-row'},
      h('button',{type:'button',class:'btn ghost',on:{click:exportBackup}},'⬇ تصدير نسخة احتياطية'),
      h('button',{type:'button',class:'btn ghost',on:{click:()=>$('restoreFile').click()}},'⬆ استعادة نسخة')));
}
// custom review pages: Arabic, Persian or English digits, 1–100
export function checkReview(inp,strict){
  const err=$('err-revCustom'),raw=latinDigits(inp.value);
  let msg='';
  if(raw===''){if(strict)msg='اكتب عدد الصفحات';}
  else if(!/^\d+$/.test(raw))msg='أدخل أرقامًا فقط، مثل ٣ أو 3';
  else{const n=parseInt(raw,10);if(n<1||n>100)msg='اختر عددًا من ١ إلى ١٠٠ صفحة';else ui.draft.review=n;}
  if(msg){inp.setAttribute('aria-invalid','true');err.textContent=T(msg);err.hidden=false;return false;}
  inp.removeAttribute('aria-invalid');err.hidden=true;err.textContent='';return true;
}

export function planFor(r){ui.planTarget='student';ui.planStudent=r?{sid:r.sid,name:r.name}:null;ui.planEditing=true;ui.draft={mode:'new',goal:{type:'all'},dir:'f',unit:'p',amount:1,days:5,prior:[],hasPrior:false,review:5,revScope:'all'};showTab('plan');}
export function renderPlan(){
  const box=$('planBody');box.replaceChildren();box.classList.toggle('stagger',ui.animateNext);
  try{renderPlanInner(box);}finally{
    if(ui.planTarget!=='student'){
      if(effRole()==='student')box.append(studentCard());
      if(state.plan&&!ui.planEditing)box.append(healthCard());
      box.append(backupCard());
      box.append(settingsCard());
      if(state.settings.halaqa)box.append(roleCard());
      box.append(refCard());
    }
  }
}
export function renderPlanInner(box){
  if(state.plan&&!ui.planEditing){
    const p=state.plan,m=memo(),rvm=p.mode==='review',st=rvm?cycleStats(p,m):goalStats(p,m);
    if(rvm){
      box.append(h('section',{class:'card'},
        h('div',{class:'row-between'},h('h2',null,'خطتي: تثبيت المحفوظ'),h('span',{style:'font-weight:800;color:var(--emerald)'},pct(st.ratio*100))),
        progressBar('plan',st.ratio,'margin:10px 0 4px'),
        h('p',{class:'hint',style:'margin-bottom:10px'},st.left<=0?'أتممت دورة المراجعة، ما شاء الله!':L(`دورة المراجعة الحالية تكتمل ${expectText(st.days)} (تقديري)`,`Current review cycle completes ${expectText(st.days)} (estimate)`)),
        h('div',{class:'sum'},
          h('div',null,h('span',null,'نوع الخطة'),h('span',null,'تثبيت المحفوظ (مراجعة فقط)')),
          h('div',null,h('span',null,'المحفوظ'),h('span',null,scopeText(p)+' ('+pages(st.len)+')')),
          h('div',null,h('span',null,'المراجعة اليومية'),h('span',null,reviewText(p.review))),
          h('div',null,h('span',null,'أيام المراجعة'),h('span',null,perWeek(p.days))),
          h('div',null,h('span',null,'دورة المراجعة'),h('span',null,L('كل '+fmt(st.full)+' يومًا تقريبًا','every ~'+cnt(st.full,'day'))))),
        h('button',{type:'button',class:'btn ghost',style:'margin-top:14px',on:{click:()=>{ui.planEditing=true;ui.draft=newDraft();renderPlan();}}},'تعديل الخطة')));
    }else
    box.append(h('section',{class:'card'},
      h('div',{class:'row-between'},h('h2',null,'خطتي'),h('span',{style:'font-weight:800;color:var(--emerald)'},pct(st.ratio*100))),
      progressBar('plan',st.ratio,'margin:10px 0 4px'),
      h('p',{class:'hint',style:'margin-bottom:10px'},st.left<=0?'أتممت هدفك، ما شاء الله!':L(`الختم المتوقع (تقديري): ${expectText(st.days)}، ويتغير بحسب التزامك · والإتقان خيرٌ من العجلة`,`Expected completion (estimate): ${expectText(st.days)}; it changes with your consistency · mastery is better than haste`)),
      h('div',{class:'sum'},
        h('div',null,h('span',null,'الهدف'),h('span',null,goalText(p.goal))),
        h('div',null,h('span',null,'البداية'),h('span',null,p.dir==='f'?'من أول الهدف':'من آخره، سورة سورة')),
        h('div',null,h('span',null,'الحفظ اليومي'),h('span',null,amountText(p)+(p.rubStop?L(' · يقف عند نهاية الربع',' · stops at the end of each rub\''):''))),
        h('div',null,h('span',null,'أيام الحفظ'),h('span',null,perWeek(p.days))),
        h('div',null,h('span',null,'مراجعة السابق'),h('span',null,reviewText(p.review))),
        h('div',null,h('span',null,'محفوظ سابقًا'),h('span',null,p.prior.length?p.prior.length===1?L('الجزء ','Juz ')+fmt(p.prior[0]):cnt(p.prior.length,'juz'):T('لا يوجد')))),
      h('button',{type:'button',class:'btn ghost',style:'margin-top:14px',on:{click:()=>{ui.planEditing=true;ui.draft=newDraft();renderPlan();}}},'تعديل الخطة')));
    box.append(scheduleCard(p));
    // juz map
    const grid=h('div',{class:'juzmap',role:'list'});
    for(let j=1;j<=30;j++){const a=juzA(j),b=juzB(j),c=countIn(m,a,b);const cls=c===b-a+1?'full':c>0?'part':'';
      const changed=juzMemo[j]!=null&&juzMemo[j]!==cls;juzMemo[j]=cls;
      grid.append(h('div',{class:'juz '+cls+(changed?' changed':''),role:'listitem',title:T('يبدأ من ')+saText(a),'aria-label':L(`الجزء ${j}، يبدأ من ${saText(a)}: ${cls==='full'?'محفوظ':cls==='part'?'محفوظ جزئيًا':'غير محفوظ'}`,`Juz ${j}, starts at ${saText(a)}: ${cls==='full'?'memorized':cls==='part'?'partly memorized':'not memorized'}`)},fmt(j)));}
    box.append(h('section',{class:'card'},h('h2',{style:'margin-bottom:12px'},'خريطة الأجزاء'),grid,
      h('div',{class:'legend',style:'margin-top:12px','aria-hidden':'true'},h('span',null,h('span',{class:'juz full'},''),'محفوظ'),h('span',null,h('span',{class:'juz part'},''),'جزئي'),h('span',null,h('span',{class:'juz'},''),'لم يُحفظ'))));
    return;
  }
  if(!ui.draft)ui.draft=newDraft();
  const d=ui.draft;
  const form=h('section',{class:'card'},h('h2',{style:'margin-bottom:4px'},ui.planTarget==='student'?(ui.planStudent?L('📋 خطة لـ','📋 Plan for ')+ui.planStudent.name:'📋 خطة للحلقة'):state.plan?'تعديل الخطة':'ضع خطتك'),h('p',{class:'hint',style:'margin:0 0 18px'},'اختر من الخيارات، ولا حاجة لكتابة أي رقم.'));
  const st=h('div',{class:'stack'});form.append(st);
  const rv=d.mode==='review';
  st.append(h('div',null,optGroup('نوع الخطة',[{v:'new',t:'حفظ جديد'},{v:'review',t:'تثبيت المحفوظ'}],it=>(d.mode||'new')===it.v,it=>{
      if(d.mode===it.v)return;d.mode=it.v;d.revCustom=null;d.revText=null;
      if(it.v==='review'){d.revScope=d.prior.length&&d.prior.length<30?'juz':'all';d.review=20;}else{d.review=5;}}),
    h('p',{class:'hint'},rv?'لمن يحفظ القرآن كاملًا أو أجزاء منه ويريد تثبيتها: مراجعة يومية تدور على محفوظك كله، بلا حفظ جديد.':'خطة لحفظ جديد مع مراجعة ما تحفظه.')));
  if(rv){
    const sc=h('div',{class:'stack',style:'gap:12px'},optGroup('١. ماذا تحفظ؟',[{v:'all',t:'القرآن كاملًا'},{v:'juz',t:'أجزاء محددة'}],it=>d.revScope===it.v,it=>{if(it.v==='juz'&&d.revScope!=='juz'&&d.prior.length===30)d.prior=[];d.revScope=it.v;}));
    if(d.revScope==='juz'){
      const grid=h('div',{class:'juzpick'});
      for(let j=1;j<=30;j++)grid.append(h('button',{type:'button','aria-pressed':String(d.prior.includes(j)),'aria-label':L('الجزء ','Juz ')+j,on:{click:()=>{d.prior=d.prior.includes(j)?d.prior.filter(x=>x!==j):[...d.prior,j];renderPlan();}}},fmt(j)));
      sc.append(h('div',null,h('span',{class:'lbl'},'اضغط على الأجزاء التي تحفظها'),grid));
    }
    st.append(sc);
    if(d.revCustom==null)d.revCustom=!RVP.some(r=>r.n===d.review);
    const rvq=h('div',{class:'stack',style:'gap:10px'},optGroup('٢. كم تراجع يوميًا؟',[...RVP.map(r=>({v:r.n,t:r.t})),{v:'c',t:'عدد صفحات آخر'}],
      it=>it.v==='c'?d.revCustom:(!d.revCustom&&d.review===it.v),it=>{if(it.v==='c')d.revCustom=true;else{d.revCustom=false;d.review=it.v;}}));
    if(d.revCustom){
      const inp=h('input',{id:'revCustom',class:'field',type:'text',inputmode:'numeric',autocomplete:'off','aria-describedby':'err-revCustom',style:'max-width:180px'});
      inp.value=d.revText!=null?d.revText:fmt(d.review);
      inp.addEventListener('input',()=>{d.revText=inp.value;checkReview(inp,false);});
      inp.addEventListener('blur',()=>{checkReview(inp,true);});
      rvq.append(h('div',null,h('label',{for:'revCustom'},'عدد الصفحات'),h('div',{style:'display:flex;align-items:center;gap:10px'},inp,h('span',{class:'muted small'},'صفحة يوميًا')),h('p',{class:'err',id:'err-revCustom',role:'alert',hidden:''})));
    }
    const nPages=(()=>{const js=d.revScope==='all'?[...Array(30)].map((_,i)=>i+1):d.prior,set=new Set();js.forEach(j=>{for(let q=juzStart(j);q<=juzEnd(j);q++)set.add(q);});return set.size;})();
    if(nPages){const cyc=Math.ceil(Math.ceil(nPages/d.review)*7/d.days);rvq.append(h('p',{class:'cover',style:'margin:0'},'بهذا المقدار تُتمّ دورة مراجعة محفوظك (',h('b',null,pages(nPages)),') كل ',h('b',null,EN()?cnt(cyc,'day'):fmt(cyc)+' يومًا'),' تقريبًا.'));}
    st.append(rvq);
  }
  // 1 goal
  const goalBlock=h('div',{class:'stack',style:'gap:12px'},
    optGroup('١. ماذا تريد أن تحفظ؟',[{v:'all',t:'القرآن كاملًا'},{v:'juz',t:'أجزاء محددة'},{v:'surah',t:'سور محددة'}],it=>d.goal.type===it.v,it=>{
      if(it.v==='all')d.goal={type:'all'};else if(it.v==='juz')d.goal={type:'juz',from:30,to:30};else d.goal={type:'surah',from:67,to:67};}));
  if(d.goal.type==='juz')goalBlock.append(h('div',{class:'two'},selectOf('gFrom','من الجزء',30,i=>L('الجزء ','Juz ')+fmt(i)+' — '+saText(juzA(i)),d.goal.from,v=>{d.goal.from=v;}),selectOf('gTo','إلى الجزء',30,i=>L('الجزء ','Juz ')+fmt(i)+' — '+saText(juzA(i)),d.goal.to,v=>{d.goal.to=v;})));
  if(d.goal.type==='surah')goalBlock.append(h('div',{class:'two'},selectOf('gFrom','من سورة',114,i=>`${fmt(i)}. ${nameOf(i)}`,d.goal.from,v=>{d.goal.from=v;}),selectOf('gTo','إلى سورة',114,i=>`${fmt(i)}. ${nameOf(i)}`,d.goal.to,v=>{d.goal.to=v;})));
  const badOrder=!rv&&d.goal.type!=='all'&&d.goal.to<d.goal.from;
  if(badOrder)goalBlock.append(h('p',{class:'err',role:'alert'},d.goal.type==='juz'?'يجب أن يكون جزء النهاية بعد جزء البداية أو مساويًا له.':'يجب أن تكون سورة النهاية بعد سورة البداية أو مساوية لها.'));
  if(!rv)st.append(goalBlock);
  // 2 direction
  if(!rv)st.append(h('div',null,optGroup('٢. من أين تبدأ؟',[{v:'f',t:'من أول الهدف'},{v:'r',t:'من آخره'}],it=>d.dir===it.v,it=>{d.dir=it.v;if(it.v==='r'&&d.unit==='p'){d.unit='v';d.amount=5;}}),
    h('p',{class:'hint'},'«من آخره» يعني سورة سورة من الأخيرة، مثل البدء بسورة الناس في جزء عمّ.')));
  // 3 amount
  if(!rv)st.append(h('div',null,optGroup('٣. مقدار الحفظ اليومي',AMOUNTS,it=>d.unit===it.u&&d.amount===it.n,it=>{d.unit=it.u;d.amount=it.n;},it=>d.dir==='r'&&it.u==='p'),
    d.dir==='r'?h('p',{class:'hint'},'عند البدء من الآخر يكون المقدار بالآيات.'):null,
    d.unit==='v'?h('div',{style:'margin-top:12px'},optGroup('الوقوف عند نهاية الربع (اختياري)',[{v:false,t:'لا'},{v:true,t:'نعم'}],it=>!!d.rubStop===it.v,it=>{d.rubStop=it.v;}),
      h('p',{class:'hint'},d.rubStop?'لا يبدأ ربع جديد في اليوم نفسه، فقد يكون ورد بعض الأيام أقل من المقدار. ويُكمل الورد التالي من أول الربع الجديد.':'مناسب لمن ينظّم حفظه بأرباع الحزب.')):null));
  // 4 days
  st.append(optGroup(rv?'٣. كم يومًا تراجع في الأسبوع؟':'٤. كم يومًا تحفظ في الأسبوع؟',[1,2,3,4,5,6,7].map(n=>({v:n,t:fmt(n)})),it=>d.days===it.v,it=>{d.days=it.v;}));
  // 5 prior
  const pr=h('div',{class:'stack',style:'gap:12px'},optGroup('٥. هل تحفظ شيئًا من قبل؟',[{v:false,t:'لا'},{v:true,t:'نعم'}],it=>d.hasPrior===it.v,it=>{d.hasPrior=it.v;if(!it.v)d.prior=[];}));
  if(d.hasPrior){
    const grid=h('div',{class:'juzpick'});
    for(let j=1;j<=30;j++)grid.append(h('button',{type:'button','aria-pressed':String(d.prior.includes(j)),'aria-label':L('الجزء ','Juz ')+j,title:T('يبدأ من ')+saText(juzA(j)),on:{click:()=>{d.prior=d.prior.includes(j)?d.prior.filter(x=>x!==j):[...d.prior,j];renderPlan();}}},fmt(j)));
    pr.append(h('div',null,h('span',{class:'lbl'},'اضغط على الأجزاء التي تحفظها كاملة'),grid,h('p',{class:'hint'},'ما تحفظه سيدخل في مراجعتك اليومية، ولن يُطلب منك حفظه مرة أخرى.')));
  }
  if(!rv)st.append(pr);
  // 6 review amount: quick choices or any number of pages
  if(!rv&&d.revCustom==null)d.revCustom=!REVIEW_OPTS.includes(d.review);
  const rvNew=h('div',{class:'stack',style:'gap:10px'},
    optGroup('٦. كم صفحة تراجع من المحفوظ السابق يوميًا؟',[...REVIEW_OPTS.map(n=>({v:n,t:n===1?'صفحة واحدة':pages(n)})),{v:'c',t:'عدد آخر'}],
      it=>it.v==='c'?d.revCustom:(!d.revCustom&&d.review===it.v),
      it=>{if(it.v==='c'){d.revCustom=true;}else{d.revCustom=false;d.review=it.v;}}));
  if(!rv&&d.revCustom){
    const inp=h('input',{id:'revCustom',class:'field',type:'text',inputmode:'numeric',autocomplete:'off','aria-describedby':'err-revCustom',style:'max-width:180px'});
    inp.value=d.revText!=null?d.revText:fmt(d.review);
    inp.addEventListener('input',()=>{d.revText=inp.value;checkReview(inp,false);});
    inp.addEventListener('blur',()=>checkReview(inp,true));
    rvNew.append(h('div',null,h('label',{for:'revCustom'},'عدد الصفحات'),
      h('div',{style:'display:flex;align-items:center;gap:10px'},inp,h('span',{class:'muted small'},'صفحة يوميًا')),
      h('p',{class:'err',id:'err-revCustom',role:'alert',hidden:''})));
  }
  rvNew.append(h('p',{class:'hint',style:'margin:0'},d.hasPrior?'تبدأ المراجعة من أول ما تحفظه، وتدور عليه كله يومًا بعد يوم.':'تبدأ هذه المراجعة عندما يصبح لديك محفوظ أقدم من أسبوع.'));
  if(!rv)st.append(rvNew);
  const saveBtn=h('button',{type:'button',class:'btn',on:{click:()=>{
    if(badOrder){toast('صحّح اختيار الهدف أولًا',null,true);return;}
    if(rv){if(d.revScope==='all')d.prior=[...Array(30)].map((_,i)=>i+1);else if(!d.prior.length){toast('اختر الأجزاء التي تحفظها',null,true);return;}d.goal={type:'all'};}
    else if(d.hasPrior&&!d.prior.length){toast('اختر الأجزاء التي تحفظها، أو اختر «لا»',null,true);return;}
    if(d.revCustom){const inp=$('revCustom');if(!checkReview(inp,true)){toast('صحّح عدد صفحات المراجعة أولًا',null,true);inp.focus();return;}}
    if(ui.planTarget==='student'){const pl=cleanPlan(d);ui.planEditing=false;ui.draft=null;ui.planTarget='self';
      if(ui.planStudent){const i=state.students.findIndex(x=>x.report.sid===ui.planStudent.sid);if(i>=0)state.students[i].planSent={plan:pl,at:Date.now()};}
      sendPlanCode(pl,ui.planStudent);ui.planStudent=null;showTab('halaqa');return;}
    const first=!state.plan;
    state.plan=cleanPlan(d);ui.planEditing=false;ui.draft=null;if(!state.role)state.role='personal';
    toast(first?'حُفظت خطتك، وورد اليوم جاهز':'حُدّثت خطتك');showTab(first?'today':'plan');}}},ui.planTarget==='student'?'أنشئ رمز الخطة للطالب':'احفظ الخطة');
  st.append(saveBtn);
  if(ui.planTarget==='student')st.append(h('button',{type:'button',class:'link plain',on:{click:()=>{ui.planEditing=false;ui.draft=null;ui.planTarget='self';showTab('halaqa');}}},'إلغاء'));
  else if(state.plan)st.append(h('button',{type:'button',class:'link plain',on:{click:()=>{ui.planEditing=false;ui.draft=null;renderPlan();}}},'إلغاء'));
  box.append(form);
}
