'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const html=fs.readFileSync('coinlog.html','utf8');
const fixture={app:'coinlog',version:2,trades:Array.from({length:4000},(_,i)=>({id:'test_'+i,symbol:'BTC',dir:'long',date:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),entry:100,exit:101,pnl:1,setup:[],emo:[],mistake:[],thesis:'',lesson:''})),shots:{test_0:[{id:'image',data:'data:image/png;base64,AAAA',updatedAt:'2026-01-01T00:00:00Z'}]}};
const raw=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):fixture;
const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://coinlog-test.invalid',runScripts:'outside-only',pretendToBeVisual:true,storageQuota:50000000});
const w=dom.window,tasks=new Map(),intervals=[],ipc=[],errors=[];let clock=0,timerId=0,fetches=0;
w.addEventListener('error',event=>errors.push(event.message));
w.indexedDB=new IDBFactory();
w.setInterval=fn=>{intervals.push(fn);return intervals.length};w.clearInterval=()=>{};
w.setTimeout=(fn,delay=0)=>{const id=++timerId;tasks.set(id,{at:clock+delay,fn});return id};w.clearTimeout=id=>tasks.delete(id);
const tick=ms=>{const until=clock+ms;let count=0;while(true){const next=[...tasks].filter(([,task])=>task.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;if(++count>10000)throw Error('timer runaway');tasks.delete(next[0]);clock=next[1].at;next[1].fn()}clock=until};
const flush=async()=>{for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve))};
w.fetch=async()=>{fetches++;throw Error('Unexpected network access')};
w.coinlogDesktop={
 okx:async(action,payload)=>{ipc.push({action,payload});if(action==='refresh')return {ok:true,data:{connected:true,saved:true,trades:[{...fixture.trades[0],id:'okx_manual',date:'2026-11-18T00:00:00Z',source:'okx',okxHash:'manual'}],lastSync:'2026-11-18T00:00:00Z'}};return {ok:true,data:{connected:true,saved:true,running:false,trades:[],tradeCount:0,lastSync:null}}},
 diagnostics:async()=>({version:'0.2.2',platform:'test',processes:[]})
};
w.localStorage.setItem('coinReviewLog_v1',JSON.stringify(raw.trades));
w.localStorage.setItem('coinPeriodV1',JSON.stringify({mode:'all'}));
const OriginalFormatter=w.Intl.DateTimeFormat;let formatterConstructions=0;
w.Intl.DateTimeFormat=function(...args){formatterConstructions++;return new OriginalFormatter(...args)};
w.localStorage.setItem('coinSyncUrl','https://sync.invalid');w.localStorage.setItem('coinSyncKey_v2','TEST_NOT_A_REAL_SECRET');w.localStorage.setItem('coinOkxAuto','1');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]).join('\n');
w.eval(scripts+`
 window.h={idb,normalize:normalizeState,collect:collectLocalState,persist:persistState,getShots:readShotGroups,setShots:idbSet,
  getTrades:()=>trades,setTrades:value=>{trades=value},getQueued:()=>syncQueued,clearQueued:()=>{syncQueued=false},
  setRunner:fn=>{runSync=fn},sync:performSync};
`);
(async()=>{
 await flush();const db=await w.h.idb();await flush();
 const counters={transactions:0,puts:0,deletes:0};let abortNextWrite=false;
 const originalTransaction=db.transaction.bind(db);
 db.transaction=(...args)=>{
  counters.transactions++;const tx=originalTransaction(...args),originalStore=tx.objectStore.bind(tx),wrapped=new WeakSet();
  tx.objectStore=name=>{const store=originalStore(name);if(wrapped.has(store))return store;wrapped.add(store);
   for(const operation of ['put','delete']){const original=store[operation].bind(store);store[operation]=(...values)=>{counters[operation==='put'?'puts':'deletes']++;const result=original(...values);if(abortNextWrite){abortNextWrite=false;tx.abort()}return result}}
   return store;
  };return tx;
 };
 const reset=()=>Object.assign(counters,{transactions:0,puts:0,deletes:0});
 const normalized=w.h.normalize(raw),count=normalized.trades.length;
 assert.equal(count,raw.trades.length);
 assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,0,'hidden list must not render at startup');
 assert.equal(w.document.getElementById('stats-body').childElementCount,0,'hidden statistics must not render at startup');
 // Import all data atomically, then read and rewrite the same state.
 reset();await w.h.persist(normalized,false);assert.equal(counters.transactions,1);assert.equal(counters.deletes,0);
 assert.equal(counters.puts,Object.keys(normalized.shots).length);
 reset();const collected=await w.h.collect();assert.equal(counters.transactions,1);assert.equal(collected.trades.length,count);
 const samePhotos=(a,b)=>JSON.stringify(Object.fromEntries(Object.entries(a).sort()))===JSON.stringify(Object.fromEntries(Object.entries(b).sort()));
 assert(samePhotos(collected.shots,normalized.shots),'all images must survive batch import');
 reset();await w.h.persist(collected,true);const noOp={...counters};
 assert.deepEqual(noOp,{transactions:1,puts:0,deletes:0},'unchanged sync must not rewrite thousands of empty/photo rows');
 assert.equal(w.h.getQueued(),false,'unchanged data must not queue another sync');
 // Rollback must leave both records and images intact.
 const before=w.localStorage.getItem('coinReviewLog_v1');
 const changed=JSON.parse(JSON.stringify(collected)),photoTrade=Object.keys(changed.shots)[0];
 changed.shots[photoTrade][0].data='data:image/png;base64,CHANGED';changed.trades[0].lesson='must roll back';
 abortNextWrite=true;await assert.rejects(w.h.persist(changed,false));
 assert.equal(w.localStorage.getItem('coinReviewLog_v1'),before);
 assert(samePhotos((await w.h.collect()).shots,collected.shots),'aborted transaction must preserve photos');
 // Local changes made while a sync is waiting must win over a stale snapshot.
 const pending=w.h.persist(collected,true);const latest=w.h.getTrades().map((trade,i)=>i?trade:{...trade,lesson:'local edit',updatedAt:'2099-01-01T00:00:00Z'});
 w.h.setTrades(latest);await pending;assert.equal(w.h.getTrades()[0].lesson,'local edit');
 w.h.clearQueued();
 // Legacy image IDs must be stable and migration may remove fallback data only after commit.
 const legacyTrade=collected.trades.find(trade=>!collected.shots[trade.id]);
 w.localStorage.setItem('shot_'+legacyTrade.id,JSON.stringify([{data:'data:image/png;base64,LEGACY'}]));
 const legacyA=await w.h.getShots([legacyTrade]),legacyB=await w.h.getShots([legacyTrade]);
 assert.equal(legacyA[legacyTrade.id][0].id,legacyB[legacyTrade.id][0].id);
 const withLegacy=await w.h.collect();await w.h.persist(withLegacy,true);
 assert.equal(w.localStorage.getItem('shot_'+legacyTrade.id),null);
 assert.equal((await w.h.getShots([legacyTrade]))[legacyTrade.id][0].data,'data:image/png;base64,LEGACY');
 // Pagination is presentation only: filtering still covers the full history.
 w.document.querySelector('.tab[data-view=list]').click();assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,50);
 assert(w.document.getElementById('count-tag').textContent.includes(String(count)));
 const firstPage=w.document.querySelector('#trade-list .trade-chart').id;w.document.getElementById('list-next').click();
 assert.notEqual(w.document.querySelector('#trade-list .trade-chart').id,firstPage);
 const formatterCount=formatterConstructions;
 w.document.querySelector('.tab[data-view=stats]').click();assert(w.document.getElementById('stats-body').childElementCount>0);
 w.document.querySelector('.tab[data-view=list]').click();assert.equal(formatterConstructions,formatterCount,'date formatting must reuse its formatter');
 const all=w.h.getTrades().map((trade,i)=>i===count-1?{...trade,thesis:'__unique_last_record__'}:trade);w.h.setTrades(all);
 const search=w.document.getElementById('flt-search');search.value='__unique_last_record__';search.dispatchEvent(new w.Event('input'));
 assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,1);assert.equal(w.h.getTrades().length,count);
 // Returning to the app and leaving it idle must not launch background work.
 let syncs=0;w.h.setRunner(async()=>{syncs++;return {trades:w.h.getTrades()}});w.h.clearQueued();
 const initialIpc=ipc.length;
 w.dispatchEvent(new w.Event('focus'));w.document.dispatchEvent(new w.Event('visibilitychange'));w.dispatchEvent(new w.Event('online'));
 for(let i=0;i<8;i++){intervals.forEach(fn=>fn());tick(15000);await flush()}
 assert.equal(syncs,0);assert.equal(ipc.length,initialIpc);assert.equal(fetches,0);
 assert.equal(w.document.getElementById('sync-auto').checked,false);assert.equal(w.document.getElementById('okx-auto').checked,false);
 const auto=w.document.getElementById('sync-auto');auto.checked=true;auto.onchange({target:auto});tick(4999);await flush();assert.equal(syncs,0);
 tick(1);await flush();assert.equal(syncs,1);auto.checked=false;auto.onchange({target:auto});
 await w.h.sync(true);assert.equal(syncs,2,'manual sync must still work while automatic sync is paused');
 await w.document.getElementById('okx-refresh').onclick();assert(w.h.getTrades().some(trade=>trade.id==='okx_manual'));
 assert.equal(w.document.getElementById('okx-auto').checked,false,'manual OKX refresh must not enable repeating work');
 // Pausing an active automatic sync aborts its pending network operation.
 let cancelled=false;
 w.h.setRunner(c=>new Promise((resolve,reject)=>c.signal.addEventListener('abort',()=>{cancelled=true;reject(Error('paused'))},{once:true})));
 auto.checked=true;auto.onchange({target:auto});tick(5000);await flush();
 await w.document.getElementById('background-pause').onclick();await flush();assert(cancelled);
 assert.deepEqual(errors,[]);
 console.log(`PASS background/storage: ${count} records and ${Object.keys(normalized.shots).length} photo groups retained; unchanged sync = ${noOp.transactions} transaction, 0 writes; rollback, concurrent edit, stable legacy IDs, 50-row pagination, 120s idle with no automatic network/sync, manual actions, cancellation`);
 db.close();dom.window.close();
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
