// QR codes for the halaqa: inside the mosque a student shows their report on the screen and the teacher
// points a phone at it (and the other way round for plans and notes) — no internet, no WhatsApp needed.
// The QR carries exactly the same text code as the message (RAFIQ1. / RAFIQP1. / RAFIQN1.).
// Encoding: qrcode-generator (MIT). Decoding: the browser's BarcodeDetector where it exists, otherwise
// jsQR (Apache-2.0), loaded only when the camera is first opened. Nothing leaves the device.
/* global __JSQR__ */
import qrcode from 'qrcode-generator';
import {$,h,toast} from './dom.js';
import {L,T} from '../i18n/index.js';
import {SINGLE,inClaude} from '../config.js';

const JSQR_URL=typeof __JSQR__!=='undefined'?__JSQR__:'';
const CODE_RE=/RAFIQ[A-Z]?1\.[A-Za-z0-9_-]{8,}/;
// the code inside a message (its last line), or '' when there is none
export const codeOf=text=>{const m=String(text||'').replace(/[\s​-‏‪-‮⁠-⁩﻿]+/g,'').match(CODE_RE);return m?m[0]:'';};

// the QR matrix of a text, or null when it is too long for one code
export function qrMatrix(text){
  try{const q=qrcode(0,'L');q.addData(text,'Byte');q.make();const n=q.getModuleCount(),m=[];for(let r=0;r<n;r++){const row=[];for(let c=0;c<n;c++)row.push(q.isDark(r,c));m.push(row);}return m;}
  catch(e){return null;}
}
export function qrCanvas(text,px=720){
  const m=qrMatrix(text);if(!m)return null;
  const n=m.length,quiet=4,cell=Math.max(2,Math.floor(px/(n+2*quiet))),size=cell*(n+2*quiet);
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,size,size);g.fillStyle='#000';
  for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(m[r][col])g.fillRect((col+quiet)*cell,(r+quiet)*cell,cell,cell);
  return c;
}
export const canShowQr=text=>!!codeOf(text)&&!!qrMatrix(codeOf(text));
export function showQr(text,hint){
  const code=codeOf(text),c=code&&qrCanvas(code);
  if(!c){toast('هذه الرسالة أطول من أن تُعرض رمزًا واحدًا؛ أرسلها نصًّا',null,true);return;}
  c.className='qr-img';c.setAttribute('role','img');c.setAttribute('aria-label',T('رمز QR يحمل هذه الرسالة'));
  $('qrBox').replaceChildren(c);
  $('qrHint').textContent=T(hint||'ليوجّه الطرف الآخر كاميرا جواله إلى هذا الرمز من «📷 مسح رمز QR».');
  const d=$('qrDlg');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
}

// ----- scanning with the camera -----
export const canScan=()=>!SINGLE&&!inClaude()&&!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)&&(('BarcodeDetector' in window)||!!JSQR_URL);
let jsqrLoading=null;
function loadJsQR(){
  if(window.jsQR)return Promise.resolve(window.jsQR);
  if(!JSQR_URL)return Promise.reject(new Error('no decoder'));
  if(!jsqrLoading)jsqrLoading=new Promise((res,rej)=>{const s=document.createElement('script');s.src=JSQR_URL;s.onload=()=>window.jsQR?res(window.jsQR):rej(new Error('decoder'));s.onerror=()=>{jsqrLoading=null;rej(new Error('decoder'));};document.head.append(s);});
  return jsqrLoading;
}
async function makeDecoder(){
  if('BarcodeDetector' in window){
    try{const fm=await window.BarcodeDetector.getSupportedFormats();
      if(fm.includes('qr_code')){const det=new window.BarcodeDetector({formats:['qr_code']});return async video=>{const r=await det.detect(video);return r.length?r[0].rawValue:'';};}}catch(e){}
  }
  const jsQR=await loadJsQR(),cv=document.createElement('canvas'),g=cv.getContext('2d',{willReadFrequently:true});
  return async video=>{
    const w=video.videoWidth,hh=video.videoHeight;if(!w||!hh)return '';
    const k=Math.min(1,800/Math.max(w,hh));cv.width=Math.round(w*k);cv.height=Math.round(hh*k);
    g.drawImage(video,0,0,cv.width,cv.height);
    const img=g.getImageData(0,0,cv.width,cv.height),r=jsQR(img.data,img.width,img.height,{inversionAttempts:'dontInvert'});
    return r?r.data:'';
  };
}
let scan=null;
function stopScan(){
  if(!scan)return;const s=scan;scan=null;clearInterval(s.timer);
  try{s.stream&&s.stream.getTracks().forEach(t=>t.stop());}catch(e){}
  const v=$('scanVideo');try{v.pause();}catch(e){}v.srcObject=null;
}
// open the camera; onText(code) is called once with the first app code that is read
export async function scanQr(onText){
  const d=$('scanDlg'),v=$('scanVideo'),say=t=>{$('scanStatus').textContent=T(t);};
  stopScan();
  say('جارٍ فتح الكاميرا…');
  if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
  const me=scan={stream:null,timer:0};
  try{
    const[stream,decode]=await Promise.all([navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}),makeDecoder()]);
    if(scan!==me){stream.getTracks().forEach(t=>t.stop());return;}
    me.stream=stream;v.srcObject=stream;await v.play();
    say('وجّه الكاميرا إلى رمز QR على جوال الطرف الآخر.');
    let busy=false;
    me.timer=setInterval(async()=>{
      if(busy||scan!==me)return;busy=true;
      try{
        const raw=await decode(v);
        if(raw&&scan===me){
          const code=codeOf(raw);
          if(!code)say('هذا رمز QR آخر، ليس من رفيق حفظ القرآن.');
          else{stopScan();d.close();onText(code);}
        }
      }catch(e){}
      busy=false;
    },250);
  }catch(e){
    if(scan!==me)return;
    stopScan();
    say(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'لم يُسمح باستعمال الكاميرا. اسمح بها من إعدادات المتصفح، أو الصق الرسالة نصًّا.'
      :e&&(e.name==='NotFoundError'||e.name==='OverconstrainedError')?'لا توجد كاميرا متاحة على هذا الجهاز. الصق الرسالة نصًّا.'
      :e&&e.message==='decoder'?'تعذّر تحميل قارئ الرموز. تحقق من الاتصال مرة واحدة ثم أعد المحاولة، أو الصق الرسالة نصًّا.'
      :'تعذّر فتح الكاميرا. الصق الرسالة نصًّا.');
  }
}
export function init(){
  const d=$('scanDlg');if(!d)return;
  d.addEventListener('close',stopScan);
  $('scanClose').addEventListener('click',()=>d.close());
  $('qrClose').addEventListener('click',()=>$('qrDlg').close());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&scan){stopScan();if(d.open)d.close();}});
}
