// End-to-end tests run the same specs against:
//   app     the built installable app, served from dist/ (http://localhost:4173/)
//   single  the built single-file edition (dist/rafiq-hifz.html), served from the same local server
//   legacy  the original single file as received (legacy/rafiq-hifz-personal.html), served on :4174 — only tests tagged
//           @base, i.e. behaviour that already existed there; this is the «must not break» baseline
// All three are served over http: Chromium does not keep localStorage reliably across reloads of file:// pages.
import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'tests/e2e',
  timeout:45000,
  fullyParallel:true,
  forbidOnly:!!process.env.CI,
  retries:0,
  reporter:process.env.CI?[['list'],['json',{outputFile:'test-results/e2e.json'}]]:[['list']],
  use:{viewport:{width:390,height:844},locale:'ar',timezoneId:'Asia/Kuwait',trace:'off',serviceWorkers:'block'},
  webServer:[{command:'node tools/serve.mjs dist 4173',url:'http://localhost:4173/',reuseExistingServer:!process.env.CI},
    {command:'node tools/serve.mjs legacy 4174',url:'http://localhost:4174/rafiq-hifz-personal.html',reuseExistingServer:!process.env.CI}],
  projects:[
    {name:'app',metadata:{target:'http://localhost:4173/',kind:'app'}},
    {name:'single',metadata:{target:'http://localhost:4173/rafiq-hifz.html',kind:'single'},grepInvert:/@app-only/},
    {name:'legacy',metadata:{target:'http://localhost:4174/rafiq-hifz-personal.html',kind:'legacy'},grep:/@base/}
  ]
});
