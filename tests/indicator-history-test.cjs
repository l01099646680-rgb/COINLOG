'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const plain=value=>JSON.parse(JSON.stringify(value)),iv=15*60*1000;
const rows=(end,count=100)=>Array.from({length:count},(_,i)=>{
 const t=Math.floor(end/iv)*iv-(i+1)*iv,base=100+Math.sin(t/iv*.2)*2;
 return [t,base,base+1,base-.8,base+.3,100+i];
});

async function fixture(mode='normal'){
 const h=await createHarness(),requests=[];let firstEnd;
 await h.api.idbSet('review-bars:okx:BTC:15m',null);
 h.w.coinlogDesktop.fetchMarket=async raw=>{
  const end=Number(new URL(raw).searchParams.get('after'));
  if(firstEnd===undefined)firstEnd=end;
  const older=end<firstEnd;requests.push({end,older});
  if(older&&mode==='error')throw Error('History unavailable');
  return {ok:true,data:{code:'0',data:older&&mode==='empty'?[]:rows(end,older&&mode==='small-page'?1:100)}};
 };
 await h.open('one');
 const studio=h.w.testStudio();h.w.clearTimeout(studio.pageTimer);
 assert.equal(studio.bars.length,100,'the first view must actually start without the harness cache');
 assert.equal(requests.length,1,'the initial request must not depend on extra cached candles');
 return {...h,requests,studio};
}

// Drive the existing pagination lifecycle without real 300 ms timer delays.
async function settle(h,max=40){
 const studio=h.w.testStudio();
 for(let i=0;i<max;i++){
  await h.until(()=>!studio.busy);h.w.clearTimeout(studio.pageTimer);
  const count=h.requests.length;studio.maybePage();
  if(!studio.busy&&h.requests.length===count)return;
 }
 throw Error('History pagination did not settle within its finite request budget');
}
function assertVisibleSeries(studio){
 const first=studio.barIndex(studio.view.start),last=Math.min(studio.bars.length,studio.barIndex(studio.view.end+1));
 assert(last>first,'the current viewport must contain candles');
 for(const study of studio.chartIndicators.filter(s=>s.visible)){
  const series=studio.studySeries.get(study.id);assert(series);
  for(let i=first;i<last;i++)assert(Number.isFinite(series.mid[i]),`${study.type}${study.period} must be drawn at visible candle ${i-first}`);
 }
}

