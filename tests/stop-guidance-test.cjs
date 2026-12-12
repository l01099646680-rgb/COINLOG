'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
(async()=>{
 const {w,dom,errors,q,click,flush,until,api}=await createHarness();
 try{
  let mode='wrong-short',requests=0,release;
  const response=data=>({ok:true,json:async()=>({code:'0',data})});
  w.fetch=async raw=>{
   const url=new URL(raw);assert.equal(url.origin,'https://www.okx.com');
   if(url.pathname.endsWith('/instruments'))return response([{tickSz:'0.1'}]);
   assert(url.pathname.endsWith('/history-candles'));requests++;
   if(mode==='offline')return {ok:false,status:503};
   const entry=Number(url.searchParams.get('after'))-1,iv=900000,start=Math.floor(entry/iv)*iv-iv;
   const high=mode==='wrong-short'?'99':mode==='wrong-long'?'130':'120',low=mode==='wrong-long'?'105':'80';
   const mid=String((Number(high)+Number(low))/2),payload=response([[String(start),mid,high,low,mid,'1','1','1','1']]);
   if(mode==='held')return new Promise(resolve=>{release=()=>resolve(payload)});
   return payload;
  };
  const input=(id,value)=>{const el=q('#'+id);el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
  const fill=(dir,label)=>{
   click('#btn-reset');click('.tab[data-view=log]');
   input('f-symbol','BTC');input('f-entry','100');input('f-exit',dir==='short'?'110':'90');input('f-quantity','0.25');input('f-pnl','');input('f-date-d','2026-11-19');input('f-date-t','12:00');input('f-thesis',label);
   click('#f-dir .seg[data-v='+dir+']');q('#f-tf').value='15m';q('#f-tf').dispatchEvent(new w.Event('change',{bubbles:true}));
  };
  const note=()=>q('#stop-auto-note').textContent,record=label=>api.records().find(trade=>trade.thesis===label);
  fill('short','short-loss');await until(()=>note().includes('추천을 생략'));
  assert(note().includes('가격 기준 손실 -10.00%'));assert(note().includes('선택 입력'));assert(!note().includes('자동 입력 안 됨'));assert.equal(q('#f-stop').value,'');assert.equal(q('#stop-error').textContent,'');
  click('#btn-save');const short=record('short-loss');assert(short);assert(short.pnl<0);assert.equal(short.stop,null);assert.equal(short.r,null);assert.equal(short.quantity,.25);assert(!note().includes('가격 기준 손실'),'reset must clear the previous trade result');
  mode='wrong-long';fill('long','long-loss');await until(()=>note().includes('추천을 생략'));assert(note().includes('가격 기준 손실'));assert(note().includes('낮지 않아 롱'));click('#btn-save');assert(record('long-loss').pnl<0);assert.equal(record('long-loss').r,null);
  // Valid old-candle suggestions still use the original tick/entry-time algorithm.
  mode='valid';fill('short','valid-suggestion');await until(()=>q('#f-stop').value==='120.1');assert(note().includes('추천 120.1'));assert(note().includes('가격 기준 손실'));const queried=requests;
  input('f-exit','90');assert(note().includes('가격 기준 수익'));assert.equal(q('#f-stop').value,'120.1');assert.equal(requests,queried,'editing actual exit must not query or replace the planned stop');
  click('#btn-save');assert(record('valid-suggestion').r>0);assert.equal(record('valid-suggestion').stopAutoMeta.kind,'previous-wick-v1');
  // A manually recorded plan has its own risk denominator; never infer it from the losing exit.
  mode='wrong-short';fill('short','manual-plan');input('f-stop','125');input('f-entry','100');const beforeManual=requests;await flush();assert.equal(q('#f-stop').value,'125');assert(note().includes('직접 입력한 손절 기준가 유지'));click('#btn-save');const manual=record('manual-plan');assert(manual.r<0&&manual.r!==-1);assert(Math.abs(manual.r-(100-110)/(125-100))<1e-10);assert.equal(requests,beforeManual);
  // Save is allowed during the debounce and while a market reply is outstanding.
  mode='valid';fill('short','save-before-query');const beforeDebounce=requests;click('#btn-save');assert(record('save-before-query'));assert.equal(record('save-before-query').stop,null);await new Promise(resolve=>setTimeout(resolve,500));assert.equal(requests,beforeDebounce);
  mode='held';fill('short','save-during-query');await until(()=>!!release);assert(note().includes('조회 중'));click('#btn-save');assert(record('save-during-query'));assert.equal(record('save-during-query').stop,null);assert.equal(record('save-during-query').r,null);release();await flush();assert.equal(q('#f-stop').value,'');assert(!note().includes('조회 중'),'late responses must not restore a stop into the next form');
  mode='offline';fill('short','offline-save');await until(()=>note().includes('추천하지 못했어요'));assert(note().includes('비워 두고 저장'));click('#btn-save');assert(record('offline-save'));assert.equal(record('offline-save').stop,null);
  // Editing an existing imported loss preserves its exchange identity and can still be saved without a plan.
  const imported=api.records().find(trade=>trade.id==='one');Object.assign(imported,{symbol:'BTC',dir:'short',entry:100,exit:110,stop:null,quantity:.25,pnl:-10,source:'okx',okxId:'synthetic-import-id',stopAutoEnabled:true,thesis:'imported-loss'});api.save();api.editTrade('one');assert(note().includes('가격 기준 손실'));assert.equal(q('#f-stop').value,'');click('#btn-save');assert.equal(record('imported-loss').okxId,'synthetic-import-id');assert.equal(record('imported-loss').source,'okx');assert.equal(record('imported-loss').stop,null);assert.equal(record('imported-loss').r,null);
  assert.deepEqual(errors,[]);
  console.log('PASS stop guidance: short/long losing exits recognized independently of candle suggestions, optional empty stop, valid tick-based plan and R retained, manual plan protected, save during debounce/request/offline, stale-reply protection, reset and imported identity retained');
 }finally{dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
