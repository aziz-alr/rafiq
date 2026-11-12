// Review that adapts to the hafiz — in the open, with rules a person can read.
//
// The daily «مراجعة المحفوظ» stays what it was: a pointer that walks through every memorized page, so
// every page comes up once per cycle. On top of that, a small share of the daily amount is given to pages
// that ask for attention, each with its reason:
//   weak   the user rated it «ضعيف» at least WEAK_AFTER days ago
//   fresh  memorized recently, already out of the 7-day «مراجعة الجديد» window, not reviewed since, and
//          more than FRESH_FAR days away in the cycle (what happens after a break)
//   marks  it has mistake marks from the mushaf, or a «يحتاج تثبيتًا» flag, and was not reviewed for MARKS_AFTER days
//   mid    rated «متوسط» at least MID_AFTER days ago
//   old    not reviewed for a long time (twice a full cycle, and at least OLD_MIN days)
// Nothing here measures memorization: ratings and marks are the user's own.
//
// The guarantee: the cycle part is never empty while there is anything to review (the share given to
// priority pages is strictly smaller than the daily amount), so the pointer always advances and no page
// can be left out. tests/unit/review.test.mjs checks this over hundreds of random histories.
import {PAGES,pageStart,pageEnd,pageOf} from '../data/quran.js';
import {DAY,startOfDay} from './time.js';
import {pickOld,pageAny} from './plan.js';

export const WEAK_AFTER=2,MARKS_AFTER=3,MID_AFTER=7,FRESH_WINDOW=45,FRESH_FAR=7,OLD_MIN=30;
export const TIERS=['weak','fresh','marks','mid','old'];
// how many of the daily pages may go to priority pages: none for 1–2 pages a day, 1 for 3–9, then one per
// five, at most 4 — always less than the daily amount
export const reserveOf=n=>n>=5?Math.min(4,Math.floor(n/5)):n>=3?1:0;
const daysBetween=(a,b)=>Math.round((a-b)/DAY);

