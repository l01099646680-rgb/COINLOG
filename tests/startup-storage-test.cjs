'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto'),{JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');

// Seed the persisted records BEFORE evaluating any application script. Replacing
// trades after app initialization cannot catch initialization-order regressions.
const htmlPath=process.argv[2]||'coinlog.html',html=fs.readFileSync(htmlPath,'utf8');
const updater=fs.readFileSync(path.resolve('desktop-update.js'),'utf8');
const KEY='coinReviewLog_v1',flush=async()=>{for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve))};
const trade=(id,reviewStudio)=>({id,symbol:id==='plain'?'ETH':'BTC',dir:'long',date:'2026-12-01T00:00:00Z',entry:60000,exit:60500,pnl:1,setup:[],emo:[],mistake:[],thesis:'보존할 기록',lesson:'저장한 복기',...(reviewStudio?{reviewStudio}:{})});
const fixture=[trade('plain'),trade('legacy-on',{maOn:true,note:'이전 이동평균',drawings:[{type:'line',a:{t:1,p:100},b:{t:2,p:101},color:'#ffffff'}]}),trade('legacy-off',{maOn:false}),trade('new-indicators',{chartIndicators:[{id:'ema-50',type:'ema',period:50,color:'#ff00aa'},{id:'bb-20',type:'bb',period:20,multiplier:2.5}],note:'지표와 함께 저장한 메모'}),trade('empty-indicators',{maOn:true,chartIndicators:[]})];

async function boot(raw,{desktop=true}={}){
 const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://startup-test.invalid',runScripts:'outside-only',pretendToBeVisual:true,storageQuota:50000000}),w=dom.window;
 const events=[],writes=[],fetches=[],timers=[];let timerId=0;
 w.indexedDB=new IDBFactory();w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.Response=Response;Object.defineProperty(w,'crypto',{value:webcrypto});
 w.setInterval=(fn,delay)=>{timers.push({fn,delay});return ++timerId};w.clearInterval=()=>{};w.setTimeout=()=>++timerId;w.clearTimeout=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.HTMLElement.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});
 w.addEventListener('error',event=>events.push(event.message));w.fetch=async(...args)=>{fetches.push(args);throw Error('Unexpected network in startup test')};
 if(desktop)w.coinlogDesktop={okx:async()=>({ok:true,data:{connected:false,saved:false}})};
 if(raw!==null)w.localStorage.setItem(KEY,raw);
 w.localStorage.setItem('coinSyncUrl','https://sync-test.invalid');w.localStorage.setItem('coinSyncKey_v2','TEST_ONLY_NOT_A_SECRET');w.localStorage.setItem('coinPeriodV1',JSON.stringify({mode:'all'}));
 const originalSet=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){writes.push({key,value:String(value)});return originalSet.call(this,key,value)};
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]).join('\n');
 w.eval(scripts+`\nwindow.startupAPI={records:()=>trades,error:()=>typeof storageLoadError==='undefined'?null:storageLoadError,automatic:()=>automaticSyncAllowed,guard:()=>assertStorageReady(),save,collect:collectLocalState,persist:persistState,backup:buildBackupPayload,sync:performSync,mergeOkx:mergeOkxTrades,organize:commitOrganization,idb};`);
 await flush();
 return {dom,w,api:w.startupAPI,events,writes,fetches,close:()=>dom.window.close()};
}

