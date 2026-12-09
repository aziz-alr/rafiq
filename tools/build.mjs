// Build:  node tools/build.mjs
//   dist/                → the installable app (GitHub Pages): hashed JS/CSS, fonts, icons, manifest, sw.js
//   dist/rafiq-hifz.html → the single-file edition (bridge for people still using the old claude.ai page)
// Optional environment:  RAFIQ_URL=https://example.org/   the app's public address (enables «انتقلنا»
//                        in the single file and is written into halaqa messages)
//                        RAFIQ_EDITION=personal           personal edition: no halaqa / teacher / student features at all
//                        RAFIQ_OUT=dir                    output directory (default dist)
import {build} from 'esbuild';
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'),dist=path.resolve(root,process.env.RAFIQ_OUT||'dist');
const rd=f=>fs.readFileSync(path.join(root,f),'utf8');
const pkg=JSON.parse(rd('package.json'));
const SITE=(process.env.RAFIQ_URL||'').trim();
const PERSONAL=process.env.RAFIQ_EDITION==='personal';
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,10);
const block=(html,name,repl)=>{const re=new RegExp(`<!--build:${name}-->[\\s\\S]*?<!--/build:${name}-->`);if(!re.test(html))throw new Error('missing build block '+name);return html.replace(re,()=>repl);};

// the QR decoder is loaded only when a camera is first opened, so it lives in its own file
async function jsqrAsset(){
  const r=await build({entryPoints:[path.join(root,'node_modules/jsqr/dist/jsQR.js')],bundle:true,format:'iife',globalName:'__jsQRmod',minify:true,target:['es2020','safari14'],write:false,legalComments:'none',
    footer:{js:'window.jsQR=__jsQRmod.default||__jsQRmod;'}});
  return r.outputFiles[0].text;
}
let JSQR='';
async function bundle(single,version){
  const r=await build({entryPoints:[path.join(root,'src/main.js')],bundle:true,format:'iife',minify:true,target:['es2020','safari14'],write:false,legalComments:'none',
    define:{__SINGLE__:String(single),__SITE_URL__:JSON.stringify(SITE),__VERSION__:JSON.stringify(version),__PERSONAL__:String(PERSONAL),__JSQR__:JSON.stringify(single?'':JSQR)}});
  return r.outputFiles[0].text;
}
async function css(){
  const r=await build({entryPoints:[path.join(root,'src/styles/app.css')],bundle:true,minify:true,write:false,loader:{'.css':'css'}});
  return r.outputFiles[0].text;
}
function copyDir(from,to){fs.mkdirSync(to,{recursive:true});for(const e of fs.readdirSync(from,{withFileTypes:true})){const a=path.join(from,e.name),b=path.join(to,e.name);e.isDirectory()?copyDir(a,b):fs.copyFileSync(a,b);}}
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);

fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(path.join(dist,'assets'),{recursive:true});
copyDir(path.join(root,'public'),dist);
const html=rd('index.html'),style=await css();
const jsqr=await jsqrAsset();JSQR=`assets/jsqr.${hash(jsqr)}.js`;
fs.writeFileSync(path.join(dist,JSQR),jsqr);
// the version names the build: package version + a hash of everything that ships
const probe=await bundle(false,'x');
const version=pkg.version+'-'+hash(probe+style+html+rd('src/sw.js')+walk(path.join(root,'public')).map(f=>hash(fs.readFileSync(f))).join(''));

// ---- installable app
const js=await bundle(false,version);
const jsName=`assets/app.${hash(js)}.js`,cssName=`assets/app.${hash(style)}.css`;
fs.writeFileSync(path.join(dist,jsName),js);fs.writeFileSync(path.join(dist,cssName),style);
let page=block(html,'css',`<link rel="stylesheet" href="${cssName}">`);
page=block(page,'js',`<script src="${jsName}" defer></script>`);
page=page.replace('<!--build:head-->','').replace('<!--/build:head-->','');
fs.writeFileSync(path.join(dist,'index.html'),page);
const precache=['./',...walk(dist).map(f=>path.relative(dist,f).split(path.sep).join('/')).filter(f=>!/^(index\.html|sw\.js|CNAME|rafiq-hifz\.html|.*LICENSE.*|licenses\/.*|\.nojekyll)$/.test(f))].sort();
fs.writeFileSync(path.join(dist,'sw.js'),rd('src/sw.js').replace('__PRECACHE__',JSON.stringify(precache)).replace('__VERSION__',JSON.stringify(version)));
fs.writeFileSync(path.join(dist,'.nojekyll'),'');

// ---- single-file edition (no service worker, no manifest; fonts as before from Google Fonts)
const sjs=await bundle(true,version);
let one=block(html,'head',`<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@700&family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">`);
one=block(one,'css',`<style>\n${style}</style>`);
one=block(one,'js',`<script>\n${sjs.replace(/<\/script/gi,'<\\/script')}</script>`);
one=one.replace(/<!--single:fonts-->[\s\S]*?<!--\/single:fonts-->/,'الموقع يحمّل خطوطه من Google Fonts.');
fs.writeFileSync(path.join(dist,'rafiq-hifz.html'),one);
const kb=f=>(fs.statSync(path.join(dist,f)).size/1024).toFixed(0)+' KB';
console.log(`built ${version}${SITE?' for '+SITE:''}\n  ${jsName} ${kb(jsName)}\n  ${cssName} ${kb(cssName)}\n  rafiq-hifz.html ${kb('rafiq-hifz.html')}\n  precached files: ${precache.length}`);
