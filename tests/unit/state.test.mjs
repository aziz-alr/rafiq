import {test} from 'node:test';import assert from 'node:assert/strict';
import {cleanState,cleanPlan,cleanLog,cleanReport,cleanText} from '../../src/core/sanitize.js';
import {setState,state,effRole,KEY} from '../../src/core/store.js';
import {toCode,fromCode,findCodes,RP,PP,NP} from '../../src/core/codes.js';
import {startOfDay,setDayStart,dayGap,DAY} from '../../src/core/time.js';
import {g,pageStart,pageEnd} from '../../src/data/quran.js';

const report=(o={})=>({app:'rafiq-hifz',kind:'report',sid:'abcd1234efgh',name:'أحمد',halaqa:'الفجر',at:Date.now()-1000,goal:{type:'juz',from:30,to:30},dir:'f',unit:'v',amount:5,mode:'new',prior:[],revPtr:0,ratio:.1,next:{a:10,b:14},streak:2,last:Date.now()-2000,days:[],...o});

test('the storage key and message prefixes are the ones existing users depend on',()=>{
  assert.equal(KEY,'hifz-tracker-v1');assert.deepEqual([RP,PP,NP],['RAFIQ1.','RAFIQP1.','RAFIQN1.']);
});
test('garbage from storage becomes a safe empty state',()=>{
  for(const junk of [null,undefined,42,'x',[],{plan:'no',log:{},students:7,notes:'x',settings:[],weak:{}}]){
    const s=cleanState(junk);assert.equal(s.plan,null);assert.deepEqual(s.log,[]);assert.deepEqual(s.students,[]);assert.equal(s.role,null);assert.equal(s.settings.dayStart,0);
  }
});
test('a personal user\'s stored data from the old single file is kept exactly',()=>{
  const old={tab:'today',lang:'ar',mode:'v',kind:'n',surahId:1,plan:{goal:{type:'juz',from:29,to:29},dir:'f',unit:'v',amount:5,days:5,prior:[30],review:5,mode:'new',rubStop:false},revPtr:586,
    log:[{id:5,ts:1790000000000,grp:5,task:'new',k:'g',a:g(67,1),b:g(67,5),t:'n'},{id:6,ts:1790000001000,grp:6,task:'old',k:'p',a:pageStart(582),b:pageEnd(586),pf:582,pt:586,t:'r'}],
    rep:null,backSeen:0,role:'personal',profile:{name:'',halaqa:''},sid:'abcdefgh1234',students:[],notes:[],weak:[{a:1,b:3,at:5}],lastBackup:7,backupNag:0,reviewOnlyDay:0,reciter:'minshawi',ayahRep:3};
  const s=cleanState(old);
  for(const k of ['plan','revPtr','log','role','sid','weak','lastBackup','reciter','ayahRep'])assert.deepEqual(s[k],old[k],k);
  assert.equal(s.settings.halaqa,false);assert.equal(s.settings.streak,false);
});
test('halaqa data from the full edition survives, and switching «الحلقات» off never deletes it',()=>{
  const full={role:'teacher',profile:{name:'الأستاذ',halaqa:'الفجر'},students:[{report:report(),receivedAt:Date.now(),note:{text:'أحسنت',at:1},planSent:null}],
    notes:[{text:'راجع',from:'م',at:5,seen:false}]};
  let s=cleanState(full);
  assert.equal(s.role,'teacher');assert.equal(s.students.length,1);assert.equal(s.students[0].note.text,'أحسنت');assert.equal(s.notes.length,1);
  assert.equal(s.settings.halaqa,true,'on by default for someone who already uses it');
  s.settings.halaqa=false;setState(s);assert.equal(effRole(),'personal');
  const again=cleanState(JSON.parse(JSON.stringify(state)));
  assert.equal(again.role,'teacher');assert.equal(again.students.length,1);assert.equal(again.notes.length,1);assert.equal(again.settings.halaqa,false);
});
test('a first-time visitor has no role yet; someone with a plan or a log is a personal user',()=>{
  assert.equal(cleanState({}).role,null);
  assert.equal(cleanState({plan:{goal:{type:'all'},unit:'p',amount:1}}).role,'personal');
});
test('invalid log lines are dropped, valid ones kept, ids made unique',()=>{
  const l=cleanLog([{id:1,ts:5,k:'g',a:0,b:6,t:'n'},{id:1,ts:5,k:'g',a:7,b:9,t:'r'},{k:'g',a:9,b:2},{k:'p',a:0,b:6,pf:1,pt:2},{k:'zz',a:0,b:1},null,'x',{surahId:1,from:1,to:7,ts:9}]);
  assert.equal(l.length,3);assert.equal(new Set(l.map(e=>e.id)).size,3);assert.deepEqual([l[2].a,l[2].b],[0,6]);
});
test('plans: bad goals rejected, a review plan needs memorized juz, page amounts not allowed from the end',()=>{
  assert.equal(cleanPlan({goal:{type:'juz',from:5,to:2}}),null);
  assert.equal(cleanPlan({mode:'review',prior:[]}),null);
  const p=cleanPlan({goal:{type:'all'},dir:'r',unit:'p',amount:1});assert.equal(p.unit,'v');
  assert.equal(cleanPlan({goal:{type:'all'},unit:'p',amount:1,rubStop:true}).rubStop,false);
});
test('names are trimmed and stripped of control and direction characters',()=>{
  assert.equal(cleanText('  أحمد‮   علي\u0000 '),'أحمد علي');assert.equal(cleanText('x'.repeat(99)).length,40);
});
test('reports: untrusted input is validated',()=>{
  assert.ok(cleanReport(report()));
  assert.equal(cleanReport(report({sid:'<script>'})),null);assert.equal(cleanReport(report({name:''})),null);
  assert.equal(cleanReport(report({at:Date.now()+3*DAY})),null);assert.equal(cleanReport({...report(),kind:'plan'}),null);
});
test('message codes round-trip Arabic text and survive what messaging apps do to them',()=>{
  const obj={app:'rafiq-hifz',kind:'note',text:'أحسنت، ثبّتك الله 🌿',from:'المعلم'};
  for(const pre of [RP,PP,NP]){
    const code=toCode(pre,obj);assert.ok(code.startsWith(pre));assert.match(code.slice(pre.length),/^[A-Za-z0-9_-]+$/);
    assert.deepEqual(fromCode(pre,'رسالة قبل\n'+code+'\nنص بعد'),obj);
    const broken=code.slice(0,20)+'‏\n '+code.slice(20,40)+'​'+code.slice(40);
    assert.deepEqual(fromCode(pre,broken),obj,'line breaks and invisible marks inside the code');
  }
  assert.equal(fromCode(RP,toCode(PP,obj)),null);
  assert.equal(findCodes(RP,toCode(RP,{a:1})+' '+toCode(RP,{a:2})).length,2);
});
test('«يومي يبدأ الساعة…»: before that hour still belongs to the previous day',()=>{
  const d=new Date(2026,9,18,1,30).getTime(),prev=new Date(2026,9,17,23,0).getTime();
  setDayStart(0);assert.equal(dayGap(d,prev),1);assert.equal(startOfDay(d),new Date(2026,9,18,0,0).getTime());
  setDayStart(3);assert.equal(dayGap(d,prev),0,'1:30 am counts with the evening before');
  assert.equal(startOfDay(d),new Date(2026,9,17,3,0).getTime());
  assert.equal(dayGap(new Date(2026,9,18,3,0).getTime(),prev),1);
  setDayStart(99);assert.equal(startOfDay(d),new Date(2026,9,18,0,0).getTime(),'invalid hour falls back to midnight');
  setDayStart(0);
});

