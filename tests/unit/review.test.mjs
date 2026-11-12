import {test} from 'node:test';import assert from 'node:assert/strict';
import {TOTAL,PAGES,pageStart,pageEnd,pageOf,g} from '../../src/data/quran.js';
import {cleanPlan,cleanState} from '../../src/core/sanitize.js';
import {setState,state} from '../../src/core/store.js';
import {memo,pickOld,fullPages,loggedNew,buildSchedule} from '../../src/core/plan.js';
import {pagesInfo,planOld,candidates,reserveOf,health,runs,WEAK_AFTER} from '../../src/core/review.js';
import {startOfDay,DAY} from '../../src/core/time.js';

const P=o=>cleanPlan({goal:{type:'all'},dir:'f',unit:'v',amount:5,days:7,prior:[],review:5,mode:'new',...o});
const T=startOfDay()+9*3600e3;                       // «now», mid-morning
const rev=(pf,pt,daysAgo,task='old')=>({id:pf*1000+daysAgo,ts:T-daysAgo*DAY,k:'p',a:pageStart(pf),b:pageEnd(pt),pf,pt,t:'r',task});
const mem=(pf,pt,daysAgo)=>({id:9e6+pf*1000+daysAgo,ts:T-daysAgo*DAY,k:'g',a:pageStart(pf),b:pageEnd(pt),t:'n',task:'new'});
const use=(plan,extra={})=>{setState(cleanState({plan,role:'personal',...extra}));return state;};
const today=()=>planOld(state.plan,memo(),state.revPtr,loggedNew(),startOfDay(),pagesInfo(state));

test('the share for priority pages is always smaller than the daily amount',()=>{
  for(let n=1;n<=100;n++){assert.ok(reserveOf(n)<n,'n='+n);assert.ok(reserveOf(n)<=4);}
  assert.deepEqual([1,2,3,5,10,20,100].map(reserveOf),[0,0,1,1,2,4,4]);
});
test('with no ratings, marks or flags the review is exactly the plain cycle',()=>{
  let seed=7;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
  for(let c=0;c<60;c++){
    const prior=[...new Set(Array.from({length:1+Math.floor(rnd()*6)},()=>1+Math.floor(rnd()*30)))],review=1+Math.floor(rnd()*20);
    const p=P({mode:'review',prior,review});use(p,{revPtr:Math.floor(rnd()*604)});
    const plain=pickOld(p,memo(),state.revPtr,[],startOfDay());
    assert.deepEqual(today(),{cycle:plain,extra:[]});
  }
});
test('a page rated «ضعيف» comes forward after two days, with its reason, inside the daily amount',()=>{
  const p=P({mode:'review',prior:[30],review:5});
  use(p,{revPtr:590,log:[rev(582,586,3)],ratings:{584:{r:1,at:T-3*DAY}}});
  const t=today();
  assert.deepEqual(t.extra,[{q:584,why:'weak',days:3,n:0}]);
  assert.deepEqual(t.cycle,{pf:591,pt:594});                     // 4 from the cycle + 1 priority = 5
  // rated weak only yesterday: not yet
  use(p,{revPtr:590,log:[rev(582,586,1)],ratings:{584:{r:1,at:T-DAY}}});
  assert.deepEqual(today().extra,[]);assert.equal(WEAK_AFTER,2);
});
test('order of urgency: weak, then freshly memorized and unreviewed, then marked, then «متوسط», then long unseen',()=>{
  const p=P({prior:[1,2,3,4,5,6,7,8,9,10],review:20});
  use(p,{revPtr:30,log:[rev(1,20,60),rev(10,10,3),mem(300,300,12)],
    ratings:{10:{r:1,at:T-3*DAY},3:{r:2,at:T-60*DAY}},mistakes:[{v:pageStart(5),at:T}],weak:[{a:pageStart(7),b:pageStart(7)+2,at:T}]});
  const c=candidates(p,memo(),loggedNew(),startOfDay(),pagesInfo(state),state.revPtr);
  assert.deepEqual(c.slice(0,5).map(x=>[x.q,x.why]),[[10,'weak'],[300,'fresh'],[5,'marks'],[7,'marks'],[3,'mid']]);
  assert.ok(c.slice(5).every(x=>x.why==='old'));
  assert.equal(today().extra.length,4);                          // at most 4, even at 20 pages a day
});
test('after a break, what was memorized last is not left waiting for the whole cycle',()=>{
  // 3 pages memorized 10–12 days ago, nothing since: they left the 7-day window without ever being reviewed
  const p=P({prior:[1,2,3,4,5],review:5,unit:'p',amount:1});
  use(p,{revPtr:0,log:[mem(150,150,12),mem(151,151,11),mem(152,152,10)]});
  const t=today();
  assert.deepEqual(t.extra.map(x=>[x.q,x.why,x.days]),[[150,'fresh',12]]);
  assert.deepEqual(t.cycle,{pf:1,pt:4});
});
test('priority pages never duplicate the cycle pages, never come from the 7-day window, and not twice a day',()=>{
  const p=P({mode:'review',prior:[30],review:5});
  use(p,{revPtr:581,log:[rev(582,586,9)],ratings:{583:{r:1,at:T-9*DAY},600:{r:1,at:T-9*DAY}}});
  let t=today();assert.deepEqual(t.cycle,{pf:582,pt:585});assert.deepEqual(t.extra.map(x=>x.q),[600]);   // 583 is already in the cycle part, so it is not listed twice
  use(p,{revPtr:581,log:[rev(582,604,9),rev(600,600,0,'oldp')],ratings:{600:{r:1,at:T-9*DAY}}});
  assert.deepEqual(today().extra,[]);                                                                 // reviewed today already
  const q=P({prior:[30],review:5});
  use(q,{revPtr:0,log:[rev(582,604,20),mem(590,590,2)],ratings:{590:{r:1,at:T-20*DAY}}});
  assert.ok(!today().extra.some(x=>x.q===590));                                                       // still in «مراجعة الجديد»
});
test('1 or 2 pages a day: the cycle is left whole',()=>{
  for(const review of [1,2]){
    use(P({mode:'review',prior:[30],review}),{revPtr:590,log:[rev(582,586,9)],ratings:{584:{r:1,at:T-9*DAY}}});
    const t=today();assert.deepEqual(t.extra,[]);assert.equal(t.cycle.pt-t.cycle.pf+1,review);
  }
});

