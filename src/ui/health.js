// «حال المحفوظ»: where the memorized pages stand, in words rather than scores, and — in full — how the
// app chooses what to review. Everything shown comes from the user's own ratings, marks and review dates.
import {L,T,fmt,pagesRange,pages} from '../i18n/index.js';
import {h} from './dom.js';
import {state} from '../core/store.js';
import {memo} from '../core/plan.js';
import {pagesInfo,health,runs,reserveOf,WEAK_AFTER,MARKS_AFTER,MID_AFTER,FRESH_WINDOW,FRESH_FAR} from '../core/review.js';
import {openMushaf,mushafAvailable} from './mushaf.js';

function chips(list){
  const rs=runs(list),shown=rs.slice(0,24);
  const one=([a,b])=>mushafAvailable()
    ?h('button',{type:'button',class:'chip pg','aria-label':pagesRange(a,b)+L(' — افتحها في المصحف',' — open in the mushaf'),on:{click:()=>openMushaf({page:a})}},pagesRange(a,b))
    :h('span',{class:'chip pg'},pagesRange(a,b));
  return h('div',{class:'pg-list'},shown.map(one),rs.length>shown.length?h('span',{class:'small muted'},L(` و${fmt(rs.length-shown.length)} مواضع أخرى`,` and ${rs.length-shown.length} more`)):null);
}
function group(id,title,note,list,open){
  if(!list.length)return null;
  const d=h('details',{class:'hl-g',id},h('summary',null,h('b',null,title),h('span',{class:'small muted'},pages(list.length))),h('p',{class:'hint'},note),chips(list));
  if(open)d.setAttribute('open','');
  return d;
}
export function healthCard(){
  const p=state.plan,hh=health(p,memo(),pagesInfo(state));
  if(!hh.total)return document.createDocumentFragment();
  const n=p.review,k=reserveOf(n);
  const card=h('section',{class:'card health',id:'health'},
    h('h2',{style:'margin-bottom:4px'},'حال المحفوظ'),
    h('p',{class:'hint',style:'margin:0 0 10px'},'من تقييمك أنت وعلاماتك وتواريخ مراجعتك. التطبيق لا يقيس الحفظ؛ هو يرتّب لك المراجعة فقط.'),
    group('hlNeeds','تحتاج تثبيتًا','قيّمتها «ضعيف»، أو فيها مواضع علّمتها. تأتيك أقرب في وردك حتى تثبت.',hh.needs,true),
    group('hlStale','طال عهدها بالمراجعة',L(`لم تُراجع منذ ${fmt(hh.staleAfter)} يومًا أو أكثر. تدخل وردك قريبًا.`,`Not reviewed for ${hh.staleAfter} days or more. They will enter your review soon.`),hh.stale,false),
    group('hlSolid','متينة','قيّمتها «متقن» وراجعتها في وقتها. ثبّتك الله.',hh.solid,false),
    group('hlFine','في دورتها','تمضي في دورة المراجعة كالمعتاد.',[...hh.fine,...hh.unseen].sort((a,b)=>a-b),false));
  // the rules, exactly as applied
  card.append(h('details',{class:'hl-how',id:'hlHow'},h('summary',null,h('b',null,'كيف يختار الرفيق صفحات المراجعة؟')),
    h('ol',{class:'hint'},
      h('li',null,'الأساس دورة متصلة تمرّ على كل صفحة تحفظها بالترتيب، فلا تسقط صفحة أبدًا.'),
      h('li',null,k?L(`من وردك اليومي (${pages(n)}) تُخصَّص ${k===1?'صفحة واحدة':k===2?'صفحتان':fmt(k)+' صفحات'} على الأكثر لما يحتاج تثبيتًا، والباقي للدورة.`,`Of your daily ${pages(n)}, at most ${k} go to pages that need consolidation; the rest continues the cycle.`)
        :'وردك اليومي صفحة أو صفحتان، فيبقى كله للدورة ولا يُقتطع منه شيء.'),
      h('li',null,L(`تُقدَّم بهذا الترتيب: ما قيّمته «ضعيف» قبل ${fmt(WEAK_AFTER)} أيام فأكثر، ثم ما حفظته خلال ${fmt(FRESH_WINDOW)} يومًا ولم تراجعه بعد خروجه من «مراجعة الجديد» ولن تبلغه الدورة خلال ${fmt(FRESH_FAR)} أيام، ثم ما فيه مواضع علّمتها ولم تراجعه منذ ${fmt(MARKS_AFTER)} أيام، ثم ما قيّمته «متوسط» قبل ${fmt(MID_AFTER)} أيام فأكثر، ثم ما طال عهده (${fmt(hh.staleAfter)} يومًا فأكثر).`,
        `Order: pages you rated “weak” ${WEAK_AFTER}+ days ago; then pages memorized in the last ${FRESH_WINDOW} days, not reviewed since leaving “recent review”, and more than ${FRESH_FAR} days away in the cycle; then pages with marked mistakes not reviewed for ${MARKS_AFTER} days; then pages rated “medium” ${MID_AFTER}+ days ago; then pages not reviewed for ${hh.staleAfter}+ days.`)),
      h('li',null,'بجانب كل صفحة في «اليوم» جملة تقول لماذا اختيرت.'),
      h('li',null,'التقييم اختياري. إن لم تقيّم بقي وردك دورة متصلة كما كان.'))));
  return card;
}