test('mistake marks: one per verse, invalid ones dropped, kept through save and load',()=>{
  const s=cleanState({mistakes:[{v:5,at:9},{v:5,at:10},{v:-1},{v:6236},{v:'x'},null,{v:7}],settings:{mushafSize:9},mushafPage:700});
  assert.deepEqual(s.mistakes,[{v:5,at:9},{v:7,at:0}]);assert.equal(s.settings.mushafSize,1);assert.equal(s.mushafPage,0);
  assert.deepEqual(cleanState(JSON.parse(JSON.stringify(s))).mistakes,s.mistakes);
});

test('recitation settings: four reciters, repeat counts, pause and speed — anything else falls back to the defaults',()=>{
  const ok=cleanState({reciter:'minshawi_muallim',ayahRep:7,recGap:2,recRate:1.25});
  assert.deepEqual([ok.reciter,ok.ayahRep,ok.recGap,ok.recRate],['minshawi_muallim',7,2,1.25]);
  const bad=cleanState({reciter:'someone',ayahRep:4,recGap:9,recRate:3});
  assert.deepEqual([bad.reciter,bad.ayahRep,bad.recGap,bad.recRate],['husary',1,0,1]);
  // what the old single file stored still loads unchanged
  const old=cleanState({reciter:'minshawi',ayahRep:5});assert.deepEqual([old.reciter,old.ayahRep,old.recGap,old.recRate],['minshawi',5,0,1]);
});

test('the teacher\'s listening log: valid sessions are kept, marks stay inside the passage heard',()=>{
  const rep={app:'rafiq-hifz',kind:'report',sid:'abcd1234efgh',name:'أحمد',at:0,days:[]};
  const s=cleanState({role:'teacher',students:[{report:rep,sessions:[
    {id:5,at:100,t:'r',a:10,b:20,res:2,marks:[12,12,25,9,'x',15],note:'  جيد  '},
    {at:200,a:30,b:10},{at:-1,a:1,b:2},null,'x',{at:300,a:40,b:44,res:9,t:'zz'}]}]});
  assert.deepEqual(s.students[0].sessions,[{id:5,at:100,t:'r',a:10,b:20,res:2,marks:[12,15],note:'جيد'},{id:300,at:300,t:'n',a:40,b:44,res:0,marks:[],note:''}]);
  assert.deepEqual(cleanState({role:'teacher',students:[{report:rep}]}).students[0].sessions,[]);     // older data without a log
});
