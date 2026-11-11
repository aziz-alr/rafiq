// Full comparison (not a sample) of the app's mushaf data with quran-meta (Hafs), which is itself
// validated against King Fahd Complex data. Any difference fails the build.
import * as Q from 'quran-meta/hafs';
import {S,TOTAL,PAGES,PS,RUB_SA,JUZ_SA,OFF,sa} from '../../src/data/quran.js';
let diff=0;const rows=[];
function check(name,n,fn){let d=0;for(let i=1;i<=n;i++)if(!fn(i))d++;diff+=d;rows.push([name,n,d]);}
const same=(x,y)=>x[0]===y[0]&&x[1]===y[1];
if(S.length!==114||PS.length!==604||RUB_SA.length!==240||JUZ_SA.length!==30||TOTAL!==6236||PAGES!==604){console.error('wrong table sizes');process.exit(1);}
check('surah verse counts',114,i=>S[i-1].verses===Q.getAyahCountInSurah(i));
check('surah start positions',114,i=>OFF[i-1]+1===Q.findAyahIdBySurah(i,1));
check('page starts (Madinah 604)',604,p=>same(sa(PS[p-1]),Q.findSurahAyahByAyahId(Q.PageList[p])));
check("rub' al-hizb starts (240)",240,r=>same(RUB_SA[r-1],Q.findSurahAyahByAyahId(Q.HizbQuarterList[r])));
check('juz starts (30)',30,j=>same(JUZ_SA[j-1],Q.findSurahAyahByAyahId(Q.JuzList[j])));
for(const[name,n,d]of rows)console.log(`${d?'DIFF':'ok  '} ${name}: ${n} positions, ${d} differences`);
console.log(diff?`FAILED: ${diff} differences`:'Quran data: 0 differences (1062 positions compared with quran-meta 7.0.0)');
process.exit(diff?1:0);
