import {EN, L, unit, cnt} from '../i18n/index.js';
import {$, h, toast, askConfirm} from './dom.js';
import {cleanState} from '../core/sanitize.js';
import {streakInfo} from '../core/plan.js';
import {showTab, renderAll} from './nav.js';
import {state, setState} from '../core/store.js';
import {toCode, b64json} from '../core/codes.js';
import {setLang} from './lang.js';
import {ui} from './state.js';

// ---------- backup & restore (100% on-device) ----------
export async function getDownloads(){
  try{if(window.claude&&typeof window.claude.use==='function')return await window.claude.use('downloads');}catch(e){}
  return null;
}
export function backupData(){
  return{app:'rafiq-hifz',version:1,exportedAt:new Date().toISOString(),streakDays:streakInfo().n,plan:state.plan,revPtr:state.revPtr,log:state.log,role:state.role,profile:state.profile,sid:state.sid,students:state.students,
    weak:state.weak,notes:state.notes,settings:state.settings,mistakes:state.mistakes,ratings:state.ratings};   // optional keys; older versions ignore them
}
export async function exportBackup(){
  const d=new Date(),stamp=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const filename=`rafiq-hifz-backup-${stamp}.json`;
  const data=JSON.stringify(backupData());
  toast('جارٍ تجهيز الملف…');
  const dl=await getDownloads();
  if(dl){
    try{await dl.save({filename,data});state.lastBackup=Date.now();renderAll();toast('حُفظت النسخة الاحتياطية');}
    catch(e){const c=e&&e.code;toast(c==='declined'?'أُلغي حفظ الملف':c==='rate_limited'?'انتظر لحظة ثم حاول مرة أخرى':'تعذّر حفظ الملف هنا');}
    return;
  }
  // outside claude.ai (a normal browser): a regular download
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  const a=h('a',{href:url,download:filename});document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  state.lastBackup=Date.now();renderAll();
  toast('جُهّز ملف النسخة الاحتياطية');
}
// Replace the data on this device with a backup object (from a file, from the «انتقلنا» link, or from an
// automatic daily snapshot) — always after an explicit confirmation, and with «تراجع».
export async function restoreObject(obj,what){
  if(!obj||typeof obj!=='object'||(obj.app!=null&&obj.app!=='rafiq-hifz')){toast('هذا الملف ليس نسخة من رفيق حفظ القرآن',null,true);return false;}
  if(obj.kind==='report'){toast('هذا تقرير طالب وليس نسخة احتياطية؛ أضِفه من «حلقتي»',null,true);return false;}
  const next=cleanState({...state,plan:obj.plan,revPtr:obj.revPtr,log:obj.log,tab:'today',rep:null,backSeen:0,
    role:obj.role??state.role,profile:obj.profile??state.profile,sid:obj.sid??state.sid,students:obj.students??state.students,weak:obj.weak??state.weak,notes:obj.notes??state.notes,mistakes:obj.mistakes??state.mistakes,ratings:obj.ratings??state.ratings,
    // a backup from an older version has no settings: «الحلقات» then follows the restored role and students
    settings:obj.settings??{...state.settings,halaqa:undefined}});
  if(!next.plan&&!next.log.length&&!next.students.length){toast('لم أجد في الملف خطة أو سجلًا صالحًا',null,true);return false;}
  const desc=EN()?(next.plan?'a plan and ':'')+cnt(next.log.length,'line')+' in the log':(next.plan?'خطة و':'')+unit(next.log.length,'سطر','سطران','أسطر')+' في السجل';
  const q=what==='snapshot'?L(`ستحل هذه اللقطة (${desc}) محل بياناتك الحالية على هذا الجهاز. متابعة؟`,`This snapshot (${desc}) will replace your current data on this device. Continue?`)
    :L(`ستحل هذه النسخة (${desc}) محل بياناتك الحالية على هذا الجهاز. متابعة؟`,`This backup (${desc}) will replace your current data on this device. Continue?`);
  if(!await askConfirm(q,'استعادة'))return false;
  const prev=state;setState(next);ui.planEditing=false;ui.draft=null;
  setLang(state.lang);showTab('today');
  toast('استُعيدت نسختك بنجاح',()=>{setState(prev);setLang(prev.lang);showTab(prev.tab);toast('أُعيدت بياناتك السابقة');});
  return true;
}
// ----- moving from the old address: the whole backup travels inside the link's #fragment (never sent to a server) -----
const BP='RAFIQB1.';
export function transferLink(base){
  const code=toCode(BP,backupData());
  return code.length<=60000?base.replace(/#.*$/,'')+'#import='+code:null;   // very long logs go by file instead
}
export async function importFromHash(){
  let hsh='';try{hsh=location.hash||'';}catch(e){return;}
  if(!hsh.startsWith('#import='+BP))return;
  let raw='';try{raw=decodeURIComponent(hsh.slice(8));}catch(e){}
  const obj=raw.startsWith(BP)?b64json(raw.slice(BP.length)):null;
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  if(!obj){toast('رابط النقل غير صالح أو ناقص؛ انقل بياناتك بملف النسخة الاحتياطية',null,true);return;}
  await restoreObject(obj);
}

// event wiring, run once from main.js after the page is parsed
export function init(){
  $('restoreFile').addEventListener('change',async e=>{
    const f=e.target.files&&e.target.files[0];e.target.value='';
    if(!f)return;
    if(f.size>5*1024*1024){toast('الملف كبير جدًا، وليس نسخة من هذا الموقع',null,true);return;}
    let obj;
    try{obj=JSON.parse(await f.text());}catch(err){toast('تعذّرت قراءة الملف؛ اختر ملف النسخة الاحتياطية (.json)',null,true);return;}
    await restoreObject(obj);
  });
}
