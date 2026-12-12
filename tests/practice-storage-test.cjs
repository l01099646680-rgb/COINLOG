'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const html=fs.readFileSync('coinlog.html','utf8'),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const KEY='coinReviewLog_v1',PRACTICE='coinReviewPractice_v1',EXTRAS='coinReviewStateExtras_v1',TOMBS='coinTradeTombstones_v2',SHOT_TOMBS='coinShotTombstones_v2';
const plain=value=>JSON.parse(JSON.stringify(value)),same=(a,b,message)=>assert.deepEqual(plain(a),plain(b),message);
const flush=async()=>{for(let i=0;i<7;i++)await new Promise(resolve=>setImmediate(resolve))};
const real={id:'real-one',symbol:'ETH',dir:'long',date:'2026-11-19T08:00:00Z',entry:100,exit:102,stop:99,pnl:2,tf:'15m',setup:[],emo:[],mistake:[],thesis:'실제 거래',lesson:''};
const practice=(id='practice-one',extra={})=>({id,recordType:'practice',title:'구간 연습',symbol:'BTC',src:'okx',tf:'15m',date:'2026-11-19T08:00:00.000Z',rangeStart:'2026-11-19T08:00:00.000Z',rangeEnd:'2026-11-20T08:00:00.000Z',dir:null,entry:null,stop:null,target:null,entryDate:null,createdAt:'2026-11-20T09:00:00.000Z',updatedAt:'2026-11-20T09:00:00.000Z',reviewStudio:{note:'연습 메모',drawings:[{type:'line',a:{t:1,p:100},b:{t:2,p:101},color:'#ffffff'}],chartIndicators:[{id:'ema',type:'ema',period:20}],multiChart:{layout:'columns-2',panels:[{tf:'1H',src:'okx',note:'보조 차트',drawings:[]}]}},...extra});
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+afoQAAAAASUVORK5CYII=';
async function boot({records=[real],practiceRaw=null,extrasRaw=null,storage={},factory=new IDBFactory()}={}){
 const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://practice-storage.invalid',runScripts:'outside-only',pretendToBeVisual:true,storageQuota:50000000}),w=dom.window,errors=[],writes=[],fetches=[],blobs=[];
 w.indexedDB=factory;Object.defineProperty(w,'crypto',{value:webcrypto});Object.assign(w,{TextEncoder,TextDecoder,Response,AbortController,AbortSignal,Blob});
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.HTMLAnchorElement.prototype.click=()=>{};
 w.URL.createObjectURL=blob=>{blobs.push(blob);return 'blob:test'};w.URL.revokeObjectURL=()=>{};
 let timer=0;w.setTimeout=w.setInterval=()=>++timer;w.clearTimeout=w.clearInterval=()=>{};
 w.coinlogDesktop={okx:async()=>({ok:true,data:{connected:false,saved:false}})};
 w.addEventListener('error',e=>errors.push(e.message));w.fetch=async(...args)=>{fetches.push(args);throw Error('Unexpected network')};
 w.localStorage.setItem(KEY,JSON.stringify(records));if(practiceRaw!==null)w.localStorage.setItem(PRACTICE,practiceRaw);if(extrasRaw!==null)w.localStorage.setItem(EXTRAS,extrasRaw);
 w.localStorage.setItem('coinPeriodV1',JSON.stringify({mode:'all'}));for(const [key,value]of Object.entries(storage))w.localStorage.setItem(key,value);
 const set=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){writes.push({key,value:String(value)});return set.call(this,key,value)};
 w.eval(scripts+`\nwindow.practiceAPI={records:()=>trades,practice:()=>practiceReviews,setPractice:value=>{practiceReviews=value},error:()=>storageLoadError,practiceError:()=>practiceLoadError,extras:()=>syncStateExtras,tombs:()=>tradeTombstones,queued:()=>syncQueued,resetQueued:()=>{syncQueued=false},automatic:()=>automaticSyncAllowed,importBusy:()=>importRunning,collect:collectLocalState,persist:persistState,backup:buildBackupPayload,validate:validateBackupData,overwrite:makeOverwriteState,normalize:normalizeState,merge:mergeStates,savePractice:savePracticeReviews,saveReview:saveReviewRecords,find:findReviewRecord,remove:deletePracticeRecord,stats:()=>{renderStats();return document.getElementById('view-stats').textContent},period:periodTrades,filtered:filteredTradeRows,raws:()=>Object.fromEntries([KEY,PRACTICE_KEY,TRADE_TOMB_KEY,SHOT_TOMB_KEY,STATE_EXTRAS_KEY].map(k=>[k,localStorage.getItem(k)])),idb,idbGet,idbSet};`);
 await flush();return {dom,w,api:w.practiceAPI,errors,writes,fetches,blobs,factory,close:()=>dom.window.close()};
}
(async()=>{
 let h=await boot();
 try{
  const {w,api}=h,raw=w.localStorage.getItem(KEY),actual=plain(api.records()),stats=api.stats();
  same(api.practice(),[]);api.setPractice([practice()]);api.savePractice();
  assert.equal(w.localStorage.getItem(KEY),raw,'creating practice never writes actual trades');same(api.records(),actual);assert.equal(api.stats(),stats);assert.equal(api.period().length,1);assert.equal(api.filtered().length,1);
  assert(!h.writes.some(write=>write.key===KEY));assert.equal(api.find('practice-one').recordType,'practice');assert.equal(api.find('real-one').symbol,'ETH');
  const record=api.find('practice-one');for(const field of ['dir','entry','stop','target','entryDate'])assert.equal(record[field],null);for(const field of ['exit','pnl','realized'])assert(!Object.hasOwn(record,field));
  same(record.reviewStudio.multiChart.panels[0].note,'보조 차트');record.entry=101;record.stop=99;record.target=105;record.dir='long';record.entryDate='2026-11-19T10:00:00Z';record.futureField={retained:true};api.saveReview(record);
  assert.equal(w.localStorage.getItem(KEY),raw);assert.equal(api.find('practice-one').entry,101);same(api.find('practice-one').futureField,{retained:true});
  const clean=w.normalizePracticeReview(practice('practice-clean',{pnl:10,exit:200,realized:99,source:'okx',okxId:'x',entry:0,stop:-1,target:'bad'}));
  for(const field of ['exit','pnl','realized','source','okxId'])assert(!Object.hasOwn(clean,field));assert.equal(clean.entry,null);assert.equal(clean.stop,null);assert.equal(clean.target,null);
  for(const patch of [{id:'not-practice'},{rangeEnd:'2026-11-19T08:00:00Z'},{rangeStart:'bad'},{src:'unknown'},{tf:'garbage'},{symbol:''}])assert.equal(w.normalizePracticeReview({...practice(),...patch}),undefined);
  const normalized=api.normalize({trades:[real,practice()],practiceReviews:[practice()]});assert.equal(normalized.trades.length,1);assert.equal(normalized.practiceReviews.length,1);
  const shots=await w.addReviewShot('practice-one',image);assert.equal((await w.getShotRecords('practice-one'))[0].reviewScope,'practice');await w.addShot('real-one',image);assert.equal((await w.getShotRecords('real-one'))[0].reviewScope,'trade');
  await assert.rejects(w.addShot('real-one',image,{reviewScope:'practice'}));assert.equal((await w.addReviewShot('practice-one',image)).id,shots.id);
  const backup=plain(await api.backup());assert.equal(backup.trades.length,1);assert.equal(backup.practiceReviews.length,1);assert.equal(backup.shots['practice-one'][0].reviewScope,'practice');same(api.validate(backup).practiceReviews,backup.practiceReviews);
  const legacy=api.validate({app:'coinlog',version:2,trades:[real],shots:{}});assert(!Object.hasOwn(legacy,'practiceReviews'));const overwritten=api.overwrite(backup,legacy);same(overwritten.practiceReviews,backup.practiceReviews);same(overwritten.shots['practice-one'],backup.shots['practice-one']);
  const explicitlyEmpty=api.overwrite(backup,{...legacy,practiceReviews:[]});assert.equal(explicitlyEmpty.practiceReviews.length,0);assert(explicitlyEmpty.tradeTombstones['practice-one']);assert(!explicitlyEmpty.shots['practice-one']);
  const newer={...backup,practiceReviews:backup.practiceReviews.map(p=>({...p,title:'새 메모',updatedAt:'2099-01-01T00:00:00.000Z'}))};same(api.merge(backup,newer).practiceReviews,newer.practiceReviews);
  const oldClient={trades:backup.trades,shots:{'real-one':backup.shots['real-one']}};const merged=api.merge(backup,oldClient);same(merged.practiceReviews,backup.practiceReviews);same(merged.shots['practice-one'],backup.shots['practice-one']);
  const deleted=api.merge(backup,{trades:[],tradeTombstones:{'practice-one':'2099-01-01T00:00:00Z'}});assert.equal(deleted.practiceReviews.length,0);assert(!deleted.shots['practice-one']);same(deleted.trades,backup.trades);
  const beforePractice=w.localStorage.getItem(PRACTICE),beforeTombs=w.localStorage.getItem(TOMBS),set=w.Storage.prototype.setItem;
  w.Storage.prototype.setItem=function(key,value){if(key===TOMBS)throw Error('quota');return set.call(this,key,value)};
  assert.throws(()=>api.remove('practice-one'));w.Storage.prototype.setItem=set;assert.equal(w.localStorage.getItem(PRACTICE),beforePractice);assert.equal(w.localStorage.getItem(TOMBS),beforeTombs);assert(api.find('practice-one'));assert.equal(w.localStorage.getItem(KEY),raw);
  assert(api.remove('practice-one'));assert(!api.find('practice-one'));assert(api.tombs()['practice-one']);assert.equal(w.localStorage.getItem(KEY),raw);same(api.records(),actual);assert.equal(api.stats(),stats);
  const restored=api.overwrite(await api.collect(),backup);await api.persist(restored);assert.equal(api.practice().length,1);assert.equal((await w.getShotRecords('practice-one')).length,1);
  const beforeOkx=plain(api.practice()),result=w.mergeOkxTrades([{...real,id:'okx-real',symbol:'BTC',source:'okx',okxHash:'a',entry:101,exit:105,date:'2026-11-19T10:00:00Z',exitDate:'2026-11-19T12:00:00Z'}]);assert.equal(result.added,1);assert.equal(result.possibleDuplicates,0);same(api.practice(),beforeOkx);assert(api.records().every(r=>r.recordType!=='practice'));
  same(h.errors,[]);
 }finally{h.close()}

 // Malformed practice reads preserve both raw stores and block every write path.
 for(const raw of ['{broken','null','{}',JSON.stringify([practice(),{id:'practice-bad'}]),JSON.stringify([practice(),practice()])]){
  h=await boot({practiceRaw:raw});try{
   const {w,api}=h,actual=w.localStorage.getItem(KEY);assert(api.error());assert(api.practiceError());assert.equal(api.automatic(),false);assert.equal(api.records().length,1);
   assert.throws(()=>api.savePractice());assert.throws(()=>api.saveReview(api.records()[0]));await assert.rejects(api.collect());await assert.rejects(api.backup());await assert.rejects(api.persist({trades:[]}));await assert.rejects(w.addShot('real-one',image));
   assert.equal(w.localStorage.getItem(PRACTICE),raw);assert.equal(w.localStorage.getItem(KEY),actual);assert(!h.writes.some(x=>x.key===PRACTICE||x.key===KEY));
   w.document.querySelector('[data-raw-export="practice"]').click();assert.equal(await h.blobs.at(-1).text(),raw,'raw recovery export preserves exact bytes');same(h.errors,[]);
  }finally{h.close()}
 }
 h=await boot({practiceRaw:'[]',extrasRaw:'{broken'});try{assert(h.api.error());assert.throws(()=>h.api.savePractice());assert.equal(h.w.localStorage.getItem(EXTRAS),'{broken')}finally{h.close()}

 // Multi-key import writes and the photo transaction either succeed together or roll back.
 h=await boot({practiceRaw:JSON.stringify([practice()]),extrasRaw:JSON.stringify({futureState:{value:1}})});
 try{
  const {w,api}=h;await w.addShot('practice-one',image);const before=plain(await api.collect()),raws=plain(api.raws()),photos=plain(await w.getShotRecords('practice-one')),records=plain(api.records());
  const incoming=plain(before);incoming.trades[0].entry=999;incoming.practiceReviews[0].title='가져온 연습';incoming.practiceReviews[0].entry=90;incoming.tradeTombstones.extra='2026-12-01T00:00:00Z';incoming.shotTombstones.extra={one:'2026-12-01T00:00:00Z'};incoming.futureState={value:2};incoming.shots['practice-one']=[{id:'incoming-photo',data:image,reviewScope:'practice',updatedAt:'2026-12-01T00:00:00Z'}];
  for(const failedKey of [PRACTICE,TOMBS,SHOT_TOMBS,EXTRAS]){
   const set=w.Storage.prototype.setItem;let failed=false;w.Storage.prototype.setItem=function(key,value){if(key===failedKey&&!failed){failed=true;throw Error('quota '+key)}return set.call(this,key,value)};
   await assert.rejects(api.persist(incoming));w.Storage.prototype.setItem=set;assert(failed);same(api.raws(),raws,'all raw keys restored after '+failedKey);same(api.records(),records);same(api.practice(),before.practiceReviews);same(await w.getShotRecords('practice-one'),photos,'photo transaction aborted after '+failedKey);
  }
  const db=await api.idb(),transaction=db.transaction.bind(db),set=w.Storage.prototype.setItem;let writingTx,aborted=false;
  db.transaction=(...args)=>{const tx=transaction(...args);if(args[1]==='readwrite')writingTx=tx;return tx};
  w.Storage.prototype.setItem=function(key,value){const out=set.call(this,key,value);if(key===EXTRAS&&!aborted){aborted=true;writingTx.abort()}return out};
  await assert.rejects(api.persist(incoming));w.Storage.prototype.setItem=set;db.transaction=transaction;assert(aborted);same(api.raws(),raws);same(api.records(),records);same(await w.getShotRecords('practice-one'),photos);
  for(const bad of [{},null,{trades:{}},{trades:[],practiceReviews:null},{trades:[{id:'bad',symbol:'BTC'}],practiceReviews:[]},{trades:[real,real],practiceReviews:[]}])await assert.rejects(api.persist(bad));same(api.raws(),raws);
  assert.throws(()=>api.validate({trades:[{id:'bad',symbol:'BTC'}],practiceReviews:[]}));assert.throws(()=>api.overwrite(before,{trades:[{id:'bad',symbol:'BTC'}],practiceReviews:[]}));
  const legacy={trades:before.trades,shots:{}};await api.persist(legacy);same(api.practice(),before.practiceReviews);same(await w.getShotRecords('practice-one'),photos);same(api.extras().futureState,{value:1});
  await api.persist(incoming);same(api.extras().futureState,{value:2});assert.equal(api.practice()[0].entry,90);assert.equal((await w.getShotRecords('practice-one'))[0].id,'incoming-photo');
  const storage=Object.fromEntries(Object.entries(api.raws()).filter(([,v])=>v!==null)),reopened=await boot({storage,factory:h.factory});try{same(reopened.api.practice(),api.practice());same(reopened.api.extras().futureState,{value:2});same(await reopened.w.getShotRecords('practice-one'),await w.getShotRecords('practice-one'));same(reopened.errors,[])}finally{reopened.close()}
  // Encrypted R2 and aggregate sync retain both owners and unknown state fields.
  const c={url:'https://practice-sync.invalid',key:'TEST_PRACTICE_ONLY_KEY'};w.localStorage.setItem('coinSyncUrl',c.url);w.localStorage.setItem('coinSyncKey_v2',c.key);
  const objects=new Map();let posted;
  const remote={app:'coinlog',version:2,trades:[],practiceReviews:[practice('practice-remote')],shots:{},futureRemote:{present:true}},encrypted=await w.encryptState(remote,c.key);
  w.fetch=async(raw,options={})=>{const url=String(raw),digest=url.split('/shots/')[1];if(digest){if(options.method==='PUT'){objects.set(digest,options.body);return new Response('{}')}if(options.method==='HEAD')return new Response(null,{status:objects.has(digest)?200:404});return new Response(objects.get(digest),{status:objects.has(digest)?200:404})}if(url.endsWith('/capabilities'))return new Response(JSON.stringify({ok:true,screenshots:true,recordProtocol:'r2-cas-v1',maxStateSchema:3}));if(options.method==='GET')return new Response(JSON.stringify({ok:true,data:encrypted,storageMode:'r2-shots-v1',revision:'test'}));posted=JSON.parse(options.body);const current=api.find('practice-one');current.title='업로드 중 변경';current.updatedAt='2099-01-02T00:00:00Z';api.savePractice();return new Response(JSON.stringify({ok:true,revision:'next'}))};
  const r2=await w.prepareR2State(await api.collect(),c);assert(r2.shots['practice-one'][0].data.startsWith('r2:'));assert.equal(r2.shots['practice-one'][0].reviewScope,'practice');same(r2.futureState,{value:2});await api.persist(r2);assert.equal((await w.getShots('practice-one'))[0].data,image);
  api.resetQueued();await w.runSync(c);assert(posted);assert.equal(posted.storageMode,'r2-shots-v1');const upload=await w.decryptState(posted.data,c.key);assert.equal(upload.trades.length,1);assert.equal(upload.practiceReviews.length,2);assert(upload.practiceReviews.every(p=>!Object.hasOwn(p,'pnl')));same(upload.futureState,{value:2});same(upload.futureRemote,{present:true});assert.equal(api.find('practice-one').title,'업로드 중 변경');assert(api.queued());assert.equal((await w.getShotRecords('practice-one'))[0].reviewScope,'practice');
  const backup=await api.backup();assert.equal(backup.shots['practice-one'][0].data,image);assert.equal(backup.practiceReviews.length,2);same(api.validate(backup).practiceReviews,backup.practiceReviews);same(h.errors,[]);
 }finally{h.close()}
 // A new owner created while IndexedDB is opening must not be treated as an orphan.
 h=await boot({practiceRaw:JSON.stringify([practice()])});
 try{
  const {w,api}=h,before=await api.collect(),originalIdb=w.idb,db=await originalIdb();let release;
  w.idb=()=>new Promise(resolve=>{release=resolve});api.resetQueued();const persistence=api.persist(before,true);await flush();assert(release);
  api.setPractice([...api.practice(),practice('practice-during-db')]);api.savePractice();
  await new Promise((resolve,reject)=>{const tx=db.transaction('shots','readwrite');tx.objectStore('shots').put([{id:'during-db-photo',data:image,reviewScope:'practice',updatedAt:'2026-12-01T00:00:00Z'}],'practice-during-db');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
  w.idb=originalIdb;release(db);await persistence;assert(api.find('practice-during-db'));assert.equal((await w.getShotRecords('practice-during-db'))[0].id,'during-db-photo');assert(api.queued());same(h.errors,[]);
 }finally{h.close()}
 // Start a sync transaction as soon as append reads; both captures must survive.
 h=await boot({practiceRaw:JSON.stringify([practice()])});
 try{
  const {w,api}=h,remote=plain(await api.collect()),db=await api.idb(),transaction=db.transaction.bind(db);let injected=false,merge;
  remote.shots['practice-one']=[{id:'remote-concurrent',data:image,reviewScope:'practice',updatedAt:'2026-12-01T00:00:00Z'}];
  db.transaction=(...args)=>{const tx=transaction(...args),objectStore=tx.objectStore.bind(tx);tx.objectStore=name=>{const store=objectStore(name),get=store.get.bind(store);store.get=(...keys)=>{const request=get(...keys);if(keys[0]==='practice-one'&&!injected)request.addEventListener('success',()=>{if(!injected){injected=true;merge=api.persist(remote,true)}});return request};return store};return tx};
  const appended=await w.addShot('practice-one',image);await merge;db.transaction=transaction;assert(injected);const ids=(await w.getShotRecords('practice-one')).map(s=>s.id);assert(ids.includes(appended.id));assert(ids.includes('remote-concurrent'));assert.equal(ids.length,2);same(h.errors,[]);
 }finally{h.close()}
 // Exercise the actual FileReader/import error handler, including its saved rollback snapshot.
 h=await boot({practiceRaw:JSON.stringify([practice()])});
 try{
  const {w,api}=h;await w.addShot('practice-one',image);const before=plain(await api.collect()),incoming=plain(await api.backup());incoming.trades[0].entry=777;incoming.practiceReviews[0].title='가져오기 중 실패';incoming.practiceReviews[0].updatedAt='2099-01-01T00:00:00Z';
  w.eval("showImportDialog=async()=> 'merge';downloadBackupPayload=()=>{}");
  const set=w.Storage.prototype.setItem;let fail=true;w.Storage.prototype.setItem=function(key,value){if(key===PRACTICE&&fail){fail=false;throw Error('practice quota')}return set.call(this,key,value)};
  const target={files:[new w.File([JSON.stringify(incoming)],'fixture.json',{type:'application/json'})],value:'fixture.json'};w.document.getElementById('import-file').onchange({target});
  for(let i=0;api.importBusy()&&i<150;i++)await flush();w.Storage.prototype.setItem=set;assert(!api.importBusy());assert(!fail);const after=await api.collect();same(after.trades,before.trades);same(after.practiceReviews,before.practiceReviews);same(after.shots,before.shots);assert.equal(await api.idbGet('__coinlog_pre_import_v2__'),null);same(h.errors,[]);
 }finally{h.close()}
 console.log('PASS practice storage: separate startup/key/real stats/OKX matching, null virtual plan, bounded normalization, scoped photos, backup/import/legacy overwrite/undo, tombstones, exact raw recovery, quota and IDB rollback, reopen, unknown fields, encrypted R2/sync, concurrent practice edits/new owners and actual import-handler rollback');
})().catch(error=>{console.error(error);process.exitCode=1});
