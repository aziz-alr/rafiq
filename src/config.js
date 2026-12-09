// Build-time configuration (filled in by tools/build.mjs; all optional when running the sources directly).
/* global __SINGLE__, __SITE_URL__, __VERSION__, __PERSONAL__ */
// true in the single-file edition (the bridge kept for people who still open the old claude.ai page)
export const SINGLE=typeof __SINGLE__!=='undefined'&&__SINGLE__===true;
// the personal edition (RAFIQ_EDITION=personal): one memoriser, no halaqa, teacher or student features anywhere
export const PERSONAL=typeof __PERSONAL__!=='undefined'&&__PERSONAL__===true;
export const VERSION=typeof __VERSION__!=='undefined'?__VERSION__:'dev';
// where the app used to live; its users are shown «انتقلنا» once the new address is known
export const OLD_URL='https://claude.ai/artifact/PKKY9CUHypwJMQLEzq4n4f';
// the public address of the installable app (set RAFIQ_URL when building, once the domain is decided)
export const NEW_URL=typeof __SITE_URL__!=='undefined'&&__SITE_URL__?__SITE_URL__:'';
const here=()=>{try{return location.origin+location.pathname.replace(/index\.html$/,'');}catch(e){return '';}};
// the link written into halaqa messages
export const SITE_URL=NEW_URL||(SINGLE?OLD_URL:here());
// are we inside claude.ai's sandboxed frame? (no audio, no service worker, limited downloads)
export const inClaude=()=>{try{return !!(globalThis.claude)||/(^|\.)claude\.ai$|claudeusercontent\.com$/.test(location.hostname);}catch(e){return false;}};
