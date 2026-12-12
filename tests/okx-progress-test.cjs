'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{OkxService,convertPosition}=require('../desktop/okx.cjs');
const credentials={key:'TEST_KEY',secret:'TEST_SECRET',passphrase:'TEST_PASSPHRASE'},secure={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};
const time=Date.parse('2026-11-22T15:30:13Z'),base={type:'2',instId:'TEST-USDT-SWAP',direction:'long',mgnMode:'isolated',openAvgPx:'100',closeAvgPx:'101',openMaxPos:'2',lever:'5',realizedPnl:'1',pnlRatio:'.01'};
const row=(id,t=time)=>({...base,posId:id,cTime:String(t-60000),uTime:String(t)}),old=row('old',time-3*86400000),fresh=Array.from({length:130},(_,i)=>row('new-'+i,time-i*60000));
const until=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,2))}throw Error('timeout')};
(async()=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'coinlog-progress-'));let service,rows=[old],failOlder=false,holdOlder=false,release,unauthorized=false,calls=[],instrumentFails=false;
 const fetch=async(raw,options)=>{
  const u=new URL(raw);calls.push(u);assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');let data;
  if(u.pathname.endsWith('/config'))data=[{uid:'sample-account'}];
  else if(u.pathname.endsWith('/instruments')){if(instrumentFails)return {ok:false,status:503,json:async()=>({code:'503'})};data=[{instId:base.instId,ctValCcy:'TEST',ctVal:'1'}]}
  else {assert(u.pathname.endsWith('/positions-history'));if(unauthorized)return {ok:false,status:401,json:async()=>({code:'50111'})};
   if(u.searchParams.has('after')&&holdOlder)await new Promise(r=>release=r);
   if(u.searchParams.has('after')&&failOlder)return {ok:false,status:503,json:async()=>({code:'503'})};
   data=rows.filter(r=>(!u.searchParams.has('after')||+r.uTime<+u.searchParams.get('after'))&&(!u.searchParams.has('before')||+r.uTime>+u.searchParams.get('before'))).slice(0,100);
  }
  return {ok:true,json:async()=>({code:'0',data})};
 };
 try{
  service=new OkxService({fetch,safeStorage:secure,directory,automatic:false,sleep:async()=>{}});await service.connect(credentials);await service.refresh();const previous=service.status();assert.equal(previous.tradeCount,1);
  rows=[...fresh,old];holdOlder=true;failOlder=true;const first=service.refresh(),second=service.refresh();assert.equal(first,second,'manual refresh must join the active query rather than return an old snapshot');await until(()=>!!release);
  const running=service.status({since:previous.revision});assert(running.running);assert.equal(running.progress.scanned,100);assert.equal(running.tradeCount,101);assert.equal(running.unchanged,false);assert.equal(running.latestClose,new Date(time).toISOString());assert.equal(service.status({includeTrades:false}).trades.length,0);
  holdOlder=false;release();await first;let result=service.status();assert(result.partial);assert(result.error.includes('503'));assert.equal(result.tradeCount,101,'latest trades must survive an older-page failure');assert.equal(result.lastSync,previous.lastSync);assert.notEqual(result.revision,previous.revision);
  const failures=calls.filter(u=>u.pathname.endsWith('/positions-history')&&u.searchParams.has('after'));assert.equal(failures.length,2,'one bounded retry for transient errors');
  failOlder=false;await service.refresh();result=service.status();assert.equal(result.error,'');assert.equal(result.partial,false);assert.equal(result.tradeCount,131);assert.equal(result.progress.phase,'done');
  const revision=result.revision;calls=[];await service.refresh();assert(calls.every(u=>u.pathname.endsWith('/positions-history')),'cached account/catalog must avoid repeated setup requests');assert(calls[0].searchParams.has('before'));assert.equal(service.status().revision,revision);assert(service.status({since:revision}).unchanged);assert.equal(service.status({since:revision}).trades.length,0);
  calls=[];unauthorized=true;const preserved=service.status();await service.refresh();assert.equal(calls.length,1,'authentication errors must not be retried');assert.equal(service.status().tradeCount,preserved.tradeCount);assert.equal(service.status().revision,preserved.revision);unauthorized=false;
  const optional=convertPosition({...row('optional'),pnlRatio:'',realizedPnl:''},new Map(),'account');assert(optional);assert.equal(optional.realized,null);assert.equal(optional.pnl,1);assert.equal(convertPosition({...row('partial'),type:'1'},new Map(),'account'),null);
  assert(convertPosition({...row('symbol'),instId:'PIEVERSE-USDT-SWAP'},new Map(),'account'),'all supported USDT symbols use the same import path');
  service.stop();instrumentFails=true;rows=[row('catalog-failure')];service=new OkxService({fetch,safeStorage:secure,directory,automatic:false,sleep:async()=>{}});await service.connect(credentials);await service.refresh();assert.equal(service.status().tradeCount,1);assert.equal(service.status().trades[0].quantity,null);assert(service.status().progress.warning);assert.equal(service.status().error,'');
  console.log('PASS OKX progress: immediate latest-page publication, shared in-flight query, retained new trades after older-page failure, bounded retry, incremental overlap, revision-aware status, optional PnL fields, catalog fallback and redacted auth failure');
 }finally{service?.stop();await fs.rm(directory,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
