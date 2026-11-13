// Entry point: wires the screens together in a fixed order, then paints the first screen.
import {state,hadLocal,initStorage,onStorageError,adoptLocal,flushIdb,KEY} from './core/store.js';
import {toast,init as initDom} from './ui/dom.js';
import {showTab,renderAll,init as initNav} from './ui/nav.js';
import {init as initLog,start as startLog} from './ui/log.js';
import {init as initRep} from './ui/rep.js';
import {init as initBackup} from './ui/backup.js';
import {init as initHalaqa} from './ui/halaqa.js';
import {setLang,init as initLang} from './ui/lang.js';
import {initPwa} from './ui/pwa.js';
import {init as initMushaf} from './ui/mushaf.js';
import {init as initQr} from './ui/qr.js';
import {init as initSessions} from './ui/sessions.js';

onStorageError(()=>toast('تعذّر الحفظ على هذا الجهاز؛ قد تضيع بياناتك عند إغلاق الصفحة',null,true));
initDom();initNav();initLog();initRep();initBackup();initHalaqa();initMushaf();initQr();initSessions();initLang();
startLog();
setLang(state.lang);
showTab(state.tab);

// second copy in IndexedDB: copy localStorage in on first run, or bring the data back if localStorage was emptied
initStorage(hadLocal).then(r=>{
  if(r!=='restored')return;
  setLang(state.lang);showTab(state.tab);
  toast('استُعيدت بياناتك من النسخة المحفوظة على هذا الجهاز');
});
// another tab of the app saved: adopt its data instead of overwriting it later
window.addEventListener('storage',e=>{if(e.key!==KEY||!e.newValue)return;if(adoptLocal()){setLang(state.lang);renderAll();}});
window.addEventListener('pagehide',()=>{flushIdb();});
initPwa();
