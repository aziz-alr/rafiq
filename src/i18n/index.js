import {S, S_EN, sa, pageOf, rubOfVerse} from '../data/quran.js';
import {dayGap} from '../core/time.js';
import {AMOUNTS} from '../core/sanitize.js';
import BASE from './en.js';
import EXTRA from './en-extra.js';
const DICT={...BASE,...EXTRA};

export let LANG='ar';
export function setLangCode(l){LANG=l==='en'?'en':'ar';}
export const EN=()=>LANG==='en';
export const L=(ar,en)=>EN()?en:ar;
export const LOC=()=>EN()?'en-GB':'ar-EG';
export const T=s=>EN()&&typeof s==='string'&&Object.prototype.hasOwnProperty.call(DICT,s)?DICT[s]:s;
export const nameOf=i=>EN()?S_EN[i-1]:S[i-1].name;
export const RUB_AR=['الربع الأول','الربع الثاني','الربع الثالث','الربع الرابع'];
export const RUB_EN=['1st quarter','2nd quarter','3rd quarter','4th quarter'];
export const rubName=i=>(EN()?RUB_EN:RUB_AR)[i];
// «الجزء ٢٩ · الحزب ٥٧ · الربع الثاني»
export function locText(gi){const q=rubOfVerse(gi);return L(`الجزء ${fmt(Math.ceil(q/8))} · الحزب ${fmt(Math.ceil(q/4))}`,`Juz ${fmt(Math.ceil(q/8))} · Hizb ${fmt(Math.ceil(q/4))}`)+' · '+rubName((q-1)%4);}
export const fmt=n=>Number(n).toLocaleString(EN()?'en-US':'ar-EG',{maximumFractionDigits:1});
export const pct=n=>Number(n).toLocaleString(EN()?'en-US':'ar-EG',{maximumFractionDigits:1})+(EN()?'%':'٪');
export function unit(n,one,two,few){if(n===1)return one;if(n===2)return two;const t=Math.floor(n)===n&&n>=3&&n<=10;return fmt(n)+' '+(t?few:one);}
export const UNITS={verse:['آية','آيتان','آيات','verse','verses'],page:['صفحة','صفحتان','صفحات','page','pages'],day:['يوم','يومين','أيام','day','days'],juz:['جزء','جزءان','أجزاء','juz','juz'],student:['طالب','طالبين','طلاب','student','students'],line:['سطر','سطران','أسطر','line','lines']};
export function cnt(n,k){const u=UNITS[k];return EN()?fmt(n)+' '+(n===1?u[3]:u[4]):unit(n,u[0],u[1],u[2]);}
export const verses=n=>cnt(n,'verse');
export const pages=n=>n===0.5?L('نصف صفحة','half a page'):cnt(n,'page');
export const perWeek=n=>EN()?cnt(n,'day')+' per week':unit(n,'يوم','يومان','أيام')+' في الأسبوع';
export const pagesRange=(pf,pt)=>pf===pt?L('صفحة ','Page ')+fmt(pf):L('الصفحات ','Pages ')+fmt(pf)+'–'+fmt(pt);
export const saText=gi=>{const[s,a]=sa(gi);return `${nameOf(s)} ${fmt(a)}`;};
export function rangeText(a,b){const[s1,a1]=sa(a),[s2,a2]=sa(b);return s1===s2?L(`سورة ${nameOf(s1)} ${fmt(a1)}–${fmt(a2)}`,`${nameOf(s1)} ${fmt(a1)}–${fmt(a2)}`):L(`من ${nameOf(s1)} ${fmt(a1)} إلى ${nameOf(s2)} ${fmt(a2)}`,`${nameOf(s1)} ${fmt(a1)} to ${nameOf(s2)} ${fmt(a2)}`);}
export function pagesText(a,b){return pagesRange(pageOf(a),pageOf(b));}
export const reviewText=n=>pages(n)+(n===5?L(' (ربع جزء)',' (quarter juz)'):n===10?L(' (نصف جزء)',' (half juz)'):n===20?L(' (جزء كامل)',' (full juz)'):'');
export const DAY_AR=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
export const DAY_EN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const dayName=i=>(EN()?DAY_EN:DAY_AR)[i];
export const scopeText=p=>p.prior.length===30?L('القرآن كاملًا','the whole Quran'):p.prior.length===1?L('الجزء ','Juz ')+fmt(p.prior[0]):cnt(p.prior.length,'juz');
export function goalText(gl){
  if(gl.type==='all')return L('القرآن كاملًا','The whole Quran');
  if(gl.type==='juz')return gl.from===gl.to?L('الجزء ','Juz ')+fmt(gl.from):L(`من الجزء ${fmt(gl.from)} إلى ${fmt(gl.to)}`,`Juz ${fmt(gl.from)} to ${fmt(gl.to)}`);
  return gl.from===gl.to?L('سورة ','Surah ')+nameOf(gl.from):L(`من سورة ${nameOf(gl.from)} إلى سورة ${nameOf(gl.to)}`,`${nameOf(gl.from)} to ${nameOf(gl.to)}`);
}
export const amountText=p=>T((AMOUNTS.find(a=>a.u===p.unit&&a.n===p.amount)||{}).t);
export const totalsLine=tt=>[tt.newVerses?L('حفظ ','memorized ')+verses(tt.newVerses):'',tt.recentRanges.length?L('مراجعة الجديد','recent review'):'',tt.revPages?L('مراجعة ','reviewed ')+pages(tt.revPages):''].filter(Boolean).join(' · ');
export function expectText(days){
  if(days<=0)return L('اليوم','today');
  if(days<45)return EN()?'in '+cnt(days,'day'):'خلال '+(days<=10?unit(days,'يوم','يومين','أيام'):fmt(days)+' يومًا');
  const d=new Date();d.setDate(d.getDate()+days);
  return L('تقريبًا في ','around ')+d.toLocaleDateString(LOC(),{month:'long',year:'numeric'});
}

export const inDays=n=>EN()?' in '+cnt(n,'day'):` في ${n>10?fmt(n)+' يومًا':unit(n,'يوم واحد','يومين','أيام')}`;
export const DAY_FMTS={};
export const DAY_FMT={format:d=>(DAY_FMTS[LANG]||(DAY_FMTS[LANG]=new Intl.DateTimeFormat(LOC(),{weekday:'long',day:'numeric',month:'long'}))).format(d)};
export const relDay=ts=>{const g=dayGap(Date.now(),ts);return g===0?L('اليوم','today'):g===1?L('أمس','yesterday'):g<=7?L(`قبل ${unit(g,'يوم','يومين','أيام')}`,`${cnt(g,'day')} ago`):DAY_FMT.format(new Date(ts));};
