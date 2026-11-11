// Renders the PNG app icons from public/icons/icon.svg (run once; the PNGs are committed).
import {chromium} from 'playwright';
import fs from 'node:fs';
const svg=fs.readFileSync('public/icons/icon.svg','utf8');
const b=await chromium.launch();
async function shot(file,size,{maskable=false,radius=true}={}){
  const p=await b.newPage({viewport:{width:size,height:size}});
  // maskable: full-bleed background with the mark inside the safe zone (inner 80%)
  const art=maskable?svg.replace('rx="112"','rx="0"').replace('translate(96 96) scale(13.333)','translate(136 136) scale(10)'):radius?svg:svg.replace('rx="112"','rx="0"');
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${art}`);
  await p.screenshot({path:file,omitBackground:true});await p.close();
}
await shot('public/icons/icon-192.png',192);
await shot('public/icons/icon-512.png',512);
await shot('public/icons/icon-maskable-512.png',512,{maskable:true});
await shot('public/icons/apple-touch-icon.png',180,{radius:false});
await b.close();
