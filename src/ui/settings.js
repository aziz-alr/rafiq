// «الإعدادات» card (inside «خطتي»): optional features, all off unless the user turns them on.
import {L,T,EN,fmt,verses} from '../i18n/index.js';
import {canDownload,storedCount,clearStored} from './rep.js';
import {h, toast, askConfirm} from './dom.js';
import {state, listSnapshots, readSnapshot} from '../core/store.js';
import {setDayStart} from '../core/time.js';
import {renderAll,showTab} from './nav.js';
import {restoreObject} from './backup.js';
import {canInstall,promptInstall,isStandalone,isIOS,notifyState,askNotify} from './pwa.js';
import {SINGLE,VERSION,PERSONAL} from '../config.js';

function switchRow(id,label,hint,on,onChange){
  const b=h('button',{type:'button',class:'switch',role:'switch',id,'aria-checked':String(!!on),'aria-describedby':id+'-h',on:{click:()=>onChange(!on)}},h('span',{class:'sw-knob','aria-hidden':'true'}));
  return h('div',{class:'set-row'},h('div',{class:'set-t'},h('label',{for:id,class:'set-l'},label),h('p',{class:'hint',id:id+'-h'},hint)),b);
}
const hourLabel=n=>n===0?L('١٢ ص (منتصف الليل)','12 am (midnight)'):L(`${fmt(n)} ص`,`${n} am`);

