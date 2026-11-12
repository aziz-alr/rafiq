import {mushafButton} from './mushaf.js';
import {PAGES, pageStart, pageEnd, juzA, juzB} from '../data/quran.js';
import {L, LOC, T, locText, fmt, pct, verses, pages, pagesRange, saText, rangeText, pagesText, scopeText, goalText, totalsLine, expectText, relDay} from '../i18n/index.js';
import {dayGap, DAY, startOfDay} from '../core/time.js';
import {$, h, toast, locked} from './dom.js';
import {newId, memo, countIn, pageFull, nextNew, mergeRanges, recentRanges, oldReview, memSpan, cycleStats, goalStats, doneToday, loggedNew} from '../core/plan.js';
import {pagesInfo, planOld, runs} from '../core/review.js';
import {unit, EN} from '../i18n/index.js';
import {showTab, progressBar, renderAll} from './nav.js';
import {openRep} from './rep.js';
import {exportBackup} from './backup.js';
import {sendReport, roleChooser} from './halaqa.js';
import {state, effRole} from '../core/store.js';
import {ui} from './state.js';

// ---------- TODAY ----------
export function addEntries(entries,task,msg,extraUndo){
  const grp=newId();ui.justDone=task==='extra'?'new':task;
  entries.forEach((e,i)=>state.log.unshift({id:grp+i,ts:Date.now(),grp,task,...e}));
  renderAll();
  toast(msg,()=>{state.log=state.log.filter(x=>x.grp!==grp);if(extraUndo)extraUndo();renderAll();toast('أُلغي التسجيل');});
}
export function renderToday(){
  const box=$('todayBody');box.replaceChildren();
  box.classList.toggle('stagger',ui.animateNext);
  const p=state.plan;
  if(!state.role){box.append(roleChooser());return;}
  if(!p){
    if(effRole()==='teacher')box.append(h('section',{class:'card'},h('h2',{style:'margin-bottom:6px'},T('👥 أهلًا ')+(state.profile.name||'')),
      h('p',{class:'muted',style:'margin:0 0 14px'},'تقارير طلابك وخططهم في خانة «حلقتي». ويمكنك أيضًا متابعة حفظك أنت.'),
      h('button',{type:'button',class:'btn',on:{click:()=>showTab('halaqa')}},'اذهب إلى «حلقتي»')));
    box.append(h('section',{class:'card empty-state'},
      h('div',{class:'big','aria-hidden':'true'},'👋'),
      h('h2',{style:'margin:8px 0 6px'},'أهلًا بك'),
      h('p',{class:'muted',style:'margin:0 0 16px'},'ابدأ بوضع خطتك، ولن تستغرق أكثر من دقيقة.'),
      h('button',{type:'button',class:'btn',on:{click:()=>{ui.planEditing=true;showTab('plan');}}},'ضع خطتي'),
      h('button',{type:'button',class:'link',style:'margin-top:8px',on:{click:()=>showTab('guide')}},'كيف أستخدم الموقع؟')));
    return;
  }
  const m=memo(),rvm=p.mode==='review',st=rvm?cycleStats(p,m):goalStats(p,m);
  const date=new Date(startOfDay()).toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'long'});
  // a note from the teacher, until it is marked as read
  const unread=state.notes.find(n=>!n.seen);
  if(unread)box.append(h('section',{class:'note-card',role:'status'},
    h('div',{class:'small muted'},'✉️ '+T('ملاحظة من المعلم')+(unread.from?' · '+unread.from:'')+' · '+relDay(unread.at)),
    h('div',{class:'nt'},unread.text),
    h('button',{type:'button',class:'btn ghost',on:{click:()=>{unread.seen=true;renderAll();}}},'قرأتها، جزاك الله خيرًا')));
  // Gentle return after a break of more than 3 days: no blame, no piled-up portions
  const last=state.log.length?Math.max(...state.log.map(e=>e.ts)):0;
  if(last&&dayGap(Date.now(),last)>3&&state.backSeen!==startOfDay()){
    box.append(h('section',{class:'back',role:'status'},
      h('h2',null,'🌿 أهلًا بعودتك'),
      h('p',{class:'quote'},h('span',{class:'q-k'},'حكمة: '),'قليلٌ دائم خيرٌ من كثيرٍ منقطع'),
      h('p',null,'لا تحمل همّ ما فات. ورد اليوم بمقداره المعتاد، ولن تُضاف عليه الأيام الفائتة.'),
      h('p',{class:'muted small'},st.left<=0?'':rvm?L(`تكتمل دورة المراجعة الحالية بحسب ما بقي: ${expectText(st.days)}.`,`Your current review cycle, based on what's left: completes ${expectText(st.days)}.`):L(`أُعيد ضبط موعد الختم بحسب ما بقي: ${expectText(st.days)}.`,`Completion date reset to what's left: ${expectText(st.days)}.`)),
      h('button',{type:'button',class:'btn',style:'margin-top:8px',on:{click:()=>{state.backSeen=startOfDay();renderAll();}}},'لنبدأ بإذن الله'),
      rvm?null:h('button',{type:'button',class:'btn ghost',style:'margin-top:8px',on:{click:()=>{state.backSeen=startOfDay();state.reviewOnlyDay=startOfDay();renderAll();}}},'ابدأ بالمراجعة فقط اليوم')));
  }
  // ===== hero: greeting, three-arc ring (one arc per task), goal line =====
  const reviewOnly=state.reviewOnlyDay===startOfDay();
  const doneNew=rvm?null:doneToday('new'),nx=rvm||(reviewOnly&&!doneNew)?null:nextNew(p,m);
  const rec=rvm?[]:recentRanges(),recDone=rvm?null:doneToday('recent');
  // the old review of the day: the cycle part plus the few pages that ask for attention (core/review.js).
  // Once it is recorded, `old` is the next cycle portion, offered only if the user asks for more.
  const oldDone=doneToday('old'),planned=oldDone?null:planOld(p,m,state.revPtr,loggedNew(),startOfDay(),pagesInfo(state));
  const old=oldDone?oldReview(p,m):planned.cycle;
  const prio=oldDone?state.log.filter(e=>e.grp===oldDone.grp&&e.task==='oldp').flatMap(e=>{const l=[];for(let q=e.pf;q<=e.pt;q++)l.push({q});return l;}):planned.extra;
  const items=[];
  if(!rvm&&(nx||doneNew)){
    const a=doneNew?doneNew.a:nx.a,b=doneNew?doneNew.b:nx.b;
    const extras=state.log.filter(e=>e.task==='extra'&&e.ts>=startOfDay()).sort((x,y)=>x.ts-y.ts);
    items.push({key:'new',kind:'الحفظ الجديد',color:'var(--c-new)',done:!!doneNew,range:rangeText(a,b),meta:pagesText(a,b)+' · '+verses(b-a+1),loc:locText(a),
      extra:extras.length?T('وزيادة اليوم: ')+extras.map(e=>rangeText(e.a,e.b)).join(L('، ',', ')):'',btn:'أتممت الحفظ',ranges:[[a,b]],onDone:()=>recordNew(nx),rep:()=>openRep(a,b,doneNew?null:nx)});
  }
  if(rec.length||recDone){
    const list=recDone?state.log.filter(e=>e.grp===recDone.grp).map(e=>[e.a,e.b]):rec;
    items.push({key:'recent',kind:'مراجعة الجديد',color:'var(--c-recent)',done:!!recDone,range:list.map(([a,b])=>rangeText(a,b)).join(L('، ',', ')),meta:'ما حفظته في الأيام السبعة الماضية',
      btn:'أتممت المراجعة',ranges:list,onDone:()=>addEntries(rec.map(([a,b])=>({k:'g',a,b,t:'r'})),'recent','سُجّلت مراجعة الجديد')});
  }
  if(old||oldDone){
    const pf=oldDone?oldDone.pf:old.pf,pt=oldDone?oldDone.pt:old.pt;
    const ox=state.log.filter(e=>e.task==='oldx'&&e.ts>=startOfDay()).sort((x,y)=>x.ts-y.ts);
    items.push({key:'old',kind:rvm?'ورد التثبيت':'مراجعة المحفوظ',color:'var(--c-old)',done:!!oldDone,range:pagesRange(pf,pt),
      meta:(([x,y])=>rangeText(x,y))(memSpan(m,pf,pt)),loc:locText(pageStart(pf)),extra:ox.length?T('وزيادة اليوم: ')+ox.map(e=>pagesRange(e.pf,e.pt)).join(L('، ',', '))+' ('+pages(ox.reduce((s,e)=>s+e.pt-e.pf+1,0))+')':'',
      prio,why:oldDone?null:[[pagesRange(pf,pt),T('دورها في دورة المراجعة')],...prio.map(x=>[pagesRange(x.q,x.q),whyText(x)])],
      btn:'أتممت المراجعة',ranges:[memSpan(m,pf,pt),...runs(prio.map(x=>x.q)).map(([a,b])=>memSpan(m,a,b))],onDone:()=>recordOld(old,'old',prio)});
  }
  const nDone=items.filter(i=>i.done).length,allDone=items.length>0&&nDone===items.length;
  const hour=new Date().getHours(),greet=T(hour<12?'صباح الخير':'مساء الخير');
  box.append(h('section',{class:'card hero'},
    h('div',{class:'hero-top'},h('div',null,h('div',{class:'greet'},greet+' · '+date),h('div',{class:'goal'},rvm?L('تثبيت المحفوظ · ','Consolidation · ')+scopeText(p):goalText(p.goal))),
      h('div',{style:'font-weight:800;color:var(--t-new);font-size:1.15rem'},pct(st.ratio*100))),
    items.length?ringOf(items,nDone,allDone):null,
    progressBar('today',st.ratio,''),
    h('p',{class:'goal-line',style:'margin:0'},rvm?(st.left<=0?'أتممت دورة المراجعة، ما شاء الله! تبدأ التالية من أول محفوظك.':L(`دورة المراجعة عند صفحة ${fmt(state.revPtr)} · بقي ${pages(st.left)}`,`Review cycle at page ${fmt(state.revPtr)} · ${pages(st.left)} to go`)):st.left<=0?'أتممت هدفك، ما شاء الله!':nx?L('التالي في الحفظ: ','Next to memorize: ')+saText(nx.a):'')));

  if(reviewOnly&&!rvm&&!doneNew)box.append(h('div',{class:'cover',style:'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap'},h('span',null,'🌿 اليوم للمراجعة فقط، ويعود الحفظ الجديد غدًا بإذن الله.'),h('button',{type:'button',class:'link',on:{click:()=>{state.reviewOnlyDay=0;renderAll();}}},'أريد الحفظ اليوم أيضًا')));
  if(!rvm&&!reviewOnly&&!nx&&!doneNew)box.append(h('section',{class:'card empty-state'},h('div',{class:'big','aria-hidden':'true'},'🎉'),h('h2',{style:'margin:8px 0'},'أتممت هدفك، ما شاء الله'),h('p',{class:'muted',style:'margin:0'},'استمر في المراجعة، ويمكنك وضع هدف جديد من «خطتي».')));

  // ===== «الآن»: one task in focus, completed by press-and-hold =====
  const focus=items.find(i=>!i.done&&i.key===ui.focusKey)||items.find(i=>!i.done);
  if(focus){
    const card=h('section',{class:'now','data-task':focus.key,style:`--c:${focus.color}`},
      h('div',{class:'now-k',style:'justify-content:space-between'},h('span',{style:'display:flex;align-items:center;gap:8px'},h('i',{'aria-hidden':'true'}),T('الآن · ')+T(focus.kind)),weakBtn(focus.ranges)),
      h('div',{class:'now-r'},focus.range),
      h('div',{class:'now-m'},focus.meta,focus.loc?h('span',{class:'loc'},focus.loc):null,focus.extra?h('small',null,focus.extra):null),
      focus.prio&&focus.prio.length?h('div',{class:'now-x'},T('ومعها للتثبيت: ')+prioText(focus.prio)):null,
      focus.why?h('ul',{class:'why','aria-label':'لماذا هذه الصفحات؟'},focus.why.map(([what,why])=>h('li',null,h('b',null,what+': '),why))):null,
      holdButton(focus.btn,focus.onDone),
      h('div',{class:'hold-hint'},'اضغط بعد أن تنتهي · وإن أخطأت فاضغط «تراجع»'));
    if(focus.rep)card.append(h('button',{type:'button',class:'btn sec',style:'width:100%',on:{click:focus.rep}},'جلسة تكرار 🔁'));
    {const mb=mushafButton(focus.ranges);if(mb)card.append(mb);}
    box.append(card);
  }else if(allDone){
    box.append(h('section',{class:'now alldone'+(ui.justDone?' just-done':'')},
      h('div',{class:'big-ck','aria-hidden':'true'},'✓'),h('h2',null,'أتممت ورد اليوم'),
      h('p',{class:'tally'},L('حصيلة اليوم: ','Today: ')+totalsLine(todayTotals())),
      h('p',{class:'muted',style:'margin:0'},'ما شاء الله، ثبّتك الله. ورد الغد جاهز.')));
  }

  // ===== after the old review: «كيف كانت؟» — the user's own rating, optional =====
  if(oldDone){const rc=rateCard(oldDone);if(rc)box.append(rc);}

  // ===== «بقية اليوم» =====
  const rest=items.filter(i=>i!==focus);
  if(rest.length){
    box.append(h('div',{class:'rest-h'},focus?'بقية اليوم':'ورد اليوم'));
    box.append(h('ul',{class:'rest'},rest.map(i=>h('li',{class:'rr'+(i.done?' done':'')+(i.done&&ui.justDone===i.key?' just-done':''),'data-task':i.key,style:`--c:${i.color}`},
      h('span',{class:'bar-c','aria-hidden':'true'}),
      h('div',{class:'rr-t'},h('div',{class:'rr-k'},i.kind),h('div',{class:'rr-r'},i.range),i.prio&&i.prio.length?h('div',{class:'rr-k rr-x'},T('ومعها للتثبيت: ')+prioText(i.prio)):null,i.extra?h('div',{class:'rr-k',style:'color:var(--t-new)'},i.extra):null),
      i.done?h('span',{style:'display:flex;align-items:center;gap:4px'},weakBtn(i.ranges),h('span',{class:'ok'},h('i',{'aria-hidden':'true'},'✓'),'تمّ'))
            :h('button',{type:'button',class:'go','data-focus':i.key,'aria-label':T('ابدأ بها')+': '+T(i.kind),on:{click:()=>{ui.focusKey=i.key;renderAll();}}},'ابدأ بها')))));
  }

  // ===== places marked «يحتاج تثبيتًا» =====
  if(state.weak.length){
    box.append(h('section',{class:'card weak-card'},h('div',{class:'row-between'},h('b',null,'⚑ مواضع تحتاج تثبيتًا'),h('span',{class:'small muted'},fmt(state.weak.length))),
      h('p',{class:'hint',style:'margin:2px 0 8px'},'علّمتها بنفسك. راجعها مع وردك، وأزل العلامة حين تثبت.'),
      h('ul',{class:'rest'},state.weak.slice(0,6).map(w=>h('li',{class:'rr',style:'--c:var(--c-recent);min-height:52px'},h('span',{class:'bar-c','aria-hidden':'true'}),
        h('div',{class:'rr-t'},h('div',{class:'rr-r'},rangeText(w.a,w.b)),h('div',{class:'rr-k'},locText(w.a))),
        h('button',{type:'button',class:'go',on:{click:()=>{const prev=state.weak.slice();state.weak=state.weak.filter(x=>x!==w);renderAll();toast('أُزيلت العلامة، ثبّتك الله',()=>{state.weak=prev;renderAll();});}}},'✓ ثبتت')))),
      state.weak.length>6?h('p',{class:'hint'},L(`و${fmt(state.weak.length-6)} مواضع أخرى`,`and ${state.weak.length-6} more`)):null));
  }

  // ===== optional extra after today's portion (never pushed) =====
  if(!rvm&&doneNew&&nx&&allDone){
    if(!ui.moreOpen)box.append(h('button',{type:'button',class:'btn sec'+(ui.justDone==='new'?' reveal':''),style:'width:100%',on:{click:()=>{ui.moreOpen=true;renderAll();}}},'＋ أريد حفظ المزيد اليوم'));
    else box.append(h('div',{class:'cover reveal',style:'display:grid;gap:10px'},
      showExtra('new')?h('div',{class:'just-saved',role:'status'},'✓ '+L('سُجّل: ','Recorded: ')+lastExtra.text,h('br'),h('small',null,L('مجموع حفظك اليوم: ','Total memorized today: ')+verses(todayTotals().newVerses))):null,
      h('div',null,showExtra('new')?T('وإن أردت المزيد، المقطع التالي: '):'المقطع التالي: ',h('b',null,rangeText(nx.a,nx.b)),h('br'),h('span',{class:'small muted'},pagesText(nx.a,nx.b)+L('، ',', ')+verses(nx.b-nx.a+1))),
      h('div',{class:'btn-row'},
        h('button',{type:'button',class:'btn',on:{click:()=>{if(!locked())recordNew(nx,'extra');}}},'✓ حفظته أيضًا'),
        h('button',{type:'button',class:'btn sec',on:{click:()=>openRep(nx.a,nx.b,nx,'extra')}},'جلسة تكرار 🔁')),
      h('button',{type:'button',class:'link plain',style:'justify-self:center',on:{click:()=>{ui.moreOpen=false;renderAll();}}},'يكفيني اليوم')));
  }
  if(rvm&&oldDone&&old){
    if(!ui.moreRev)box.append(h('button',{type:'button',class:'btn sec'+(ui.justDone==='old'?' reveal':''),style:'width:100%',on:{click:()=>{ui.moreRev=true;renderAll();}}},'＋ أريد مراجعة المزيد اليوم'));
    else box.append(h('div',{class:'cover reveal',style:'display:grid;gap:10px'},
      showExtra('old')?h('div',{class:'just-saved',role:'status'},'✓ '+L('سُجّلت: ','Recorded: ')+lastExtra.text,h('br'),h('small',null,L('مجموع مراجعتك اليوم: ','Total reviewed today: ')+pages(todayTotals().revPages))):null,
      h('div',null,showExtra('old')?T('وإن أردت المزيد، الورد التالي: '):'الورد التالي: ',h('b',null,pagesRange(old.pf,old.pt)),h('br'),h('span',{class:'small muted'},(([x,y])=>rangeText(x,y))(memSpan(m,old.pf,old.pt)))),
      h('button',{type:'button',class:'btn',on:{click:()=>{if(!locked())recordOld(old,'oldx');}}},'✓ راجعته أيضًا'),
      h('button',{type:'button',class:'link plain',style:'justify-self:center',on:{click:()=>{ui.moreRev=false;renderAll();}}},'يكفيني اليوم')));
  }

  // ===== gentle backup reminder (the log lives only in this browser) =====
  if(state.log.length>=3&&Date.now()-state.lastBackup>14*DAY&&state.backupNag!==startOfDay())
    box.append(h('section',{class:'cover',style:'display:grid;gap:8px'},
      h('span',null,state.lastBackup?L(`🔒 آخر نسخة احتياطية ${relDay(state.lastBackup)}. سجلك محفوظ في هذا المتصفح فقط.`,`🔒 Last backup ${relDay(state.lastBackup)}. Your log lives only in this browser.`):'🔒 لم تحفظ نسخة احتياطية بعد. سجلك محفوظ في هذا المتصفح فقط، ومسح بيانات المتصفح يحذفه.'),
      h('div',{class:'btn-row'},h('button',{type:'button',class:'btn',on:{click:exportBackup}},'⬇ احفظ نسخة الآن'),h('button',{type:'button',class:'btn sec',on:{click:()=>{state.backupNag=startOfDay();renderAll();}}},'لاحقًا'))));
  // ===== «خريطة المصحف»: the 30 juz at a glance =====
  box.append(mushafStrip(m));
  if(effRole()==='student')box.append(h('button',{type:'button',class:'btn',on:{click:sendReport}},'📤 أرسل تقريري للمعلم'));
  {const mb=mushafButton(null,'📖 المصحف');if(mb)box.append(mb);}
  box.append(h('button',{type:'button',class:'btn ghost',on:{click:()=>{showTab('plan');const c=$('sched');if(c)c.scrollIntoView({block:'start'});}}},'📅 جدولي للأسبوع والأسبوعين القادمين'));
  box.append(h('p',{class:'small muted',style:'text-align:center;margin:0'},rvm?'راجعت مقدارًا مختلفًا؟ ':'حفظت مقدارًا مختلفًا؟ ',h('button',{type:'button',class:'link',on:{click:()=>showTab('log')}},'سجّله يدويًا')));
}

