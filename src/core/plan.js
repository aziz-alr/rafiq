import {pagesInfo, planOld} from './review.js';
import {S, TOTAL, PAGES, g, pageStart, pageEnd, sa, pageOf, surahEnd, RUB_G, rubOfVerse, juzA, juzB} from '../data/quran.js';
import {dayGap, DAY, startOfDay} from './time.js';
import {state} from './store.js';

export const newId=()=>Math.max(Date.now(),...state.log.map(x=>x.id+1));
// ---------- memorization model ----------
export function memo(){
  const m=new Uint8Array(TOTAL);
  state.log.forEach(e=>{if(e.t==='n')for(let i=e.a;i<=e.b;i++)m[i]=1;});
  (state.plan?.prior||[]).forEach(j=>{for(let i=juzA(j);i<=juzB(j);i++)m[i]=1;});
  return m;
}
export const countIn=(m,a,b)=>{let c=0;for(let i=a;i<=b;i++)c+=m[i];return c;};
export const pageFull=(m,p)=>countIn(m,pageStart(p),pageEnd(p))===pageEnd(p)-pageStart(p)+1;
export function goalRange(gl){
  if(gl.type==='juz')return[juzA(gl.from),juzB(gl.to)];
  if(gl.type==='surah')return[g(gl.from,1),g(gl.to,S[gl.to-1].verses)];
  return[0,TOTAL-1];
}
export function planSeq(p){
  const[ga,gb]=goalRange(p.goal);
  if(p.dir==='f')return[[ga,gb]];
  const out=[],s1=sa(ga)[0],s2=sa(gb)[0];
  for(let s=s2;s>=s1;s--)out.push([Math.max(ga,g(s,1)),Math.min(gb,g(s,S[s-1].verses))]);
  return out;
}
export function nextNew(p,m){
  for(const[a,b]of planSeq(p)){
    for(let i=a;i<=b;i++){
      if(m[i])continue;
      let end;
      if(p.unit==='s')end=Math.min(b,surahEnd(i));
      else if(p.unit==='v'){
        const se=Math.min(b,surahEnd(i));end=Math.min(i+p.amount-1,se);
        if(se-end<=Math.floor(p.amount/2))end=se; // don't leave one or two verses alone for the next day
        if(p.rubStop){                           // optional: never start a new rub' the same day
          const q=rubOfVerse(i),qe=q<240?RUB_G[q]-1:TOTAL-1;
          if(end>qe)end=qe;
          else if(qe<=se&&qe-end<=Math.floor(p.amount/2))end=qe; // and don't leave a verse or two of the rub' for tomorrow
        }
      }
      else{
        const pg=pageOf(i);
        if(p.amount<1){const ps=pageStart(pg),pe=pageEnd(pg),half=ps+Math.ceil((pe-ps+1)/2)-1;end=i<=half?half:pe;}
        else end=pageEnd(Math.min(PAGES,pg+p.amount-1));
        end=Math.min(end,b);
      }
      for(let j=i;j<=end;j++)if(m[j]){end=j-1;break;}
      return{a:i,b:end};
    }
  }
  return null;
}
export function mergeRanges(list){
  const r=list.map(x=>[x.a,x.b]).sort((x,y)=>x[0]-y[0]),out=[];
  for(const[a,b]of r){const l=out[out.length-1];if(l&&a<=l[1]+1)l[1]=Math.max(l[1],b);else out.push([a,b]);}
  return out;
}
export function recentRanges(){
  const t0=startOfDay(),from=t0-7*DAY;
  return mergeRanges(state.log.filter(e=>e.t==='n'&&e.ts>=from&&e.ts<t0));
}
// "old" = fully memorized pages not touched by new memorization in the last 7 days
export function pickOld(p,m,ptr,news,day){
  const recentPages=new Set();
  news.forEach(e=>{if(e.ts>=day-7*DAY&&e.ts<=day)for(let q=pageOf(e.a);q<=pageOf(e.b);q++)recentPages.add(q);});
  const list=[];for(let q=1;q<=PAGES;q++)if(!recentPages.has(q)&&pageAny(m,q))list.push(q);
  if(!list.length)return null;
  const set=new Set(list);
  let start=list.find(q=>q>ptr);if(start==null)start=list[0];
  let end=start;while(end-start+1<p.review&&set.has(end+1))end++;
  return{pf:start,pt:end};
}
export const loggedNew=()=>state.log.filter(e=>e.t==='n').map(e=>({ts:startOfDay(e.ts),a:e.a,b:e.b}));
export function oldReview(p,m){return pickOld(p,m,state.revPtr,loggedNew(),startOfDay());}