(async()=>{
 // Both legacy MA and newly saved studies must survive a real fresh launch.
 const raw=JSON.stringify(fixture);let h=await boot(raw);
 try{
  assert.equal(h.api.records().length,fixture.length,'cold start must load every saved trade even if one has MA or new indicators');
  assert.equal(h.api.error(),null);assert.doesNotThrow(()=>h.api.guard());
  assert.equal(h.w.localStorage.getItem(KEY),raw,'opening the app must not rewrite persisted records');
  assert(!h.writes.some(x=>x.key===KEY),'cold start must perform no record write');
  const records=h.api.records();assert.deepEqual(Array.from(records.find(t=>t.id==='legacy-on').reviewStudio.chartIndicators,s=>s.period),[20,60]);
  assert.equal(records.find(t=>t.id==='legacy-off').reviewStudio.chartIndicators.length,0);
  assert.equal(records.find(t=>t.id==='empty-indicators').reviewStudio.chartIndicators.length,0);
  assert.equal(records.find(t=>t.id==='new-indicators').reviewStudio.chartIndicators[0].period,50);
  assert.equal(records.find(t=>t.id==='legacy-on').reviewStudio.drawings.length,1);
  assert.equal(records.find(t=>t.id==='new-indicators').reviewStudio.note,'지표와 함께 저장한 메모');
  assert.deepEqual(h.events,[]);
 }finally{h.close()}

 // No records and a deliberately empty array are normal, writable states.
 for(const empty of [null,'[]']){h=await boot(empty);try{assert.equal(h.api.error(),null);assert.equal(h.api.records().length,0);assert.doesNotThrow(()=>h.api.guard());assert.doesNotThrow(()=>h.api.save());assert.equal(h.w.localStorage.getItem(KEY),'[]')}finally{h.close()}}

 // Failed reads are not an empty journal. Protect original bytes across all
 // normal mutation/export/update entry points, including browser auto-sync.
 for(const raw of ['[{"id":"broken"',JSON.stringify({trades:fixture}),'null','"not an array"'])for(const desktop of [true,false]){
  h=await boot(raw,{desktop});
  try{
   assert(h.api.error(),'invalid non-empty storage must expose a load error');assert.equal(h.api.automatic(),false,'failed loads must disable automatic sync');
   assert.throws(()=>h.api.guard());assert.throws(()=>h.api.save());
   const before=h.w.localStorage.getItem(KEY),network=h.fetches.length,db=await h.api.idb();let photoWrites=0;const transaction=db.transaction.bind(db);
   db.transaction=(...args)=>{if(args[1]==='readwrite')photoWrites++;return transaction(...args)};
   await assert.rejects(h.api.collect(),'collecting an empty replacement state must be refused');
   await assert.rejects(h.api.backup(),'normal backup must not falsely export 0 records');
   await assert.rejects(h.api.persist({trades:[trade('overwrite')],shots:{overwrite:[{id:'bad-shot',data:'data:image/png;base64,AAAA'}]}}));
   assert.throws(()=>h.api.mergeOkx([{...trade('okx'),source:'okx',okxHash:'new'}]));
   assert.throws(()=>h.api.organize([]),'group and visibility changes must not bypass the storage guard');
   // Public sync may report the error in its status UI or reject the request;
   // either outcome must leave the network and persisted bytes untouched.
   await Promise.resolve(h.api.sync(true)).catch(()=>{});await flush();
   assert.equal(h.fetches.length,network,'manual sync must not download or upload while storage recovery is pending');
   assert.equal(photoWrites,0,'blocked persistence must not mutate screenshot storage');
   assert.equal(h.w.localStorage.getItem(KEY),before);assert.equal(before,raw);
   assert(!h.writes.some(x=>x.key===KEY),'no empty or partial state may overwrite unreadable data');
   if(desktop){
    let prepare,answer;h.w.coinlogUpdates={request:async()=>({ok:true,data:{supported:true,currentVersion:'0.10.6',phase:'idle',automatic:false}}),onStatus:()=>{},onPrepare:fn=>{prepare=fn},prepared:async result=>{answer=result}};
    h.w.eval(updater);await flush();await prepare({requestId:'storage-failure'});
    assert.equal(answer.ok,false,'updater must refuse save/quit while storage recovery is pending');assert.equal(answer.requestId,'storage-failure');assert(!h.w.document.body.inert);
    assert.equal(h.w.localStorage.getItem(KEY),raw,'updater preparation must preserve the original records');
   }
   assert.deepEqual(h.events,[]);
  }finally{h.close()}
 }
 console.log('PASS cold-start storage: legacy MA/new indicators, drawings and notes loaded before normalization; original bytes retained; empty journal accepted; invalid non-empty data blocks writes, screenshots, backup, sync and updater preparation');
})().catch(error=>{console.error(error);process.exitCode=1});