// ---- the guarantee: no page is ever dropped from review ----
function simulate(seed,days){
  let s=seed;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/4294967296;
  const prior=[...new Set(Array.from({length:1+Math.floor(rnd()*5)},()=>1+Math.floor(rnd()*30)))].sort((a,b)=>a-b);
  const review=1+Math.floor(rnd()*20),p=P({mode:'review',prior,review});
  const t0=startOfDay()-days*DAY+9*3600e3;
  use(p,{revPtr:0});
  const want=fullPages(memo()),last=new Map(),gaps=new Map();let id=1,cycles=0;
  for(let d=0;d<days;d++){
    const now=t0+d*DAY,day=startOfDay(now);
    if(rnd()<0.12)continue;                                            // a day off: nothing recorded
    const info=pagesInfo(state),t=planOld(p,memo(),state.revPtr,loggedNew(),day,info);
    assert.ok(t.cycle,'there is always a cycle part');
    assert.ok(t.cycle.pt-t.cycle.pf+1+t.extra.length<=review,'never more than the daily amount');
    assert.ok(t.cycle.pt>=t.cycle.pf);
    if(t.cycle.pf<=state.revPtr)cycles++;
    const pages=[];for(let q=t.cycle.pf;q<=t.cycle.pt;q++)pages.push(q);
    for(const x of t.extra){assert.ok(!pages.includes(x.q),'priority page repeated');pages.push(x.q);}
    state.log.unshift({id:id++,ts:now,k:'p',a:pageStart(t.cycle.pf),b:pageEnd(t.cycle.pt),pf:t.cycle.pf,pt:t.cycle.pt,t:'r',task:'old'});
    for(const x of t.extra)state.log.unshift({id:id++,ts:now,k:'p',a:pageStart(x.q),b:pageEnd(x.q),pf:x.q,pt:x.q,t:'r',task:'oldp'});
    state.revPtr=t.cycle.pt;
    for(const q of pages){if(last.has(q))gaps.set(q,Math.max(gaps.get(q)||0,d-last.get(q)));last.set(q,d);
      const r=rnd();if(r<0.5)state.ratings[q]={r:r<0.12?1:r<0.3?2:3,at:now};}                        // the user rates about half of what they review
    if(rnd()<0.2){const q=want[Math.floor(rnd()*want.length)];state.mistakes.unshift({v:pageStart(q),at:now});}
    if(rnd()<0.05&&state.mistakes.length)state.mistakes.pop();
  }
  return{want,last,gaps,review,cycles,days};
}
test('no page is ever dropped: over long random histories every memorized page keeps coming back (300 histories)',()=>{
  for(let seed=1;seed<=300;seed++){
    // long enough for three full cycles even at the slowest pace (the cycle keeps at least 1 page a day)
    const probe=simulate(seed,1),len=probe.want.length,review=probe.review,pace=review-reserveOf(review);
    const cycleDays=Math.ceil(len/pace),days=Math.min(900,Math.ceil(cycleDays*3.6)+20);
    const r=simulate(seed,days);
    for(const q of r.want)assert.ok(r.last.has(q),`seed ${seed}: page ${q} was never reviewed in ${days} days (${len} pages, ${review}/day)`);
    assert.ok(r.cycles>=2,`seed ${seed}: the cycle wrapped ${r.cycles} times`);
    // and no page waits much longer than one slow cycle (days off included)
    const worst=Math.max(...r.gaps.values()),bound=Math.ceil(cycleDays*1.35)+12;
    assert.ok(worst<=bound,`seed ${seed}: a page waited ${worst} days (bound ${bound})`);
  }
});
test('weak pages are seen more often than the rest, yet the rest is not starved',()=>{
  const p=P({mode:'review',prior:[1,2,3,4,5,6],review:10});
  const t0=startOfDay()-120*DAY+9*3600e3;use(p,{revPtr:0});
  const weak=[7,33,61,90],count=new Map();let id=1;
  for(let d=0;d<120;d++){
    const now=t0+d*DAY,t=planOld(p,memo(),state.revPtr,[],startOfDay(now),pagesInfo(state));
    const pages=[];for(let q=t.cycle.pf;q<=t.cycle.pt;q++)pages.push(q);t.extra.forEach(x=>pages.push(x.q));
    for(const r of runs(pages))state.log.unshift({id:id++,ts:now,k:'p',a:pageStart(r[0]),b:pageEnd(r[1]),pf:r[0],pt:r[1],t:'r',task:'old'});
    state.revPtr=t.cycle.pt;
    for(const q of pages){count.set(q,(count.get(q)||0)+1);if(weak.includes(q))state.ratings[q]={r:1,at:now};}
  }
  const others=fullPages(memo()).filter(q=>!weak.includes(q)).map(q=>count.get(q)||0);
  assert.ok(Math.min(...others)>=5,'every other page still came '+Math.min(...others)+' times');
  for(const q of weak)assert.ok(count.get(q)>=3*Math.max(...others),'weak page '+q+' came '+count.get(q)+' times');
});
test('the schedule predicts the same pages «اليوم» will show, priority pages included (14 days)',()=>{
  const p=P({mode:'review',prior:[29,30],review:5});
  use(p,{revPtr:570,log:[rev(562,604,9)],ratings:{563:{r:1,at:T-9*DAY},580:{r:1,at:T-9*DAY},600:{r:2,at:T-9*DAY}},mistakes:[{v:pageStart(590),at:T}]});
  const rows=buildSchedule(p,14);let id=1;
  for(let d=0;d<14;d++){
    const now=T+d*DAY,t=planOld(p,memo(),state.revPtr,[],startOfDay(now),pagesInfo(state));
    assert.deepEqual({old:rows[d].old,extra:(rows[d].extra||[]).map(x=>x.q)},{old:t.cycle,extra:t.extra.map(x=>x.q)},'day '+d);
    state.log.unshift({id:id++,ts:now,k:'p',a:pageStart(t.cycle.pf),b:pageEnd(t.cycle.pt),pf:t.cycle.pf,pt:t.cycle.pt,t:'r',task:'old'});
    for(const x of t.extra)state.log.unshift({id:id++,ts:now,k:'p',a:pageStart(x.q),b:pageEnd(x.q),pf:x.q,pt:x.q,t:'r',task:'oldp'});
    state.revPtr=t.cycle.pt;
  }
});
test('«حال المحفوظ» puts each page in exactly one group',()=>{
  const p=P({mode:'review',prior:[30],review:5});
  use(p,{log:[rev(582,590,3),rev(591,595,80)],ratings:{582:{r:3,at:T},583:{r:1,at:T},584:{r:2,at:T},592:{r:3,at:T}},mistakes:[{v:pageStart(585),at:T}]});
  const h=health(p,memo(),pagesInfo(state));
  assert.deepEqual(h.solid,[582]);assert.deepEqual(h.needs,[583,585]);assert.deepEqual(h.stale,[591,592,593,594,595]);
  assert.deepEqual(h.fine,[584,586,587,588,589,590]);assert.equal(h.unseen.length,23-14);
  assert.equal(h.solid.length+h.needs.length+h.stale.length+h.fine.length+h.unseen.length,h.total);
});
test('ratings: only 1–3 on real pages survive loading',()=>{
  const s=cleanState({ratings:{5:{r:3,at:9},0:{r:1},605:{r:1},7:{r:4},x:{r:1},9:null,12:{r:1}}});
  assert.deepEqual(s.ratings,{5:{r:3,at:9},12:{r:1,at:0}});
  assert.deepEqual(cleanState({ratings:[1,2]}).ratings,{});
});
test('freshly memorized pages that the cycle is about to reach anyway are not pulled forward',()=>{
  const p=P({goal:{type:'juz',from:29,to:29},review:5});
  use(p,{revPtr:0,log:[mem(562,568,30)]});                 // the cycle starts on these very pages
  assert.deepEqual(today(),{cycle:{pf:562,pt:566},extra:[]});
});
