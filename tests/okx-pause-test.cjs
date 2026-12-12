'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {OkxService}=require('../desktop/okx.cjs');
const row={type:'2',instId:'BTC-USDT-SWAP',direction:'long',posId:'test',cTime:'1700000000000',uTime:'1700000300000',openAvgPx:'35000',closeAvgPx:'35100',openMaxPos:'20',lever:'5',realizedPnl:'18.5',pnlRatio:'0.02'};
const credentials={key:'TEST_KEY',secret:'TEST_SECRET',passphrase:'TEST_PASSPHRASE'};
const safeStorage={isEncryptionAvailable:()=>true,encryptString:text=>Buffer.from(text),decryptString:bytes=>bytes.toString()};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitUntil(fn){for(let i=0;i<100;i++){if(fn())return;await sleep(5)}throw Error('timeout')}
(async()=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'coinlog-paused-'));let service,calls=0,hold=false,release,aborted=false;
 const fetch=async(url,options)=>{
  calls++;const pathname=new URL(url).pathname;
  if(pathname.endsWith('positions-history')&&hold)await new Promise((resolve,reject)=>{release=resolve;options.signal.addEventListener('abort',()=>{aborted=true;reject(Error('aborted'))},{once:true})});
  const data=pathname.endsWith('/config')?[{uid:'test_account'}]:pathname.endsWith('/instruments')?[{instId:row.instId,ctValCcy:'BTC',ctVal:'0.01'}]:[row];
  return {ok:true,json:async()=>({code:'0',data})};
 };
 try{
  service=new OkxService({fetch,safeStorage,directory,automatic:false,interval:30});
  await service.start();assert.equal(calls,0);await service.connect(credentials);assert.equal(calls,1);assert.equal(service.timer,undefined);
  await sleep(70);assert.equal(calls,1,'connection must not start automatic history requests');
  service.stop();calls=0;service=new OkxService({fetch,safeStorage,directory,automatic:false,interval:30});
  await service.start();await sleep(70);assert.equal(calls,0,'restoring saved API credentials must not query OKX');
  await service.refresh();const manualCalls=calls;assert.equal(service.status().trades.length,1);await sleep(70);assert.equal(calls,manualCalls);
  assert.equal(service.status({includeTrades:false}).tradeCount,1);assert.equal(service.status({includeTrades:false}).trades.length,0);
  assert.equal(service.status({since:service.status().lastSync}).unchanged,true);
  service.setAutomatic({enabled:true});await waitUntil(()=>!service.status().running);await sleep(50);assert(calls>manualCalls);
  service.setAutomatic({enabled:false});const pausedCalls=calls;await sleep(80);assert.equal(calls,pausedCalls);
  hold=true;release=undefined;aborted=false;const before=service.status().lastSync;
  service.setAutomatic({enabled:true});await waitUntil(()=>typeof release==='function');service.setAutomatic({enabled:false});await sleep(30);
  assert(aborted,'pausing must abort the active automatic request');assert.equal(service.status().running,false);assert.equal(service.status().lastSync,before);assert.equal(service.status().trades.length,1);
  // Disabling automatic work must not cancel an explicitly requested manual refresh.
  release=undefined;aborted=false;const manual=service.refresh();await waitUntil(()=>typeof release==='function');service.setAutomatic({enabled:false});
  assert.equal(aborted,false);assert.equal(service.status().running,true);hold=false;release();await manual;assert.equal(service.status().trades.length,1);
  assert.throws(()=>service.setAutomatic({enabled:'yes'}));
  console.log('PASS OKX pause: no requests after saved-credential restore, manual refresh without repeat, metadata-only status, opt-in automatic polling, pause cancellation, preserved history, manual request retention');
 }finally{service?.stop();await fs.rm(directory,{recursive:true,force:true})}
})().catch(error=>{console.error(error);process.exitCode=1});