// ----- daily reminder: a repeating calendar event with an alarm (works with the app closed and offline) -----
export function reminderIcs(time){
  const[hh,mm]=time.split(':'),d=new Date(),p=n=>String(n).padStart(2,'0');
  const stamp=`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}`;
  const title=L('ورد القرآن اليومي','Daily Quran wird'),desc=L('افتح رفيق حفظ القرآن لترى ورد اليوم.','Open Quran Hifz Companion for today\'s portion.');
  // floating local time (no TZID): the reminder follows the phone's own clock wherever it is
  return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//rafiq-hifz//reminder//AR','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:rafiq-hifz-daily-reminder@rafiq-hifz',`DTSTAMP:${stamp}T000000Z`,`DTSTART:${stamp}T${hh}${mm}00`,'DURATION:PT15M','RRULE:FREQ=DAILY',
    'SUMMARY:'+title,'DESCRIPTION:'+desc,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
function downloadIcs(){
  const url=URL.createObjectURL(new Blob([reminderIcs(state.settings.remind)],{type:'text/calendar'}));
  const a=h('a',{href:url,download:'rafiq-hifz-reminder.ics'});document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  toast('افتح الملف ليُضاف التذكير اليومي إلى تقويمك');
}

let snaps=null;   // dates of the automatic daily snapshots, loaded once per visit to the card
export function settingsCard(){
  const s=state.settings;
  const card=h('section',{class:'card',id:'settings'},h('h2',{style:'margin-bottom:4px'},'الإعدادات'),
    h('p',{class:'hint',style:'margin:0 0 6px'},'كلها اختيارية، وتبقى على هذا الجهاز.'));
  // 1) halaqa
  if(!PERSONAL)card.append(switchRow('setHalaqa','الحلقات (طالب أو معلم)','لمن يحفظ في حلقة: إرسال التقرير للمعلم، واستقبال خططه وملاحظاته، ولوحة «حلقتي» للمعلم. إطفاؤه يخفيها فقط ولا يحذف شيئًا من بيانات الحلقة.',s.halaqa,v=>{
    s.halaqa=v;if(v&&!state.role)state.role='personal';
    showTab('plan');toast(v?'فُعّلت الحلقات. اختر طريقة الاستخدام في الأسفل.':'أُخفيت الحلقات، وبياناتها محفوظة كما هي.');
    if(v)setTimeout(()=>{const c=document.getElementById('roleCard');if(c)c.scrollIntoView({block:'center'});},60);
  }));
  // 2) day counter
  card.append(switchRow('setStreak','عدّاد أيام الاستمرار','يعرض في أعلى الشاشة عدد الأيام المتتابعة التي سجّلت فيها وردًا. مطفأ افتراضيًا؛ فالعبرة بالمداومة لا بالأرقام.',s.streak,v=>{s.streak=v;renderAll();}));
  // 3) when does «today» begin
  const sel=h('select',{id:'setDayStart',class:'field','aria-describedby':'setDayStart-h'},[0,1,2,3,4,5,6].map(n=>{const o=h('option',{value:String(n)},hourLabel(n));if(n===s.dayStart)o.selected=true;return o;}));
  sel.addEventListener('change',()=>{s.dayStart=parseInt(sel.value,10)||0;setDayStart(s.dayStart);renderAll();toast(s.dayStart?L(`يومك يبدأ الآن الساعة ${hourLabel(s.dayStart)}`,`Your day now starts at ${hourLabel(s.dayStart)}`):'يومك يبدأ عند منتصف الليل');});
  card.append(h('div',{class:'set-row col'},h('div',{class:'set-t'},h('label',{for:'setDayStart',class:'set-l'},'يومي يبدأ الساعة…'),
    h('p',{class:'hint',id:'setDayStart-h'},'لمن يقرأ ورده بعد منتصف الليل: ما تسجّله قبل هذه الساعة يُحسب لليوم السابق.')),sel));
  // 4) daily reminder
  const time=h('input',{id:'setRemind',class:'field',type:'time','aria-describedby':'setRemind-h'});time.value=s.remind;
  time.addEventListener('change',()=>{s.remind=/^([01]\d|2[0-3]):[0-5]\d$/.test(time.value)?time.value:'';renderAll();});
  const rem=h('div',{class:'set-row col'},h('div',{class:'set-t'},h('label',{for:'setRemind',class:'set-l'},'تذكير يومي بموعد الورد'),
    h('p',{class:'hint',id:'setRemind-h'},'اختر وقتًا ثم أضِف التذكير إلى تقويم جوالك؛ فيعمل والتطبيق مغلق ودون إنترنت. المتصفح وحده لا يستطيع التنبيه والتطبيق مغلق.')),time);
  if(s.remind){
    const ns=notifyState();
    rem.append(h('div',{class:'bk-row'},
      h('button',{type:'button',class:'btn ghost',id:'remindIcs',on:{click:downloadIcs}},'📅 أضِفه إلى تقويمي'),
      h('button',{type:'button',class:'btn ghost',on:{click:()=>{time.value='';s.remind='';renderAll();toast('أُلغي التذكير هنا. إن أضفته إلى تقويمك فاحذفه من التقويم أيضًا.');}}},'إلغاء التذكير')),
      ns==='default'?h('button',{type:'button',class:'link',id:'remindAsk',on:{click:async()=>{await askNotify();renderAll();}}},'وأظهر تنبيهًا أيضًا إن كان التطبيق مفتوحًا في ذلك الوقت')
      :ns==='granted'?h('p',{class:'hint'},'سيظهر تنبيه أيضًا إن كان التطبيق مفتوحًا في ذلك الوقت ولم تسجّل ورد اليوم.')
      :ns==='denied'?h('p',{class:'hint'},'تنبيهات المتصفح محظورة لهذا الموقع؛ تذكير التقويم يكفي.'):null);
  }
  card.append(rem);
  // 5) install
  if(!SINGLE&&!isStandalone()){
    card.append(h('div',{class:'set-row col'},h('div',{class:'set-t'},h('span',{class:'set-l'},'تثبيت التطبيق على الجوال'),
      h('p',{class:'hint'},canInstall()?'يفتح من الشاشة الرئيسية كأي تطبيق، ويعمل دون إنترنت، ويحمي بياناتك من أن يمسحها المتصفح.'
        :isIOS()?'في Safari: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». يعمل بعدها دون إنترنت، ولا يمسح Safari بياناته.'
        :'من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». يعمل بعدها دون إنترنت.')),
      canInstall()?h('button',{type:'button',class:'btn ghost',id:'installBtn',on:{click:async()=>{await promptInstall();renderAll();}}},'⬇ ثبّت التطبيق'):null));
  }
  // 6) automatic daily snapshots kept on this device
  if(snaps===null){snaps=[];listSnapshots().then(l=>{snaps=l;if(l.length&&state.tab==='plan')renderAll();});}
  if(snaps.length){
    const pick=h('select',{id:'snapPick',class:'field'},snaps.map(d=>h('option',{value:d},new Date(d+'T12:00:00').toLocaleDateString(EN()?'en-GB':'ar-EG',{weekday:'long',day:'numeric',month:'long'}))));
    card.append(h('div',{class:'set-row col'},h('div',{class:'set-t'},h('label',{for:'snapPick',class:'set-l'},'لقطات تلقائية على هذا الجهاز'),
      h('p',{class:'hint'},'يحتفظ التطبيق بلقطة من بياناتك لكل يوم من آخر ٧ أيام استعملته فيها، لتعود إليها إن حذفت شيئًا بالخطأ. ليست بديلًا عن النسخة الاحتياطية خارج الجهاز.')),
      h('div',{class:'btn-row'},pick,h('button',{type:'button',class:'btn ghost',id:'snapRestore',on:{click:async()=>{
        const st=await readSnapshot(pick.value);if(!st){toast('تعذّرت قراءة هذه اللقطة',null,true);return;}
        await restoreObject({app:'rafiq-hifz',...st},'snapshot');}}},'استرجاع'))));
  }
  // 7) recitations stored on this device
  if(canDownload()&&storedCount()>0){
    card.append(h('div',{class:'set-row col',id:'setAudio'},h('div',{class:'set-t'},h('span',{class:'set-l'},'التلاوات المنزَّلة'),
      h('p',{class:'hint'},L(`على جهازك تلاوة ${verses(storedCount())} للاستماع دون إنترنت.`,`Recitation of ${verses(storedCount())} is stored on your device for offline listening.`))),
      h('button',{type:'button',class:'btn ghost',id:'audioClear',on:{click:async()=>{
        if(!await askConfirm('ستُحذف التلاوات المنزَّلة من هذا الجهاز. يمكنك تنزيلها مرة أخرى متى شئت. متابعة؟','حذف التلاوات'))return;
        await clearStored();renderAll();toast('حُذفت التلاوات المنزَّلة');}}},'حذف التلاوات المنزَّلة')));
  }
  card.append(h('p',{class:'hint',style:'margin-top:12px;text-align:center'},'الإصدار ',h('bdi',{dir:'ltr'},VERSION)));
  return card;
}
export function resetSnapCache(){snaps=null;}
