
export const RP='RAFIQ1.';
export const PP='RAFIQP1.';
export const NP='RAFIQN1.';
export function toCode(prefix,obj){const bytes=new TextEncoder().encode(JSON.stringify(obj));let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));return prefix+btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
export function b64json(s){let b=s.replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';try{const bin=atob(b);return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))));}catch(e){return null;}}
export function findCodes(prefix,txt){
  const clean=String(txt||'').replace(/[\s\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g,'');
  const re=new RegExp(prefix.replace('.','\\.')+'([A-Za-z0-9_-]{8,40000}?)(?=RAFIQ[A-Z]?1\\.|[^A-Za-z0-9_-]|$)','g');const out=[];let mm;
  while((mm=re.exec(clean))){const o=b64json(mm[1]);if(o)out.push(o);}
  return out;
}
export function fromCode(prefix,txt){
  const re=new RegExp(prefix.replace('.','\\.')+'([A-Za-z0-9_-]{8,40000}?)(?=RAFIQ[A-Z]?1\\.|[^A-Za-z0-9_-]|$)');
  const m=String(txt||'').replace(/[\s\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g,'').match(re);if(!m)return null;
  let b=m[1].replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';
  try{const bin=atob(b);return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))));}catch(e){return null;}
}