export function holdButton(label,onDone){
  // a plain, discoverable tap; mistakes are fixed with «تراجع» in the confirmation that follows
  label=T(label);
  return h('button',{type:'button',class:'btn hold','data-complete':'',on:{click:()=>{if(locked())return;try{if(navigator.vibrate)navigator.vibrate(15);}catch(_){}ui.focusKey=null;onDone();}}},h('span',{class:'hold-txt'},'✓ '+label));
}
export const SVGNS='http://www.w3.org/2000/svg';
export const ringMemo={};
export function sv(tag,attrs){const el=document.createElementNS(SVGNS,tag);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;}
export function ringOf(items,nDone,allDone){
  const svg=sv('svg',{viewBox:'0 0 240 240','aria-hidden':'true'});
  const radii=items.length===1?[100]:items.length===2?[100,78]:[102,82,62];
  items.forEach((it,i)=>{
    const r=radii[i],c=2*Math.PI*r,to=it.done?0:c*0.985,from=ringMemo[it.key]??to;ringMemo[it.key]=to;
    svg.append(sv('circle',{cx:120,cy:120,r,fill:'none',class:'trk','stroke-width':15}));
    const arc=sv('circle',{cx:120,cy:120,r,fill:'none',class:'arc',stroke:it.color,'stroke-width':15,'stroke-linecap':'round','stroke-dasharray':c.toFixed(1),'stroke-dashoffset':from.toFixed(1)});
    svg.append(arc);
    if(from!==to)requestAnimationFrame(()=>requestAnimationFrame(()=>arc.setAttribute('stroke-dashoffset',to.toFixed(1))));
  });
  const digits=n=>fmt(n);
  return h('div',{class:'ringbox',role:'img','aria-label':L(`أنجزت ${nDone} من ${items.length} مهام اليوم`,`${nDone} of ${items.length} tasks done today`)},svg,
    h('div',{class:'ring-center','aria-hidden':'true'},h('b',null,allDone?'تمّ':digits(nDone)+'/'+digits(items.length)),h('span',null,allDone?'ورد اليوم مكتمل':'مهام اليوم')));
}
export function weakBtn(ranges){
  if(!ranges||!ranges.length)return null;
  const on=ranges.every(([a,b])=>state.weak.some(w=>w.a===a&&w.b===b));
  return h('button',{type:'button',class:'flag'+(on?' on':''),'aria-pressed':String(on),'aria-label':T(on?'إزالة علامة «يحتاج تثبيتًا»':'علّمه: يحتاج تثبيتًا'),title:T('يحتاج تثبيتًا'),on:{click:()=>{
    if(on)state.weak=state.weak.filter(w=>!ranges.some(([a,b])=>w.a===a&&w.b===b));
    else ranges.forEach(([a,b])=>{if(!state.weak.some(w=>w.a===a&&w.b===b))state.weak.unshift({a,b,at:Date.now()});});
    state.weak=state.weak.slice(0,200);renderAll();toast(on?'أُزيلت العلامة':'عُلِّم: يحتاج تثبيتًا — يظهر في «اليوم» حتى تزيله');}}},'⚑');
}
export function mushafStrip(m){
  let full=0,pagesDone=0;const bars=[];
  for(let j=1;j<=30;j++){const a=juzA(j),b=juzB(j),c=countIn(m,a,b),f=c/(b-a+1);
    if(f===1)full++;bars.push(h('i',{class:f===1?'full':f>0?'part':'',style:`height:${f===1?100:f>0?Math.max(22,Math.round(f*100)):12}%`}));}
  for(let q=1;q<=PAGES;q++)if(pageFull(m,q))pagesDone++;
  return h('section',{class:'card mushaf'},h('button',{type:'button',class:'mushaf-btn',on:{click:()=>{showTab('plan');const g=document.querySelector('.juzmap');if(g)g.scrollIntoView({block:'center'});}}},
    h('div',{class:'row-between'},h('b',null,'خريطة المصحف'),h('span',{class:'small muted'},L(`${fmt(pagesDone)} صفحة من ٦٠٤`,`${fmt(pagesDone)} of 604 pages`))),
    h('span',{class:'sr'},L(`. الأجزاء الكاملة: ${fmt(full)}. اضغط لعرض التفاصيل في «خطتي»`,`. Full juz: ${full}. Tap for details in “My Plan”`)),
    h('div',{class:'bars','aria-hidden':'true'},bars),
    h('div',{class:'axis','aria-hidden':'true'},h('span',null,fmt(1)),h('span',null,fmt(15)),h('span',null,fmt(30)))));
}
// ----- self-rating after a review: متقن / متوسط / ضعيف -----
const RATES=[[3,'متقن'],[2,'متوسط'],[1,'ضعيف']];
let rateEach=false;
function setRatings(pagesList,r){
  const prev={...state.ratings},at=Date.now();
  pagesList.forEach(q=>{state.ratings[q]={r,at};});
  renderAll();
  toast(pagesList.length===1?L(`سُجّل تقييمك لصفحة ${fmt(pagesList[0])}`,`Your rating for page ${pagesList[0]} is saved`):'سُجّل تقييمك',()=>{state.ratings=prev;renderAll();});
}
function rateCard(done){
  const t0=startOfDay();
  const reviewed=[...new Set(state.log.filter(e=>e.ts>=t0&&e.t==='r'&&e.k==='p'&&['old','oldp','oldx'].includes(e.task)).flatMap(e=>{const l=[];for(let q=e.pf;q<=e.pt;q++)l.push(q);return l;}))].sort((a,b)=>a-b);
  const todo=reviewed.filter(q=>!(state.ratings[q]&&state.ratings[q].at>=t0));
  if(!todo.length||state.rateSkip===t0)return null;
  const btns=(list,small)=>h('div',{class:'rate-btns'+(small?' small':''),role:'group','aria-label':small?L('تقييم صفحة ','Rate page ')+fmt(list[0]):'تقييم ما راجعته'},
    RATES.map(([r,t])=>h('button',{type:'button',class:'btn ghost rate-b r'+r,'data-rate':String(r),on:{click:()=>setRatings(list,r)}},t)));
  return h('section',{class:'card rate',id:'rateCard'},
    h('h2',null,'كيف كانت مراجعتك؟'),
    h('p',{class:'hint',style:'margin:2px 0 10px'},T('تقييمك أنت لنفسك: ')+runs(todo).map(([a,b])=>pagesRange(a,b)).join(' · ')+T('. الضعيف يأتيك أقرب، ولا يُحذف شيء من الدورة.')),
    rateEach?h('ul',{class:'rate-list'},todo.map(q=>h('li',null,h('span',null,pagesRange(q,q)),btns([q],true)))):btns(todo,false),
    h('div',{class:'rate-foot'},
      todo.length>1?h('button',{type:'button',class:'link',on:{click:()=>{rateEach=!rateEach;renderAll();}}},rateEach?'تقييم واحد للكل':'قيّم كل صفحة على حدة'):null,
      h('button',{type:'button',class:'link plain',on:{click:()=>{state.rateSkip=t0;renderAll();}}},'لاحقًا')));
}
// the pages that ride along with the cycle, as text: «صفحة ٥٩٠ · الصفحات ٦٠٠–٦٠١»
export const prioText=list=>runs(list.map(x=>x.q)).map(([a,b])=>pagesRange(a,b)).join(' · ');
const ago=n=>n<=0?L('اليوم','today'):n===1?L('أمس','yesterday'):EN()?`${n} days ago`:'قبل '+(n<=10?unit(n,'يوم','يومين','أيام'):fmt(n)+' يومًا');
// one plain sentence per priority page: why it is in today's review
export function whyText(x){
  if(x.why==='weak')return L(`قيّمتها «ضعيف» ${ago(x.days)}`,`you rated it “weak” ${ago(x.days)}`);
  if(x.why==='fresh')return L(`حفظتها ${ago(x.days)} ولم تراجعها بعد`,`memorized ${ago(x.days)} and not reviewed since`);
  if(x.why==='marks')return x.n?L(`فيها ${x.n===1?'موضع علّمته':x.n===2?'موضعان علّمتهما':fmt(x.n)+' مواضع علّمتها'} خطأً في المصحف`,`it has ${x.n} place${x.n===1?'':'s'} you marked as mistakes`):L('علّمتها «يحتاج تثبيتًا»','you flagged it as needing consolidation');
  if(x.why==='mid')return L(`قيّمتها «متوسط» ${ago(x.days)}`,`you rated it “medium” ${ago(x.days)}`);
  return L(`لم تراجعها منذ ${fmt(x.days)} يومًا`,`not reviewed for ${x.days} days`);
}
export function recordOld(o,task,prio=[]){const prev=state.revPtr;state.revPtr=o.pt;if(task==='oldx')lastExtra={key:'old',text:pagesRange(o.pf,o.pt)+' ('+pages(o.pt-o.pf+1)+')',day:startOfDay(),n:extrasToday('oldx')+1};addEntries([{k:'p',a:pageStart(o.pf),b:pageEnd(o.pt),pf:o.pf,pt:o.pt,t:'r'},...runs(prio.map(x=>x.q)).map(([a,b])=>({k:'p',a:pageStart(a),b:pageEnd(b),pf:a,pt:b,t:'r',task:'oldp'}))],task,task==='old'?'سُجّلت مراجعة المحفوظ':'سُجّلت المراجعة الإضافية، بارك الله في همّتك',()=>{state.revPtr=prev;});}
export function recordNew(nx,task='new'){if(task==='extra')lastExtra={key:'new',text:rangeText(nx.a,nx.b)+' ('+verses(nx.b-nx.a+1)+')',day:startOfDay(),n:extrasToday('extra')+1};addEntries([{k:'g',a:nx.a,b:nx.b,t:'n'}],task,task==='new'?'سُجّل حفظ اليوم':'سُجّل المقطع الإضافي، بارك الله في همّتك');}
export let lastExtra=null;
export const extrasToday=task=>state.log.filter(e=>e.task===task&&e.ts>=startOfDay()).length;
// the «just recorded» line is shown only while that extra is still in the log (hidden after «تراجع»)
export const showExtra=key=>lastExtra&&lastExtra.key===key&&lastExtra.day===startOfDay()&&extrasToday(key==='old'?'oldx':'extra')>=lastExtra.n;
export function todayTotals(){
  const t0=startOfDay(),L0=state.log.filter(e=>e.ts>=t0);
  const nw=L0.filter(e=>e.t==='n'),rv=L0.filter(e=>e.t==='r');
  const newRanges=mergeRanges(nw),newVerses=newRanges.reduce((s,[a,b])=>s+b-a+1,0);
  const pageRev=rv.filter(e=>e.k==='p'),revPages=pageRev.reduce((s,e)=>s+e.pt-e.pf+1,0);
  const recentRanges=mergeRanges(rv.filter(e=>e.k!=='p'));
  return{newRanges,newVerses,revPages,pageRev:pageRev.sort((x,y)=>x.pf-y.pf),recentRanges,any:L0.length>0};
}
