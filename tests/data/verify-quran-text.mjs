// The Quran text file must be exactly the one downloaded from tanzil.net, complete, with its copyright
// block; every display split must join back to the original; and the mushaf font must have a glyph for
// every character of the text. Any failure stops the build.
import fs from 'node:fs';import crypto from 'node:crypto';
import * as fontkit from 'fontkit';
import {S,TOTAL,PAGES,g,sa,pageStart,pageEnd} from '../../src/data/quran.js';
import {QURAN_FILE,QURAN_SHA256,parseQuran,splitBasmala,splitOpening} from '../../src/core/qtext.js';
let bad=0;const ok=(name,cond,detail='')=>{console.log(`${cond?'ok  ':'FAIL'} ${name}${detail?': '+detail:''}`);if(!cond)bad++;};
const buf=fs.readFileSync('public/'+QURAN_FILE),raw=buf.toString('utf8');
const sum=crypto.createHash('sha256').update(buf).digest('hex');
ok('file is byte-for-byte the tanzil.net download (SHA-256)',sum===QURAN_SHA256,sum);
ok('Tanzil copyright block is kept in the file',raw.includes('PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK')&&raw.includes('Tanzil Quran Text (Uthmani, Version 1.1)')&&raw.includes('License: Creative Commons Attribution 3.0'));
let v;try{v=parseQuran(raw);}catch(e){ok('text parses into 6236 verses',false,e.message);process.exit(1);}
ok('6236 verses, none empty',v.length===TOTAL&&v.every(t=>typeof t==='string'&&t.length>0));
// verse counts per sura come from the text itself here, and must equal the (independently verified) table
const counts=new Array(115).fill(0);for(const l of raw.split('\n')){const m=/^(\d+)\|(\d+)\|/.exec(l);if(m)counts[+m[1]]=Math.max(counts[+m[1]],+m[2]);}
ok('verse counts of the 114 suras match the verified table',S.every(s=>counts[s.id]===s.verses));
let bs=0,bsBad=0,opBad=0;
for(let gi=0;gi<TOTAL;gi++){
  const[s,a]=sa(gi),t=v[gi],[b,rest]=splitBasmala(s,a,t);
  if(a===1&&s!==1&&s!==9){bs++;if(!b||b+' '+rest!==t||b.split(' ').length!==4||!/^\u0628\u0651?\u0650\u0633\u0652\u0645\u0650 /.test(b))bsBad++;}
  else if(b!==''||rest!==t)bsBad++;
  for(const x of [t,rest]){const[h,tl]=splitOpening(x);if(h+tl!==x)opBad++;}
}
ok('basmala is separated for display in 112 suras and joins back unchanged',bs===112&&bsBad===0,`${bs} suras, ${bsBad} problems`);
ok('verse-opening split joins back unchanged for every verse',opBad===0);
ok('verse 1:1 is the basmala itself; 9:1 has none',v[g(1,1)].split(' ').length===4&&splitBasmala(9,1,v[g(9,1)])[0]==='');
let seen=0;for(let p=1;p<=PAGES;p++)seen+=pageEnd(p)-pageStart(p)+1;
ok('the 604 pages cover every verse exactly once',seen===TOTAL);
// font coverage: every character of the text, the verse-end sign and the Arabic-Indic digits
const font=fontkit.create(fs.readFileSync('public/fonts/amiri-quran-arabic-400-normal.woff2'));
const cps=new Set();for(const t of v)for(const ch of t)cps.add(ch.codePointAt(0));
for(const ch of '۝٠١٢٣٤٥٦٧٨٩')cps.add(ch.codePointAt(0));
const missing=[...cps].filter(c=>c!==0x20&&!font.hasGlyphForCodePoint(c)).map(c=>'U+'+c.toString(16).toUpperCase());
ok(`mushaf font has a glyph for all ${cps.size} characters used`,missing.length===0,missing.join(' '));
console.log(bad?`FAILED: ${bad} checks`:'Quran text: verbatim, complete, and fully covered by the font');
process.exit(bad?1:0);
