// App state and its persistence.
//  • localStorage['hifz-tracker-v1'] stays the primary, synchronous copy (same key and shape as every
//    earlier version, so existing users lose nothing).
//  • IndexedDB keeps a second copy plus one snapshot per day (last 7 days). On start, whichever copy is
//    newer wins; if localStorage came back empty, the IndexedDB copy is restored.
import {cleanState} from './sanitize.js';
import {setDayStart,startOfDay} from './time.js';

export const KEY='hifz-tracker-v1';
export let state=cleanState({});
let storageOk=true,askedPersist=false,errorHook=null;
export function onStorageError(f){errorHook=f;}
export function setState(next){state=next;setDayStart(state.settings.dayStart);}
// the role the interface shows: with «الحلقات» switched off everyone is a personal user, but the stored
// role, students and notes are kept untouched
export const effRole=()=>state.role&&!state.settings.halaqa?'personal':state.role;

const hasLS=()=>{try{return typeof localStorage!=='undefined'&&!!localStorage;}catch(e){return false;}};
export function loadLocal(){
  try{if(hasLS()){const raw=localStorage.getItem(KEY);if(raw!=null){const s=JSON.parse(raw);if(s&&typeof s==='object'){setState(cleanState(s));return true;}}}}catch(e){}
  setState(state);return false;
}
let lastBody=null;
export function save(){
  let json;
  try{
    // write only when something really changed: a re-render alone must not touch storage (and must not
    // wake other open tabs, which listen for changes)
    const at=state.savedAt;state.savedAt=0;
    const body=JSON.stringify(state);
    if(body===lastBody){state.savedAt=at;return;}
    state.savedAt=Date.now();
    json=body.replace('"savedAt":0','"savedAt":'+state.savedAt);
    if(hasLS())localStorage.setItem(KEY,json);
    lastBody=body;storageOk=true;
    if(!askedPersist&&state.log.length){askedPersist=true;try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});}catch(_){}}
  }catch(e){if(storageOk&&errorHook)errorHook();storageOk=false;}
  if(json)queueIdb(json);
}
// adopt what another tab saved, without writing it back
export function adoptLocal(){
  const tab=state.tab;
  if(!loadLocal())return false;
  state.tab=tab;                                   // each tab stays on its own screen
  const at=state.savedAt;state.savedAt=0;lastBody=JSON.stringify(state);state.savedAt=at;
  return true;
}

// ---------- IndexedDB (second copy + daily snapshots) ----------
const DB='rafiq-hifz',STORE='kv',SNAPS=7;
let dbp=null,idbTimer=null,pendingJson=null;
function db(){
  if(dbp)return dbp;
  dbp=new Promise((res,rej)=>{
    if(typeof indexedDB==='undefined'||!indexedDB)return rej(new Error('no indexedDB'));
    let rq;try{rq=indexedDB.open(DB,1);}catch(e){return rej(e);}
    rq.onupgradeneeded=()=>{rq.result.createObjectStore(STORE);};
    rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);rq.onblocked=()=>rej(new Error('blocked'));
  });
  dbp.catch(()=>{});
  return dbp;
}
function tx(mode,fn){return db().then(d=>new Promise((res,rej)=>{const t=d.transaction(STORE,mode),s=t.objectStore(STORE);let out;try{out=fn(s);}catch(e){return rej(e);}t.oncomplete=()=>res(out&&'result' in out?out.result:undefined);t.onerror=t.onabort=()=>rej(t.error);}));}
const idbGet=k=>tx('readonly',s=>s.get(k));
const dayKey=ts=>{const d=new Date(ts);return `snap-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
function writeIdb(json){
  return tx('readwrite',s=>{
    s.put(json,'state');
    // one snapshot per day, written only when there is something worth keeping
    try{const o=JSON.parse(json);if(o.plan||(o.log&&o.log.length)||(o.students&&o.students.length))s.put(json,dayKey(startOfDay()));}catch(e){}
    const rq=s.getAllKeys();rq.onsuccess=()=>{const snaps=rq.result.filter(k=>String(k).startsWith('snap-')).sort();snaps.slice(0,Math.max(0,snaps.length-SNAPS)).forEach(k=>s.delete(k));};
  }).catch(()=>{});
}
function queueIdb(json){pendingJson=json;if(idbTimer)return;idbTimer=setTimeout(()=>{idbTimer=null;const j=pendingJson;pendingJson=null;if(j)writeIdb(j);},400);}
export function flushIdb(){if(idbTimer){clearTimeout(idbTimer);idbTimer=null;}const j=pendingJson;pendingJson=null;return j?writeIdb(j):Promise.resolve();}
// Called once at start, after loadLocal(). Resolves to 'restored' when the IndexedDB copy replaced what
// was loaded (localStorage empty or older), 'migrated' when localStorage was copied in for the first
// time, otherwise 'same'. Never throws.
export async function initStorage(hadLocal){
  try{
    const raw=await idbGet('state');
    if(raw==null){if(hadLocal){await writeIdb(JSON.stringify(state));return 'migrated';}return 'same';}
    const o=JSON.parse(raw);
    if(!o||typeof o!=='object')return 'same';
    const theirs=cleanState(o),hasData=theirs.plan||theirs.log.length||theirs.students.length;
    if(hasData&&(!hadLocal||theirs.savedAt>state.savedAt)){const tab=state.tab;setState(theirs);if(hadLocal)state.tab=tab;return 'restored';}
    return 'same';
  }catch(e){return 'same';}
}
export async function listSnapshots(){
  try{const keys=await tx('readonly',s=>s.getAllKeys());return keys.filter(k=>String(k).startsWith('snap-')).sort().reverse().map(k=>String(k).slice(5));}catch(e){return [];}
}
export async function readSnapshot(day){
  try{const raw=await idbGet('snap-'+day);const o=raw&&JSON.parse(raw);return o&&typeof o==='object'?cleanState(o):null;}catch(e){return null;}
}

// loaded once, before any screen module runs
export const hadLocal=loadLocal();
