import {S, TOTAL, PAGES, g, pageStart, pageEnd, sa} from '../data/quran.js';
import {DAY} from './time.js';
import {PERSONAL} from '../config.js';

// ---------- state (everything from storage is untrusted) ----------
export const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
export const AMOUNTS=[{u:'v',n:3,t:'٣ آيات'},{u:'v',n:5,t:'٥ آيات'},{u:'v',n:10,t:'١٠ آيات'},{u:'s',n:1,t:'سورة كاملة'},{u:'p',n:0.5,t:'نصف صفحة'},{u:'p',n:1,t:'صفحة'},{u:'p',n:2,t:'صفحتان'}];
export const REVIEW_OPTS=[1,2,5,10,20];
export function cleanPlan(p){
  if(!p||typeof p!=='object')return null;
  const gl=p.goal||{};
  let goal;
  if(gl.type==='all'||p.mode==='review')goal={type:'all'};
  else if(gl.type==='juz'&&isInt(gl.from,1,30)&&isInt(gl.to,gl.from,30))goal={type:'juz',from:gl.from,to:gl.to};
  else if(gl.type==='surah'&&isInt(gl.from,1,114)&&isInt(gl.to,gl.from,114))goal={type:'surah',from:gl.from,to:gl.to};
  else return null;
  const dir=p.dir==='r'?'r':'f';
  let am=AMOUNTS.find(a=>a.u===p.unit&&a.n===p.amount)||AMOUNTS[1];
  if(dir==='r'&&am.u==='p')am=AMOUNTS[1];
  const prior=Array.isArray(p.prior)?[...new Set(p.prior.filter(j=>isInt(j,1,30)))].sort((a,b)=>a-b):[];
  // mode 'review' = consolidation only (no new memorization): needs at least one memorized juz
  const mode=p.mode==='review'?'review':'new';
  if(mode==='review'&&!prior.length)return null;
  return{goal,dir,unit:am.u,amount:am.n,days:isInt(p.days,1,7)?p.days:5,prior,review:isInt(p.review,1,100)?p.review:5,mode,rubStop:am.u==='v'&&p.rubStop===true};
}
export function cleanLog(list){
  const out=[],ids=new Set();
  for(const raw of Array.isArray(list)?list:[]){
    if(!raw||typeof raw!=='object')continue;
    let e=raw;
    if(e.a==null&&isInt(e.surahId,1,114)){const n=S[e.surahId-1].verses;if(!isInt(e.from,1,n)||!isInt(e.to,e.from,n))continue;e={id:e.id,ts:e.ts,k:'v',a:g(e.surahId,e.from),b:g(e.surahId,e.to)};}
    if(!['v','p','g'].includes(e.k))continue;
    if(!isInt(e.a,0,TOTAL-1)||!isInt(e.b,e.a,TOTAL-1))continue;
    const r={id:0,ts:Number.isFinite(e.ts)&&e.ts>0?e.ts:Date.now(),k:e.k,a:e.a,b:e.b,t:e.t==='r'?'r':'n'};
    if(e.k==='p'){if(!isInt(e.pf,1,PAGES)||!isInt(e.pt,e.pf,PAGES)||pageStart(e.pf)!==e.a||pageEnd(e.pt)!==e.b)continue;r.pf=e.pf;r.pt=e.pt;}
    else if(e.k==='v'&&sa(e.a)[0]!==sa(e.b)[0])continue;
    if(['new','extra','recent','old','oldx','oldp'].includes(e.task))r.task=e.task;
    if(Number.isSafeInteger(e.grp)&&e.grp>0)r.grp=e.grp;
    let id=Number.isSafeInteger(e.id)&&e.id>0?e.id:r.ts;while(ids.has(id))id++;ids.add(id);r.id=id;out.push(r);
  }
  return out;
}
export function cleanRatings(o){
  const out={};
  if(o&&typeof o==='object'&&!Array.isArray(o))for(const[k,v]of Object.entries(o)){
    const q=Number(k);if(!isInt(q,1,PAGES)||!v||![1,2,3].includes(v.r))continue;
    out[q]={r:v.r,at:isInt(v.at,0,8.64e15)?v.at:0};
  }
  return out;
}
export function cleanMistakes(list){
  const seen=new Set(),out=[];
  for(const m of Array.isArray(list)?list:[]){
    if(!m||!isInt(m.v,0,TOTAL-1)||seen.has(m.v))continue;seen.add(m.v);
    out.push({v:m.v,at:isInt(m.at,0,8.64e15)?m.at:0});if(out.length>=3000)break;
  }
  return out;
}
export function cleanState(s){
  if(!s||typeof s!=='object')s={};
  const out={
    tab:['today','plan','log','guide','halaqa'].includes(s.tab)?s.tab:'today',
    lang:s.lang==='en'?'en':'ar',
    mode:s.mode==='p'?'p':'v',kind:s.kind==='r'?'r':'n',
    surahId:isInt(s.surahId,1,114)?s.surahId:1,
    plan:cleanPlan(s.plan),revPtr:isInt(s.revPtr,0,PAGES)?s.revPtr:0,
    log:cleanLog(s.log),
    rep:s.rep&&typeof s.rep==='object'&&typeof s.rep.key==='string'&&/^\d+-\d+$/.test(s.rep.key)&&isInt(s.rep.count,0,9999)&&[10,20,40].includes(s.rep.target)&&isInt(s.rep.day,0,8.64e15)?{key:s.rep.key,count:s.rep.count,target:s.rep.target,day:s.rep.day}:null,
    backSeen:isInt(s.backSeen,0,8.64e15)?s.backSeen:0,
    // how the app is used: personal (default for existing users), a student in a halaqa, or its teacher
    role:null,   // set below
    profile:{name:cleanText(s.profile&&s.profile.name),halaqa:cleanText(s.profile&&s.profile.halaqa)},
    sid:typeof s.sid==='string'&&/^[a-z0-9]{8,16}$/.test(s.sid)?s.sid:randId(),
    students:cleanStudents(s.students),
    // notes received from the teacher (student side)
    notes:(Array.isArray(s.notes)?s.notes:[]).slice(0,30).map(n=>n&&typeof n==='object'?{text:cleanText(n.text,300),from:cleanText(n.from),at:isInt(n.at,0,8.64e15)?n.at:0,seen:!!n.seen}:null).filter(n=>n&&n.text),
    weak:(Array.isArray(s.weak)?s.weak:[]).slice(0,200).filter(w=>w&&isInt(w.a,0,TOTAL-1)&&isInt(w.b,w.a,TOTAL-1)).map(w=>({a:w.a,b:w.b,at:isInt(w.at,0,8.64e15)?w.at:0})),
    lastBackup:isInt(s.lastBackup,0,8.64e15)?s.lastBackup:0,
    backupNag:isInt(s.backupNag,0,8.64e15)?s.backupNag:0,
    reviewOnlyDay:isInt(s.reviewOnlyDay,0,8.64e15)?s.reviewOnlyDay:0,
    reciter:['husary','husary_muallim','minshawi','minshawi_muallim'].includes(s.reciter)?s.reciter:'husary',
    ayahRep:[1,2,3,5,7,10].includes(s.ayahRep)?s.ayahRep:1,
    recGap:[0,1,2].includes(s.recGap)?s.recGap:0,              // pause after each verse: none, the verse's length, or twice that
    recRate:[0.75,1,1.25,1.5].includes(s.recRate)?s.recRate:1,  // playback speed
    savedAt:isInt(s.savedAt,0,8.64e15)?s.savedAt:0,
    // verses the user marked as a mistake while self-testing in the mushaf (one mark per verse)
    mistakes:cleanMistakes(s.mistakes),
    // the user's own rating of each page after reviewing it: {page:{r:3 متقن | 2 متوسط | 1 ضعيف, at}}
    ratings:cleanRatings(s.ratings),
    rateSkip:isInt(s.rateSkip,0,8.64e15)?s.rateSkip:0,
    mushafPage:isInt(s.mushafPage,1,PAGES)?s.mushafPage:0
  };
  // how the app is used: personal, a student in a halaqa, or its teacher. Someone who already has a plan
  // or a log from an older version is a personal user; a brand-new visitor chooses on the first screen.
  out.role=['personal','student','teacher'].includes(s.role)?s.role:(out.plan||out.log.length?'personal':null);
  // the personal edition has no halaqa: everyone is a personal user from the first screen
  if(PERSONAL)out.role='personal';
  const st=s.settings&&typeof s.settings==='object'?s.settings:{};
  out.settings={
    // «الحلقات»: on by default only for those who already use it; switching it off hides the halaqa
    // screens and never deletes students, notes or the profile
    halaqa:PERSONAL?false:typeof st.halaqa==='boolean'?st.halaqa:(out.role==='student'||out.role==='teacher'||out.students.length>0),
    streak:st.streak===true,                               // the day counter is opt-in
    dayStart:isInt(st.dayStart,0,12)?st.dayStart:0,        // hour at which «today» begins
    remind:typeof st.remind==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(st.remind)?st.remind:'',
    movedSeen:isInt(st.movedSeen,0,8.64e15)?st.movedSeen:0,
    mushafSize:isInt(st.mushafSize,0,2)?st.mushafSize:1      // text size in the mushaf view
  };
  return out;
}
// free text (names): trimmed, single spaces, no control characters, max length; always rendered as text
export function cleanText(v,max=40){return typeof v==='string'?v.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,max):'';}
export function randId(){const a=new Uint8Array(8);(globalThis.crypto||{}).getRandomValues?globalThis.crypto.getRandomValues(a):a.forEach((_,i)=>a[i]=Math.random()*256|0);return Array.from(a,x=>(x%36).toString(36)).join('')+Date.now().toString(36).slice(-4);}
export const okRange=r=>Array.isArray(r)&&r.length===2&&isInt(r[0],0,TOTAL-1)&&isInt(r[1],r[0],TOTAL-1);
// a student's report, as received by the teacher (untrusted input)
export function cleanReport(o){
  if(!o||typeof o!=='object'||o.app!=='rafiq-hifz'||o.kind!=='report')return null;
  if(typeof o.sid!=='string'||!/^[a-z0-9]{8,16}$/.test(o.sid))return null;
  const name=cleanText(o.name);if(!name)return null;
  if(!isInt(o.at,0,Date.now()+DAY))return null;
  const pl=o.goal?cleanPlan({goal:o.goal,dir:o.dir,unit:o.unit,amount:o.amount,days:5,prior:o.prior,review:5,mode:o.mode}):null;
  const days=Array.isArray(o.days)?o.days.slice(0,7).map(d=>d&&typeof d==='object'&&isInt(d.d,0,8.64e15)?{d:d.d,n:(Array.isArray(d.n)?d.n:[]).filter(okRange).slice(0,40),r:(Array.isArray(d.r)?d.r:[]).filter(okRange).slice(0,40)}:null).filter(Boolean):[];
  return{app:'rafiq-hifz',kind:'report',sid:o.sid,name,halaqa:cleanText(o.halaqa),at:o.at,
    goal:pl?pl.goal:null,dir:pl?pl.dir:null,unit:pl?pl.unit:null,amount:pl?pl.amount:null,mode:pl?pl.mode:null,scope:pl&&pl.mode==='review'?pl.prior.length:0,
    revPtr:isInt(o.revPtr,0,PAGES)?o.revPtr:0,
    ratio:typeof o.ratio==='number'&&o.ratio>=0&&o.ratio<=1?o.ratio:null,
    next:o.next&&okRange([o.next.a,o.next.b])?{a:o.next.a,b:o.next.b}:null,
    streak:isInt(o.streak,0,99999)?o.streak:0,last:isInt(o.last,0,Date.now()+DAY)?o.last:0,days};
}
// the teacher's listening log for one student: what was heard, where the mistakes were, a note
export function cleanSessions(list){
  const out=[];
  for(const x of Array.isArray(list)?list.slice(0,300):[]){
    if(!x||typeof x!=='object'||!okRange([x.a,x.b])||!isInt(x.at,0,8.64e15))continue;
    const marks=[...new Set((Array.isArray(x.marks)?x.marks:[]).filter(v=>isInt(v,x.a,x.b)))].sort((p,q)=>p-q).slice(0,120);
    out.push({id:Number.isSafeInteger(x.id)&&x.id>0?x.id:x.at,at:x.at,t:x.t==='r'?'r':'n',a:x.a,b:x.b,res:[1,2,3].includes(x.res)?x.res:0,marks,note:cleanText(x.note,300)});
  }
  return out;
}
export function cleanStudents(list){
  const out=[],seen=new Set();
  for(const s of Array.isArray(list)?list.slice(0,300):[]){
    const r=cleanReport(s&&s.report);if(!r||seen.has(r.sid))continue;seen.add(r.sid);
    const note=s.note&&typeof s.note==='object'&&cleanText(s.note.text,300)?{text:cleanText(s.note.text,300),at:isInt(s.note.at,0,8.64e15)?s.note.at:0}:null;
    const sp=s.planSent&&typeof s.planSent==='object'?cleanPlan(s.planSent.plan||{}):null;
    const planSent=sp?{plan:sp,at:isInt(s.planSent.at,0,8.64e15)?s.planSent.at:0}:null;
    out.push({report:r,receivedAt:isInt(s.receivedAt,0,Date.now()+DAY)?s.receivedAt:r.at,note,planSent,sessions:cleanSessions(s.sessions)});
  }
  return out;
}