// Rest days follow the plan's days per week, in Kuwait's weekend order: Fri, Sat, then Thu, Wed.
export const REST_ORDER=[5,6,4,3,2,1];
export const restDaysOf=p=>REST_ORDER.slice(0,7-p.days);
export function buildSchedule(p,n){
  const m=memo(),news=loggedNew(),rest=restDaysOf(p),t0=startOfDay(),out=[],info=pagesInfo(state);
  let ptr=state.revPtr;
  for(let d=0;d<n;d++){
    const date=new Date(t0);date.setDate(date.getDate()+d);
    const day=startOfDay(date.getTime()),today=d===0;
    const row={day,date,today,rest:!today&&rest.includes(date.getDay()),news:[],recent:[],old:null,extra:[],goalDone:false,doneNew:false,doneOld:false};
    let nx=null;
    if(!row.rest){
      if(p.mode==='review'){}
      else if(today&&doneToday('new')){
        row.doneNew=true;
        row.news=state.log.filter(e=>(e.task==='new'||e.task==='extra')&&e.ts>=t0).sort((x,y)=>x.ts-y.ts).map(e=>({a:e.a,b:e.b}));
      }else{
        nx=nextNew(p,m);
        if(nx)row.news=[nx];else row.goalDone=true;
      }
      row.recent=p.mode==='review'?[]:mergeRanges(news.filter(x=>x.ts>=day-7*DAY&&x.ts<day));
      const od=today&&doneToday('old');
      if(od){row.old={pf:od.pf,pt:od.pt};row.doneOld=true;row.extra=state.log.filter(e=>e.grp===od.grp&&e.task==='oldp').flatMap(e=>{const l=[];for(let q=e.pf;q<=e.pt;q++)l.push({q});return l;});}
      else{
        // the same choice «اليوم» will make that day, assuming each day's review is done and nothing is re-rated
        const t=planOld(p,m,ptr,news,day,info);
        if(t.cycle){row.old=t.cycle;row.extra=t.extra;ptr=t.cycle.pt;for(let q=t.cycle.pf;q<=t.cycle.pt;q++)info.d[q]=day;t.extra.forEach(x=>{info.d[x.q]=day;});}
      }
      // the day's own new portion counts as memorized only from the next day on — exactly what «اليوم»
      // shows that morning, before anything is recorded
      if(nx){for(let i=nx.a;i<=nx.b;i++)m[i]=1;news.push({ts:day,a:nx.a,b:nx.b});}
    }
    out.push(row);
  }
  return out;
}
export const pageAny=(m,q)=>countIn(m,pageStart(q),pageEnd(q))>0;
export const fullPages=m=>{const l=[];for(let q=1;q<=PAGES;q++)if(pageAny(m,q))l.push(q);return l;};
// first and last memorized verse inside a page span (what is actually to be reviewed)
export function memSpan(m,pf,pt){let a=pageStart(pf),b=pageEnd(pt);while(a<b&&!m[a])a++;while(b>a&&!m[b])b--;return[a,b];}
// consolidation cycle: how far the review pointer has gone through all memorized pages
export function cycleStats(p,m){
  const list=fullPages(m),len=list.length||1,pos=list.filter(q=>q<=state.revPtr).length;
  const left=len-pos,days=Math.ceil(Math.ceil(left/p.review)*7/p.days),full=Math.ceil(Math.ceil(len/p.review)*7/p.days);
  return{ratio:pos/len,left,days,full,len};
}
export function goalStats(p,m){
  // progress is measured in the plan's own unit (verses or pages)
  const[ga,gb]=goalRange(p.goal);
  let total,left;
  if(p.unit==='v'){total=gb-ga+1;left=total-countIn(m,ga,gb);}
  else if(p.unit==='s'){total=0;left=0;for(let s=sa(ga)[0];s<=sa(gb)[0];s++){const a=Math.max(ga,g(s,1)),b=Math.min(gb,g(s,S[s-1].verses));total++;const c=countIn(m,a,b);left+=c===b-a+1?0:1-c/(b-a+1);}}
  else{total=0;left=0;for(let q=pageOf(ga);q<=pageOf(gb);q++){const a=Math.max(ga,pageStart(q)),b=Math.min(gb,pageEnd(q)),size=pageEnd(q)-pageStart(q)+1;total+=(b-a+1)/size;left+=(b-a+1-countIn(m,a,b))/size;}}
  const studyDays=Math.ceil(left/p.amount-1e-9);
  const days=Math.ceil(studyDays*7/p.days);
  return{ratio:total?1-left/total:1,left,days};
}
export const doneToday=task=>state.log.find(e=>e.task===task&&e.ts>=startOfDay());
// Streak: consecutive days with any recorded wird (new or review). Rest days chosen in the plan
// (7 − days per week) may pass without breaking it; with no plan or a 7-day plan every day counts.
export function streakInfo(){
  const days=[...new Set(state.log.map(e=>startOfDay(e.ts)))].sort((a,b)=>b-a);
  if(!days.length)return{n:0,today:false,rest:0};
  const rest=state.plan?7-state.plan.days:0,now=Date.now();
  const sinceLast=dayGap(now,days[0]);
  if(sinceLast-1>rest)return{n:0,today:false,rest};
  let n=1;for(let i=1;i<days.length;i++){if(dayGap(days[i-1],days[i])-1<=rest)n++;else break;}
  return{n,today:sinceLast===0,rest};
}
