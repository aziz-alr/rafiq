import {test} from 'node:test';import assert from 'node:assert/strict';
import {S,TOTAL,PAGES,g,sa,pageOf,pageStart,pageEnd,juzA,juzB,RUB_G,rubOfVerse} from '../../src/data/quran.js';
import {cleanPlan,cleanState} from '../../src/core/sanitize.js';
import {setState,state} from '../../src/core/store.js';
import {memo,nextNew,pickOld,mergeRanges,fullPages,buildSchedule,goalStats,cycleStats,streakInfo,recentRanges,oldReview} from '../../src/core/plan.js';
import {startOfDay,DAY} from '../../src/core/time.js';

const P=o=>cleanPlan({goal:{type:'all'},dir:'f',unit:'v',amount:5,days:7,prior:[],review:5,mode:'new',...o});
const use=(plan,log=[],extra={})=>{setState(cleanState({plan,log,role:'personal',...extra}));return state;};
const rng=x=>x&&[sa(x.a),sa(x.b)];
// walk a whole plan day by day, marking each portion as memorized
function walk(p,max=8000){const m=new Uint8Array(TOTAL);const out=[];for(let i=0;i<max;i++){const nx=nextNew(p,m);if(!nx)break;out.push(nx);for(let v=nx.a;v<=nx.b;v++){assert.equal(m[v],0,'verse given twice');m[v]=1;}}return{out,m};}

test('first portion of juz 29 is Al-Mulk 1–5',()=>{
  assert.deepEqual(rng(nextNew(P({goal:{type:'juz',from:29,to:29}}),new Uint8Array(TOTAL))),[[67,1],[67,5]]);
});
test('juz 26 starts at Al-Ahqaf 1, in the middle of page 502',()=>{
  const nx=nextNew(P({goal:{type:'juz',from:26,to:26}}),new Uint8Array(TOTAL));
  assert.deepEqual(rng(nx),[[46,1],[46,5]]);assert.equal(pageOf(nx.a),502);assert.notEqual(pageStart(502),nx.a);
});
test('a tail of one or two verses is absorbed into the last portion of a surah',()=>{
  const m=new Uint8Array(TOTAL);for(let v=g(114,1);v<=g(114,1);v++)m[v]=0;
  assert.deepEqual(rng(nextNew(P({goal:{type:'surah',from:114,to:114}}),m)),[[114,1],[114,6]]);
});
test("rub' stop: never crosses into a new rub' the same day, and absorbs a short remainder",()=>{
  const p=P({goal:{type:'surah',from:70,to:70},rubStop:true});
  const {out}=walk(p);
  assert.deepEqual(out.map(x=>[sa(x.a)[1],sa(x.b)[1]]).slice(0,4),[[1,5],[6,10],[11,15],[16,18]]);
  for(const x of out)assert.equal(rubOfVerse(x.a),rubOfVerse(x.b),"portion spans two rub's");
  // Al Imran 86: 86–90 would leave 91–92 before juz 4 → 86–92
  const m=new Uint8Array(TOTAL);for(let v=0;v<g(3,86);v++)m[v]=1;
  assert.deepEqual(rng(nextNew(P({rubStop:true}),m)),[[3,86],[3,92]]);
});
test('from the end: surah by surah, An-Nas first',()=>{
  const {out}=walk(P({goal:{type:'juz',from:30,to:30},dir:'r',unit:'s',amount:1}));
  assert.deepEqual(out.slice(0,3).map(rng),[[[114,1],[114,6]],[[113,1],[113,5]],[[112,1],[112,4]]]);
  assert.equal(out.length,37);
});
test('page plans: one page, and half a page splits each page in two',()=>{
  const one=walk(P({unit:'p',amount:1,goal:{type:'juz',from:1,to:1}})).out;
  assert.deepEqual([one[0].a,one[0].b],[pageStart(1),pageEnd(1)]);
  const half=walk(P({unit:'p',amount:0.5,goal:{type:'juz',from:30,to:30}})).out;
  for(const x of half)assert.equal(pageOf(x.a),pageOf(x.b),'half-page portion crosses a page');
});
test('every plan covers its whole goal exactly once (no verse skipped, none repeated)',()=>{
  const plans=[P({}),P({amount:3}),P({amount:10}),P({unit:'s',amount:1}),P({unit:'p',amount:0.5}),P({unit:'p',amount:1}),P({unit:'p',amount:2}),
    P({rubStop:true}),P({amount:10,rubStop:true}),P({dir:'r'}),P({dir:'r',amount:3}),P({dir:'r',unit:'s',amount:1}),
    P({goal:{type:'juz',from:4,to:4}}),P({goal:{type:'juz',from:26,to:27},unit:'p',amount:1}),P({goal:{type:'surah',from:2,to:3},amount:10,rubStop:true}),
    P({goal:{type:'juz',from:28,to:30},dir:'r',amount:5})];
  for(const p of plans){
    const {m,out}=walk(p);
    const[a,b]=p.goal.type==='juz'?[juzA(p.goal.from),juzB(p.goal.to)]:p.goal.type==='surah'?[g(p.goal.from,1),g(p.goal.to,S[p.goal.to-1].verses)]:[0,TOTAL-1];
    for(let v=0;v<TOTAL;v++)assert.equal(m[v],v>=a&&v<=b?1:0,`plan ${JSON.stringify(p)} verse ${sa(v)}`);
    assert.ok(out.length>0);
  }
});
test('already memorized juz are skipped by new memorization',()=>{
  const p=P({prior:[1,2]});use(p);
  assert.deepEqual(rng(nextNew(p,memo())),[sa(juzA(3)),sa(juzA(3)+4)]);
});
test('mergeRanges joins touching and overlapping ranges',()=>{
  assert.deepEqual(mergeRanges([{a:5,b:9},{a:0,b:4},{a:8,b:12},{a:20,b:21}]),[[0,12],[20,21]]);
});

