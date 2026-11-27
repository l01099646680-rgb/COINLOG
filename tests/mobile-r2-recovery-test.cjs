'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const path=require('node:path'),root=path.resolve(__dirname,'..');
const currentHtml=fs.readFileSync(path.join(root,'coinlog.html'),'utf8');
const legacyHtml=process.env.COINLOG_LEGACY_HTML?fs.readFileSync(process.env.COINLOG_LEGACY_HTML,'utf8'):require('node:child_process').execFileSync('git',['show','c9ab857f8e9daee6a6ac18148de85f7943d128c2:coinlog.html'],{cwd:root,encoding:'utf8'});
const key='TEST_ONLY_COINLOG_SYNC_KEY',url='https://sync.invalid',fixture=i=>({id:'t_'+i,symbol:'BTC',dir:'long',date:'2026-09-02T00:00:00Z',createdAt:'2026-09-02T00:00:00Z',updatedAt:'2026-09-02T00:00:00Z',entry:100,exit:101,pnl:1,tf:'15m',setup:[],emo:[],mistake:[],thesis:'',lesson:'예전 기록'});
const old=Array.from({length:136},(_,i)=>fixture(i));old.push({...fixture(500),id:'phone-new',updatedAt:'2026-11-27T01:00:00Z',lesson:'이 휴대폰에서 새로 작성'});
function harness(html,{password=key,seed=true}={}){
 const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://l01099646680-rgb.github.io/COINLOG/coinlog.html',runScripts:'outside-only',pretendToBeVisual:true,storageQuota:50000000}),w=dom.window,errors=[],calls=[];
 w.addEventListener('error',e=>errors.push(e.message));w.indexedDB=new IDBFactory();Object.defineProperty(w,'crypto',{value:webcrypto});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.Response=Response;w.AbortController=AbortController;w.AbortSignal=AbortSignal;w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});w.setTimeout=()=>1;w.clearTimeout=()=>{};w.setInterval=()=>1;w.clearInterval=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 if(seed){w.localStorage.setItem('coinSyncUrl',url);w.localStorage.setItem('coinSyncKey_v2',password);w.localStorage.setItem('coinReviewLog_v1',JSON.stringify(old));w.localStorage.setItem('coinLastSyncError','Update this COINLOG app before syncing R2 records');}
 w.fetch=async(u,o={})=>{calls.push({url:String(u),method:o.method||'GET',body:o.body});return h.handler(String(u),o)};
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
 w.eval(scripts+`window.testAPI={sync:performSync,encrypt:encryptState,decrypt:decryptState,records:()=>trades,collect:collectLocalState,idbGet,idbSet,config:syncCfg,getShots,normalize:normalizeState,validateBackup:validateBackupData,${html===currentHtml?'recovery:mobileRecoveryNeeded,marker:mobileRecoveryMarker,backup:mobileBackupKey,hydrate:hydrateShot,':''}setRecords:v=>{trades=v},persist:persistState};`);
 const h={w,dom,errors,calls,api:w.testAPI,handler:async()=>{throw Error('Unexpected network')}};return h;
}
(async()=>{
 const h=harness(currentHtml),{w,api}=h,remote={app:'coinlog',version:2,trades:Array.from({length:200},(_,i)=>({...fixture(i),updatedAt:'2026-11-26T10:00:00Z',lesson:'서버 최신 기록'})).filter(t=>t.id!=='t_5'),tradeTombstones:{t_5:'2026-11-26T12:00:00Z'},shotTombstones:{t_3:{deletedShot:'2026-11-26T12:00:00Z'}},shots:{}};
 remote.trades[3].quantity=2;remote.trades[3].reviewStudio={drawings:[{type:'rect',tool:'circle',a:{t:1,p:2},b:{t:1,p:2},markerWidth:100,markerHeight:40,color:'#ffffff'}],note:'최신 복기',updatedAt:'2026-11-26T10:00:00Z'};
 const image='data:image/png;base64,AAAA',shotBody=JSON.stringify(await api.encrypt({kind:'coinlog-shot-v1',data:image},key)),digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(shotBody))).toString('hex'),ref='r2:'+digest;
 remote.shots.t_3=[{id:'remoteShot',data:ref,updatedAt:'2026-11-26T10:00:00Z'}];const encrypted=await api.encrypt(remote,key),posts=[];
 const handler=async(u,o)=>{
  if(u===url+'/capabilities')return new Response(JSON.stringify({ok:true,screenshots:true,screenshotProtocol:'encrypted-envelope-sha256-v1'}));
  if(u===url+'/data'&&(o.method||'GET')==='GET')return new Response(JSON.stringify({ok:true,data:encrypted,revision:'test-revision',storageMode:'r2-shots-v1'}));
  if(u===url+'/data'&&o.method==='POST'){const body=JSON.parse(o.body);if(body.storageMode!=='r2-shots-v1')return new Response(JSON.stringify({ok:false,error:'Update this COINLOG app before syncing R2 records'}),{status:426});posts.push(body);return new Response(JSON.stringify({ok:true,revision:'new'}))}
  if(u===url+'/shots/'+digest)return o.method==='HEAD'?new Response(null,{status:200}):new Response(shotBody);
  throw Error('Unexpected route '+u+' '+o.method);
 };
 try{
  const legacy=harness(legacyHtml);try{legacy.handler=handler;await legacy.api.sync(true);assert(legacy.w.localStorage.getItem('coinLastSyncError').includes('Update this COINLOG'));assert.equal(legacy.api.records().length,137);assert.equal(posts.length,0);}finally{legacy.dom.window.close()}
  h.handler=handler;const rawBefore=w.localStorage.getItem('coinReviewLog_v1');await api.sync(true);
  assert.equal(w.localStorage.getItem('coinLastSyncError'),null);assert.equal(api.records().length,200);assert.equal(api.records().find(t=>t.id==='t_3').lesson,'서버 최신 기록');assert(api.records().some(t=>t.id==='phone-new'));assert(!api.records().some(t=>t.id==='t_5'));assert.equal(api.records().find(t=>t.id==='t_3').reviewStudio.drawings[0].markerHeight,40);
  assert.equal(posts.length,0,'initial recovery must never write to the server');assert(h.calls.every(c=>c.method==='GET'));const snapshot=await api.idbGet(api.backup(api.config()));assert.equal(snapshot.state.trades.length,137);assert.equal(snapshot.state.trades[3].lesson,'예전 기록');assert.equal(api.recovery(api.config()),false);assert.equal((await api.collect()).shots.t_3[0].data,ref);assert.equal((await api.getShots('t_3'))[0].data,image);assert(w.document.getElementById('mobile-recovery-message').textContent.includes('200건'));
  await api.sync(true);assert.equal(w.localStorage.getItem('coinLastSyncError'),null);assert.equal(posts.length,1);const posted=await api.decrypt(posts[0].data,key);assert.equal(posted.trades.length,200);assert.equal(posted.shots.t_3[0].data,ref);assert.equal(posted.tradeTombstones.t_5,remote.tradeTombstones.t_5);assert.equal(posts[0].baseRevision,'test-revision');assert.equal((await api.idbGet(api.backup(api.config()))).state.trades.length,137,'retry retains original recovery snapshot');assert.deepEqual(h.errors,[]);
  for(const failure of ['network','password','empty','bad-shape','backup-quota','persist-quota']){
   const f=harness(currentHtml,{password:failure==='password'?'WRONG_TEST_PASSWORD':key});try{
    f.handler=async(u,o)=>{if(failure==='network')throw Error('offline');if(failure==='empty')return new Response(JSON.stringify({ok:true,empty:true}));if(failure==='bad-shape')return new Response(JSON.stringify({ok:true,data:await api.encrypt({broken:true},key)}));return handler(u,o)};
    if(failure==='backup-quota')f.w.eval("idbSet=async()=>{throw Error('backup quota')}");
    if(failure==='persist-quota')f.w.eval("const realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='coinReviewLog_v1')throw Error('records quota');return realSet.call(this,k,v)}");
    const initial=f.w.localStorage.getItem('coinReviewLog_v1');await f.api.sync(true);assert.equal(f.w.localStorage.getItem('coinReviewLog_v1'),initial,failure+' must retain stored records');assert(f.w.localStorage.getItem('coinLastSyncError'),failure+' error');assert(f.api.recovery(f.api.config()),failure+' cannot bypass recovery');assert(f.calls.every(c=>c.method==='GET'),failure+' cannot upload');assert.deepEqual(f.errors,[]);
   }finally{f.dom.window.close()}
  }
  const fresh=harness(currentHtml,{seed:false});try{fresh.w.localStorage.setItem('coinSyncUrl',url);fresh.w.localStorage.setItem('coinSyncKey_v2',key);assert.equal(fresh.api.recovery(fresh.api.config()),false,'new configurations retain initial upload support');}finally{fresh.dom.window.close()}
  assert.equal(api.config().key,key);assert.equal(api.config().url,url);console.log('PASS mobile R2 recovery: reproduced old-client rejection; latest records/drawings/photos/tombstones merged; phone-only record kept; first sync GET-only; original backup retained; later R2 POST correct; network/key/empty/malformed/quota failures do not upload or overwrite stored records; existing origin and keys unchanged');
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
