// The Quran text shown in the mushaf view.
// Source: Tanzil Project (tanzil.net), Uthmani text «as in Madina Mushaf», version 1.1 — Creative Commons
// Attribution 3.0; verbatim copies only, CHANGING THE TEXT IS NOT ALLOWED. The file public/quran/quran-uthmani.txt
// is the download exactly as received (with its copyright block). Nothing here alters a single character:
// the text is only split for display, and every split is checked to join back to the original.
import {S,TOTAL,g} from '../data/quran.js';

export const QURAN_FILE='quran/quran-uthmani.txt';
// SHA-256 of the file as downloaded from tanzil.net; the app refuses a file that does not match
export const QURAN_SHA256='7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326';

// «sura|aya|text» lines → array of 6236 verse texts by global verse index; throws if anything is off
export function parseQuran(raw){
  const out=new Array(TOTAL);let n=0;
  for(const line of raw.split('\n')){
    if(!line||line[0]==='#')continue;
    const i=line.indexOf('|'),j=line.indexOf('|',i+1);
    if(i<1||j<0)continue;
    const s=Number(line.slice(0,i)),a=Number(line.slice(i+1,j));
    if(!Number.isInteger(s)||s<1||s>114||!Number.isInteger(a)||a<1||a>S[s-1].verses)throw new Error('unexpected verse reference: '+line.slice(0,12));
    const gi=g(s,a);if(out[gi]!==undefined)throw new Error('verse repeated: '+s+':'+a);
    out[gi]=line.slice(j+1);n++;
  }
  if(n!==TOTAL)throw new Error('expected '+TOTAL+' verses, found '+n);
  return out;
}
// In this text the basmala is written at the head of the first verse of every sura except Al-Fatihah (where
// it is verse 1 itself) and At-Tawbah (which has none). For display it goes on its own line.
// Returns [basmala, rest] with basmala+' '+rest === text, or ['', text].
export function splitBasmala(s,a,text){
  if(a!==1||s===1||s===9)return['',text];
  let p=-1;for(let k=0;k<4;k++){p=text.indexOf(' ',p+1);if(p<0)return['',text];}
  return[text.slice(0,p),text.slice(p+1)];
}
// The opening of a verse (its first two words; a leading rub' sign ۞ is kept with them) and the remainder.
// head+tail === text.
export function splitOpening(text,words=2){
  let p=0;
  if(text.startsWith('۞ ')){p=2;}
  for(let k=0;k<words;k++){const q=text.indexOf(' ',p);if(q<0)return[text,''];p=q+1;}
  return[text.slice(0,p-1),text.slice(p-1)];
}
export async function sha256Hex(buf){
  const d=await crypto.subtle.digest('SHA-256',buf);
  return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,'0')).join('');
}