// What is known about each page (index 1..604): d = day of its last page review (0 = never in the app),
// nd = day it was last memorized as new (0 = unknown / before the app), r = the user's last rating
// (3 متقن, 2 متوسط, 1 ضعيف, 0 none), marks = mistake marks on it, flag = it carries «يحتاج تثبيتًا»
export function pagesInfo(st){
  const d=new Float64Array(PAGES+1),nd=new Float64Array(PAGES+1),r=new Uint8Array(PAGES+1),marks=new Uint16Array(PAGES+1),flag=new Uint8Array(PAGES+1);
  for(const e of st.log){
    const day=startOfDay(e.ts);
    if(e.t==='r'&&e.k==='p'){for(let q=e.pf;q<=e.pt;q++)if(day>d[q])d[q]=day;}
    else if(e.t==='r'){for(let q=pageOf(e.a);q<=pageOf(e.b);q++)if(e.a<=pageStart(q)&&e.b>=pageEnd(q)&&day>d[q])d[q]=day;}   // a verse-range review counts for the pages it covers whole
    else if(e.t==='n'){for(let q=pageOf(e.a);q<=pageOf(e.b);q++)if(day>nd[q])nd[q]=day;}
  }
  for(const[q,x]of Object.entries(st.ratings||{}))r[q]=x.r;
  for(const m of st.mistakes||[])marks[pageOf(m.v)]++;
  for(const w of st.weak||[])for(let q=pageOf(w.a);q<=pageOf(w.b);q++)flag[q]=1;
  return{d,nd,r,marks,flag};
}
// pages that new memorization touched in the last 7 days: they belong to «مراجعة الجديد», not here
function recentPages(news,day){
  const s=new Set();
  news.forEach(e=>{if(e.ts>=day-7*DAY&&e.ts<=day)for(let q=pageOf(e.a);q<=pageOf(e.b);q++)s.add(q);});
  return s;
}
// the priority pages of a day, most urgent first: [{q, why, days, n}]
export function candidates(p,m,news,day,info,ptr=0){
  const recent=recentPages(news,day),out=[];
  let len=0;for(let q=1;q<=PAGES;q++)if(pageAny(m,q))len++;
  // how many days until the cycle reaches a page on its own
  const order=[];for(let q=1;q<=PAGES;q++)if(pageAny(m,q)&&!recent.has(q))order.push(q);
  const first=order.findIndex(q=>q>ptr),at=new Map(order.map((q,i)=>[q,i]));
  const daysAway=q=>{const i=at.get(q),k=first<0?i:(i-first+order.length)%order.length;return Math.floor(k/Math.max(1,p.review));};
  const oldAfter=Math.max(OLD_MIN,2*Math.ceil(len/Math.max(1,p.review)));
  for(let q=1;q<=PAGES;q++){
    if(!pageAny(m,q)||recent.has(q)||info.d[q]>=day)continue;
    const d=info.d[q],nd=info.nd[q],last=Math.max(d,nd),since=last?daysBetween(day,last):Infinity,sinceRev=d?daysBetween(day,d):Infinity;
    let why=null,days=0,n=0;
    if(info.r[q]===1&&sinceRev>=WEAK_AFTER){why='weak';days=sinceRev;}
    else if(nd&&d<nd&&daysBetween(day,nd)<=FRESH_WINDOW&&daysAway(q)>FRESH_FAR){why='fresh';days=daysBetween(day,nd);}
    else if((info.marks[q]||info.flag[q])&&since>=MARKS_AFTER){why='marks';days=since;n=info.marks[q];}
    else if(info.r[q]===2&&sinceRev>=MID_AFTER){why='mid';days=sinceRev;}
    else if(d&&sinceRev>=oldAfter){why='old';days=sinceRev;}
    if(why)out.push({q,why,days:Number.isFinite(days)?days:0,n});
  }
  return out.sort((x,y)=>TIERS.indexOf(x.why)-TIERS.indexOf(y.why)||y.days-x.days||x.q-y.q);
}
// Today's old review: the cycle part {pf,pt} (or null when nothing is old yet) and the priority pages
// that ride along. With no ratings, marks or flags, this is exactly the plain cycle.
export function planOld(p,m,ptr,news,day,info){
  const cand=candidates(p,m,news,day,info,ptr);
  let k=Math.min(reserveOf(p.review),cand.length),cycle=null,extra=[];
  for(let i=0;i<5;i++){
    cycle=pickOld({...p,review:p.review-k},m,ptr,news,day);
    if(!cycle)return{cycle:null,extra:[]};
    extra=cand.filter(c=>c.q<cycle.pf||c.q>cycle.pt).slice(0,k);
    if(extra.length===k)break;
    k=extra.length;
  }
  return{cycle,extra};
}
// consecutive pages as runs: [12,13,40] → [[12,13],[40,40]]
export function runs(pages){
  const out=[];for(const q of [...pages].sort((a,b)=>a-b)){const l=out[out.length-1];if(l&&q===l[1]+1)l[1]=q;else out.push([q,q]);}
  return out;
}
// «حال المحفوظ»: where each memorized page stands. needs = asks for consolidation; stale = long since its
// last review; solid = rated «متقن» and reviewed in time; fine = in its turn; unseen = not reviewed in the app yet
export function health(p,m,info,day=startOfDay()){
  const g={solid:[],needs:[],stale:[],fine:[],unseen:[]};let len=0;
  for(let q=1;q<=PAGES;q++)if(pageAny(m,q))len++;
  const staleAfter=Math.max(OLD_MIN,2*Math.ceil(len/Math.max(1,p?p.review:5)));
  for(let q=1;q<=PAGES;q++){
    if(!pageAny(m,q))continue;
    const d=info.d[q],since=d?daysBetween(day,d):Infinity;
    if(info.r[q]===1||info.marks[q]||info.flag[q])g.needs.push(q);
    else if(!d)g.unseen.push(q);
    else if(since>=staleAfter)g.stale.push(q);
    else if(info.r[q]===3)g.solid.push(q);
    else g.fine.push(q);
  }
  return{...g,staleAfter,total:len};
}
