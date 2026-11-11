// Builds a private copy of the app for specs that need their own server (service worker, «انتقلنا»).
import {execFileSync,spawn} from 'node:child_process';
import path from 'node:path';import http from 'node:http';
export async function ownBuild(name,port,env={}){
  const dir=path.resolve('test-results/builds',name);
  execFileSync('node',['tools/build.mjs'],{env:{...process.env,RAFIQ_OUT:dir,...env},stdio:'pipe'});
  const srv=spawn('node',['tools/serve.mjs',dir,String(port)],{stdio:'ignore'});
  const url=`http://localhost:${port}/`;
  for(let i=0;i<50;i++){
    const ok=await new Promise(r=>{http.get(url,res=>{res.resume();r(res.statusCode===200);}).on('error',()=>r(false));});
    if(ok)return{dir,url,stop:()=>srv.kill()};
    await new Promise(r=>setTimeout(r,100));
  }
  srv.kill();throw new Error('test server did not start');
}
