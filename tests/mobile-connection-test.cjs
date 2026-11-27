'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(process.env.COINLOG_APP_HTML||path.join(root,'coinlog.html'),'utf8'),mobile=fs.readFileSync(process.env.COINLOG_MOBILE_JS||path.join(root,'mobile-link.js'),'utf8');
const server='https://sync.invalid',key='TEST_ONLY_CONNECTION_KEY',official='https://coinlog-download.l01099646680.chatgpt.site/app/',github='https://l01099646680-rgb.github.io/COINLOG/coinlog.html';
const record=id=>({id,symbol:'BTC',date:'2026-11-27T00:00:00Z',updatedAt:'2026-11-27T01:00:00Z',entry:100,exit:101,dir:'long',lesson:'테스트 기록',setup:[],emo:[],mistake:[]});
function harness({url=official,storage={}}={}){
 const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url,runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,calls=[],errors=[];
 Object.defineProperty(w,'crypto',{value:webcrypto});w.indexedDB=new IDBFactory();w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.Response=Response;w.AbortController=AbortController;w.AbortSignal=AbortSignal;w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});w.setTimeout=()=>1;w.clearTimeout=()=>{};w.setInterval=()=>1;w.clearInterval=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 for(const[k,v]of Object.entries(storage))w.localStorage.setItem(k,v);
 let copied='';Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async v=>{copied=v}}});
 w.addEventListener('error',e=>errors.push(e.message));let handler=async()=>{throw Error('Unexpected network')};
 w.fetch=async(u,o={})=>{calls.push({url:String(u),method:o.method||'GET'});return handler(String(u),o)};
 w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+'\nwindow.api={encrypt:encryptState,records:()=>trades,config:syncCfg,read:()=>performSync(true),pending:mobileRecoveryNeeded,backup:mobileBackupKey,idbGet};\n'+mobile);
 const by=id=>w.document.getElementById(id);
 return {w,dom,calls,errors,api:w.api,by,copied:()=>copied,setHandler:fn=>{handler=fn},connect:async data=>{by('mobile-paste-code').value=typeof data==='string'?data:'COINLOG2-'+Buffer.from(JSON.stringify(data)).toString('base64');await by('mobile-apply-code').onclick();await Promise.resolve();}};
}
(async()=>{
 const h=harness({storage:{coinReviewLog_v1:JSON.stringify([record('phone-only')])}});
 try{
  assert(!h.by('mobile-connect-guide').hidden);h.by('mobile-connect-open').click();assert(h.by('app-settings').open);assert.equal(h.w.document.activeElement.id,'mobile-paste-code');
  const state={app:'coinlog',version:2,trades:[record('from-pc')],shots:{},tradeTombstones:{},shotTombstones:{}},encrypted=await h.api.encrypt(state,key);
  h.setHandler(async()=>new Response(JSON.stringify({ok:true,data:encrypted,storageMode:'r2-shots-v1',revision:'fixture'})));
  await h.connect({url:server,key});assert(h.by('mobile-connect-status').textContent.includes('연결 완료 · 2건'),h.by('mobile-connect-status').textContent);assert.equal(h.api.records().length,2);assert(h.api.records().some(t=>t.id==='phone-only'));assert(h.calls.every(c=>c.method==='GET'),'connection must only read server');assert.equal(h.api.pending(h.api.config()),false);assert(h.by('mobile-connect-guide').hidden);assert.equal((await h.api.idbGet(h.api.backup(h.api.config()))).state.trades[0].id,'phone-only');assert.equal(h.by('mobile-paste-code').value,'');assert(!h.w.document.body.textContent.includes(key));assert.deepEqual(h.errors,[]);
  for(const failure of ['malformed','bad-url','network','wrong-key','empty','storage']){
   const f=harness();try{
    f.setHandler(async()=>{if(failure==='network')throw Error('offline');if(failure==='empty')return new Response(JSON.stringify({ok:true,empty:true}));return new Response(JSON.stringify({ok:true,data:encrypted,storageMode:'r2-shots-v1'}));});
    if(failure==='storage')f.w.eval("const originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='coinSyncKey_v2')throw Error('quota');return originalSet.call(this,k,v)}");
    const value=failure==='malformed'?'COINLOG2-broken':{url:failure==='bad-url'?'javascript:alert(1)':server,key:failure==='wrong-key'?'WRONG_TEST_CONNECTION_KEY':key};
    await f.connect(value);assert(!f.by('mobile-connect-status').textContent.includes('연결 완료'));assert.equal(f.api.records().length,0);assert(!f.by('mobile-connect-guide').hidden);assert(f.calls.every(c=>c.method==='GET'));assert.deepEqual(f.errors,[]);
    if(['malformed','bad-url','storage'].includes(failure)){assert.equal(f.calls.length,0);assert.equal(f.w.localStorage.getItem('coinSyncUrl'),null);assert.equal(f.w.localStorage.getItem('coinSyncKey_v2'),null);}else{assert(f.api.pending(f.api.config()));await f.api.read();assert(f.calls.every(c=>c.method==='GET'),'failed retry cannot upload');}
   }finally{f.dom.window.close();}
  }
  const existing=harness({url:github,storage:{coinSyncUrl:server,coinSyncKey_v2:key,coinReviewLog_v1:JSON.stringify([record('existing')])}});try{
   assert.equal(existing.w.location.href,github);assert.equal(existing.api.records().length,1);assert.equal(existing.by('mobile-connect-guide').querySelector('a').href,official);assert(!existing.by('mobile-existing-backup').disabled);
   await existing.connect({url:'https://different.invalid',key});assert(existing.by('mobile-connect-status').textContent.includes('다른 연결'));assert.equal(existing.api.config().url,server);assert.equal(existing.calls.length,0);assert.equal(existing.api.records().length,1);
   existing.by('mobile-existing-copy').click();await Promise.resolve();const decoded=JSON.parse(Buffer.from(existing.copied().slice(9),'base64').toString());assert.equal(decoded.url,server);assert.equal(decoded.key,key);assert(!existing.w.document.body.textContent.includes(key));assert.deepEqual(existing.errors,[]);
  }finally{existing.dom.window.close();}
  console.log('PASS mobile connection: visible entry opens PC connection; read-only first recovery retains phone records and backup; codes cleared; network, key and empty failures never upload; storage rollback; other connection protected; GitHub address/data retained');
 }finally{h.dom.window.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
