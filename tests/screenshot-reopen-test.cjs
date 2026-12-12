'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
(async()=>{
 const {w,dom,errors,q,click,until,pointer,state,open,api}=await createHarness();
 try{
  let encodes=0,width=1166,height=750;const encode=w.HTMLCanvasElement.prototype.toDataURL;
  w.HTMLCanvasElement.prototype.toDataURL=function(...args){encodes++;return encode.apply(this,args)};
  w.HTMLElement.prototype.getBoundingClientRect=()=>({width,height,left:64,top:100});
  const draw=()=>{click('[data-menu=levels]');click('.rv-tool-menu [data-tool=horizontal]');pointer('pointerdown',260,270);pointer('pointerup',260,270)};
  const close=async()=>{click('[data-act=close]');await until(()=>!q('#review-studio'))};
  const capture=async()=>{click('[data-act=snapshot]');await until(()=>!q('[data-act=snapshot]').disabled&&/저장했어요|이미/.test(q('[data-status]').textContent))};
  const count=async id=>(await api.getShotRecords(id)).length;
  await open('one');draw();await capture();assert.equal(await count('one'),1);const initial=state('one').lastScreenshot;assert(initial?.key&&initial?.id);let before=encodes;await close();assert.equal(encodes,before,'save then close must not encode or append another image');assert.equal(await count('one'),1);
  // Reopening with a different viewport and updated market candles previously bypassed pixel-hash deduplication.
  width=920;height=610;const market=w.coinlogDesktop.fetchMarket;w.coinlogDesktop.fetchMarket=async raw=>{const result=await market(raw);for(const row of result.data.data){row[1]+=.4;row[2]+=1;row[3]+=.2;row[4]+=.5}return result};
  await open('one');q('.rv-note textarea').value='메모만 수정';q('.rv-note textarea').dispatchEvent(new w.Event('input',{bubbles:true}));before=encodes;await close();assert.equal(encodes,before);assert.equal(await count('one'),1);assert.equal(state('one').note,'메모만 수정');assert.equal(state('one').lastScreenshot.key,initial.key);
  for(let i=0;i<2;i++){await open('one');before=encodes;await close();assert.equal(encodes,before);assert.equal(await count('one'),1)}
  // A changed annotation and an intentional change in visible chart range each need a new screenshot.
  await open('one');draw();await close();assert.equal(await count('one'),2);assert.notEqual(state('one').lastScreenshot.key,initial.key);
  await open('one');click('[data-act=in]');await close();assert.equal(await count('one'),3);
  let saved=state('one').lastScreenshot,shots=await api.getShotRecords('one');await api.idbSet('one',shots.filter(shot=>shot.id!==saved.id));await open('one');await close();assert.equal(await count('one'),3,'deleting a saved screenshot must allow it to be recreated');
  // Synced images keep their IDs while data becomes a private remote reference; close must not re-encode or hydrate them.
  shots=await api.getShotRecords('one');saved=state('one').lastScreenshot;const image=shots.find(shot=>shot.id===saved.id),imageData=image.data;image.data='r2:'+'d'.repeat(64);await api.idbSet('one',shots);await open('one');before=encodes;await close();assert.equal(encodes,before);assert.equal(await count('one'),3);assert((await api.getShotRecords('one')).some(shot=>shot.data===image.data));
  await api.idbSet('__r2_cache__:'+image.data,imageData);const normalized=api.normalizeState(await api.buildBackupPayload());
  assert.equal(normalized.trades.find(trade=>trade.id==='one').reviewStudio.lastScreenshot.key,saved.key,'the saved-state marker must survive backup normalization');
  // Existing 0.6.3–0.6.5 images have no marker: an unchanged first reopen adopts them without adding an image.
  await open('two');draw();await capture();click('[data-act=close-only]');const old=api.records().find(trade=>trade.id==='two');delete old.reviewStudio.lastScreenshot;api.save();assert.equal(await count('two'),1);width=800;height=570;
  await open('two');before=encodes;await close();assert.equal(encodes,before);assert.equal(await count('two'),1);assert(state('two').lastScreenshot);
  await open('two');draw();await close();assert.equal(await count('two'),2,'an edited legacy review still captures the new work');
  width=1040;height=660;await open('two');await capture();assert.equal(await count('two'),2,'saving the same chart state again must reuse its image, including after viewport changes');before=encodes;await close();assert.equal(encodes,before);assert.equal(await count('two'),2);
  assert.deepEqual(errors,[]);
  console.log('PASS screenshot reopen: save/close/reopen deduplication without re-encoding, viewport/candle/memo changes ignored, actual annotation and zoom changes captured, deleted image recreated, R2 IDs retained, backup marker retained, old-version adoption and explicit fresh capture');
 }finally{dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