(async()=>{
 const h=await fixture();
 try{
  let studio=h.studio;const originalView=plain(studio.view);
  const fetchMarket=h.w.coinlogDesktop.fetchMarket;let releaseHistory;
  const historyGate=new Promise(resolve=>{releaseHistory=resolve});
  h.w.coinlogDesktop.fetchMarket=async raw=>{const result=fetchMarket(raw);await historyGate;return result};
  studio.addStudy('ma-bundle');studio.addStudy('ema-bundle');
  assert(h.requests.some(r=>r.older),'adding MA200 must immediately request its missing history');
  assert.equal(studio.busy,true);
  assert.throws(()=>studio.snapshotCanvas(),/지표 계산용 캔들을 불러오는 중/,'an image must not capture missing study lines while their history is loading');
  const beforeScreenshot=studio.lastScreenshot;
  assert.equal(await studio.saveScreenshot(),false);assert.equal(studio.lastScreenshot,beforeScreenshot);
  assert.equal((await h.api.getShotRecords('one')).length,0,'blocked capture must not create an image or deduplication marker');
  releaseHistory();await h.until(()=>!studio.busy);h.w.clearTimeout(studio.pageTimer);
  assert.equal(h.requests.filter(r=>r.older).length,1);
  assert.throws(()=>studio.snapshotCanvas(),/지표 계산용 캔들을 불러오는 중/,'the interval between warmup pages must also block an incomplete capture');
  await settle(h);assert.equal(studio.chartIndicators.length,8);assertVisibleSeries(studio);
  assert(studio.snapshotCanvas().width>0,'complete studies must allow image capture');
  assert.equal(await studio.saveScreenshot(),true);assert.equal((await h.api.getShotRecords('one')).length,1);
  assert.equal(await studio.saveScreenshot(),true);assert.equal((await h.api.getShotRecords('one')).length,1,'only a successfully captured complete image may be deduplicated');
  assert.deepEqual(plain(studio.view),originalView,'history warmup must keep the visible time and price range');
  assert.equal(h.requests.filter(r=>r.older).length,2,'199 warmup candles need only two ordinary 100-candle pages');
  assert(h.requests.length<=4,'the initial view needs only bounded older/newer context');
  const complete=h.requests.length;for(let i=0;i<5;i++)studio.maybePage();
  assert.equal(h.requests.length,complete,'sufficient history must not trigger more requests');

  // Editing an existing period must load the extra history without a manual pan.
  const study=studio.chartIndicators.find(s=>s.type==='ema'&&s.period===200);
  studio.openStudySettings(study.id);h.q('[data-study=period]').value='500';
  h.q('.rv-study-settings form').requestSubmit();
  assert(h.requests.length>complete,'increasing the period should immediately request older candles');
  await settle(h);assertVisibleSeries(studio);assert.deepEqual(plain(studio.view),originalView);
  assert.equal(h.requests.filter(r=>r.older).length,5,'500 periods should reuse the prior warmup');
  h.persist();assert.equal(h.state('one').chartIndicators.find(s=>s.id===study.id).period,500);

  // Reopening saved long-period studies with an empty candle cache must warm up too.
  h.click('[data-act=close-only]');await h.api.idbSet('review-bars:okx:BTC:15m',null);
  const beforeReopen=h.requests.length;await h.open('one');studio=h.w.testStudio();
  await settle(h);assertVisibleSeries(studio);assert.deepEqual(plain(studio.view),originalView);
  assert(h.requests.length-beforeReopen<=7,'saved 500-period studies must finish in bounded pages');
  assert.equal(studio.chartIndicators.find(s=>s.id===study.id).period,500);
  const enough=h.requests.length;studio.syncStudyState();await settle(h);assert.equal(h.requests.length,enough);
  assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close()}

 for(const mode of ['empty','error']){
  const h=await fixture(mode);
  try{
   const studio=h.studio,view=plain(studio.view);studio.addStudy('ma-bundle');
   await settle(h);assert.equal(studio.pageEnds.older,true,`${mode} history must stop automatic retries`);
   assert.equal(h.requests.filter(r=>r.older).length,1,'an exhausted/failing older direction must not loop');
   assert.deepEqual(plain(studio.view),view);assert(studio.bars.length>=100,'already loaded candles must remain');
   const stopped=h.requests.length;for(let i=0;i<5;i++)studio.maybePage();assert.equal(h.requests.length,stopped);
   assert(studio.snapshotCanvas().width>0,'unavailable history must not permanently prevent capturing the available chart');
   assert.deepEqual(h.errors,[]);
  }finally{h.dom.window.close()}
 }

 // A server returning tiny advancing pages must still obey the automatic budget.
 const bounded=await fixture('small-page');
 try{
  const studio=bounded.studio,view=plain(studio.view);studio.addStudy('ma-bundle');
  await settle(bounded);assert.equal(studio.autoPages,32);assert.equal(bounded.requests.length,33);
  assert.match(bounded.q('[data-status]').textContent,/잠시 멈췄어요/);
  assert.deepEqual(plain(studio.view),view);const stopped=bounded.requests.length;
  studio.maybePage();assert.equal(bounded.requests.length,stopped,'budget exhaustion must stop further fetching');
  assert(studio.snapshotCanvas().width>0,'the finite history budget must not permanently disable image export');
  assert.deepEqual(bounded.errors,[]);
 }finally{bounded.dom.window.close()}
 console.log('PASS indicator history: uncached 100-candle startup, immediate MA/EMA warmup, all visible long-period values, stable viewport, period edits and saved reopen, no redundant fetches, empty/error stop, finite automatic request budget, incomplete capture blocked during/between pages and complete capture saved/deduplicated');
})().catch(error=>{console.error(error);process.exitCode=1});