// ---- the review cycle must never drop a page ----
function cycle(p,m,news=[],day=startOfDay()){
  const want=new Set();const recent=new Set();
  news.forEach(e=>{if(e.ts>=day-7*DAY&&e.ts<=day)for(let q=pageOf(e.a);q<=pageOf(e.b);q++)recent.add(q);});
  fullPages(m).forEach(q=>{if(!recent.has(q))want.add(q);});
  const seen=new Map();let ptr=0,steps=0;
  for(;;){const o=pickOld(p,m,ptr,news,day);if(!o){assert.equal(want.size,0);break;}if(o.pf<=ptr)break;
    assert.ok(o.pt-o.pf+1<=p.review,'more pages than the daily amount');
    for(let q=o.pf;q<=o.pt;q++)seen.set(q,(seen.get(q)||0)+1);ptr=o.pt;assert.ok(++steps<2000);}
  return{want,seen};
}
test('review cycle: every memorized page comes up exactly once per cycle (whole Quran, all amounts)',()=>{
  const m=new Uint8Array(TOTAL).fill(1);
  for(const review of [1,2,3,5,7,10,20,40,60,100]){
    const{want,seen}=cycle(P({mode:'review',prior:[...Array(30)].map((_,i)=>i+1),review}),m);
    assert.equal(want.size,PAGES);assert.equal(seen.size,PAGES);for(const[q,n]of seen)assert.equal(n,1,`page ${q} ×${n}`);
  }
});
test('review cycle: scattered and partial memorization — nothing dropped (200 random cases)',()=>{
  let seed=20261111;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
  for(let c=0;c<200;c++){
    const m=new Uint8Array(TOTAL);
    const n=1+Math.floor(rnd()*12);
    for(let k=0;k<n;k++){const a=Math.floor(rnd()*TOTAL),len=1+Math.floor(rnd()*(rnd()<.3?900:40));for(let v=a;v<Math.min(TOTAL,a+len);v++)m[v]=1;}
    const day=startOfDay(),news=[];
    if(rnd()<.6){const a=Math.floor(rnd()*TOTAL);for(let v=a;v<Math.min(TOTAL,a+7);v++)m[v]=1;news.push({ts:day-Math.floor(rnd()*10)*DAY,a,b:Math.min(TOTAL-1,a+6)});}
    const{want,seen}=cycle(P({review:1+Math.floor(rnd()*20)}),m,news,day);
    for(const q of want)assert.equal(seen.get(q),1,`case ${c}: page ${q} seen ${seen.get(q)||0} times`);
    assert.equal(seen.size,want.size,`case ${c}: extra pages reviewed`);
  }
});
test('the pointer wraps to the first memorized page after the last one',()=>{
  const p=P({mode:'review',prior:[1,30],review:20});use(p);const m=memo();
  const last=pickOld(p,m,PAGES,[],startOfDay());assert.equal(last.pf,1);
});
test('a page memorized in the last 7 days is left to «مراجعة الجديد», then joins the old cycle',()=>{
  const day=startOfDay(),p=P({unit:'p',amount:1});
  use(p,[{id:1,ts:day-2*DAY,k:'g',a:pageStart(1),b:pageEnd(1),t:'n',task:'new'}]);
  assert.equal(oldReview(p,memo()),null);
  assert.deepEqual(recentRanges(),[[pageStart(1),pageEnd(1)]]);
  use(p,[{id:1,ts:day-9*DAY,k:'g',a:pageStart(1),b:pageEnd(1),t:'n',task:'new'}]);
  assert.deepEqual(oldReview(p,memo()),{pf:1,pt:1});assert.deepEqual(recentRanges(),[]);
});
test('schedule: day 0 equals what «اليوم» computes, and no day repeats or skips verses',()=>{
  const p=P({goal:{type:'juz',from:30,to:30},prior:[29]});use(p);
  const rows=buildSchedule(p,14);
  assert.deepEqual(rows[0].news[0],nextNew(p,memo()));
  const study=rows.filter(r=>!r.rest&&r.news.length).map(r=>r.news[0]);
  for(let i=1;i<study.length;i++)assert.equal(study[i].a,study[i-1].b+1);
});
test('progress and cycle statistics',()=>{
  const p=P({goal:{type:'juz',from:30,to:30}});use(p);
  assert.equal(goalStats(p,memo()).ratio,0);
  const r=P({mode:'review',prior:[30],review:5});use(r,[],{revPtr:0});
  const c=cycleStats(r,memo());assert.equal(c.len,fullPages(memo()).length);assert.equal(c.ratio,0);
});
test('streak counts consecutive days and tolerates the plan\'s rest days',()=>{
  const t=startOfDay()+3600000,e=(d)=>({id:d+1,ts:t-d*DAY,k:'g',a:d,b:d,t:'n'});
  use(P({days:7}),[e(0),e(1),e(2),e(4)]);assert.equal(streakInfo().n,3);
  use(P({days:5}),[e(0),e(3),e(4)]);assert.equal(streakInfo().n,3);
});
