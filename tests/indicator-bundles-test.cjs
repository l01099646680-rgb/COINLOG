'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const plain=value=>JSON.parse(JSON.stringify(value)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const periods=[20,50,100,200];

(async()=>{
 const h=await createHarness(),{w,q,click,open,pointer,persist,state,api}=h;
 try{
  await open('one');let studio=w.testStudio();
  const render=()=>{studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()};
  render();assert.equal(studio.chartIndicators.length,0);assert.equal(studio.maOn,false);
  assert(!q('[data-act=ma]'),'the separate MA toolbar entry must be removed');
  assert(q('.rv-controls [data-act=indicator-picker]'));

  // Preserve the user's drawing, notes and manually adjusted chart viewport.
  click('.rv-tools [data-tool=line]');pointer('pointerdown',230,160);pointer('pointerup',230,160);pointer('pointerdown',470,250);pointer('pointerup',470,250);
  q('.rv-note textarea').value='지표를 추가해도 유지할 복기';q('.rv-note textarea').dispatchEvent(new w.Event('input',{bubbles:true}));
  click('.rv-tools [data-tool=select]');render();pointer('pointerdown',studio.PW+25,160);pointer('pointermove',studio.PW+25,190);pointer('pointerup',studio.PW+25,190);render();assert.equal(studio.view.auto,false);
  persist();const current=()=>plain({view:studio.view,drawings:studio.drawings,note:studio.note,tf:studio.tf,src:studio.src,volume:studio.volOn,rsi:studio.rsiOn,paneOrder:studio.paneOrder,volumePane:studio.volumePane,paneSizes:studio.paneSizes});
  const before=current(),tradePrices=api.records().map(t=>({id:t.id,entry:t.entry,exit:t.exit,stop:t.stop,date:t.date}));
  const picker=()=>{click('.rv-controls [data-act=indicator-picker]');assert(q('.rv-study-picker').open)};
  const search=value=>{q('[data-study-search]').value=value;q('[data-study-search]').dispatchEvent(new w.Event('input',{bubbles:true}))};
  const validateBundle=(items,type)=>{assert.equal(items.length,4);assert.deepEqual(items.map(s=>s.period),periods);assert(items.every(s=>s.type===type&&s.source==='close'&&s.visible));assert.equal(new Set(items.map(s=>s.color)).size,4,'each period needs a distinct line color');assert.equal(new Set(items.map(s=>s.id)).size,4)};
  picker();search('200');assert(q('[data-study-add="ma-bundle"]'),'period search should find MA presets');assert(q('[data-study-add="ema-bundle"]'),'period search should find EMA presets');
  search('볼린저');assert(q('[data-study-add=bb]'),'existing single BB stays searchable');assert(!q('[data-study-add="ma-bundle"]'));search('');
  for(const type of ['ma','ema','bb'])assert(q('[data-study-add="'+type+'"]'),'single indicators remain available');
  click('[data-study-add="ma-bundle"]');assert.equal(studio.chartIndicators.length,4);validateBundle(plain(studio.chartIndicators),'ma');assert(q('.rv-study-picker').open);
  const maIds=studio.chartIndicators.map(s=>s.id);click('[data-study-add="ema-bundle"]');assert.equal(studio.chartIndicators.length,8);validateBundle(plain(studio.chartIndicators.slice(4)),'ema');assert.equal(new Set(studio.chartIndicators.map(s=>s.id)).size,8,'bundles must not reuse indicator IDs');
  const emaIds=studio.chartIndicators.slice(4).map(s=>s.id);render();assert.deepEqual(current(),before,'adding bundles must not reset the chart or existing work');

  // Check the real cached chart series against independent SMA/EMA references.
  const index=Math.min(230,studio.bars.length-1);assert(index>=200);
  for(const study of studio.chartIndicators){
   const n=study.period,closes=studio.bars.map(b=>b.c),series=studio.studySeries.get(study.id);assert(series);
   assert.equal(series.mid[n-2],null);near(series.mid[n-1],closes.slice(0,n).reduce((sum,v)=>sum+v,0)/n);
   let expected=closes.slice(index-n+1,index+1).reduce((sum,v)=>sum+v,0)/n;
   if(study.type==='ema'){expected=closes.slice(0,n).reduce((sum,v)=>sum+v,0)/n;const alpha=2/(n+1);for(let i=n;i<=index;i++)expected=closes[i]*alpha+expected*(1-alpha)}
   near(series.mid[index],expected);
  }

  // Each bundle member is an ordinary independently editable existing study.
  const otherMA=plain(studio.chartIndicators[1]),otherEMA=plain(studio.chartIndicators[5]);
  click('.rv-study-picker [data-study-edit="'+maIds[0]+'"]');assert(q('.rv-study-settings').open);
  q('[data-study=period]').value='30';q('[data-study=color]').value='#ff00aa';q('[data-study=width]').value='3';q('.rv-study-settings form').requestSubmit();
  assert.equal(studio.chartIndicators[0].period,30);assert.equal(studio.chartIndicators[0].color,'#ff00aa');assert.deepEqual(plain(studio.chartIndicators[1]),otherMA);assert.deepEqual(plain(studio.chartIndicators[5]),otherEMA);
  picker();click('.rv-study-picker [data-study-toggle="'+emaIds[0]+'"]');assert.equal(studio.chartIndicators.find(s=>s.id===emaIds[0]).visible,false);
  click('.rv-study-picker [data-study-remove="'+maIds[3]+'"]');assert.equal(studio.chartIndicators.length,7);assert(!studio.chartIndicators.some(s=>s.id===maIds[3]));
  click('[data-act=study-picker-close]');render();persist();assert.deepEqual(current(),before);
  const saved=plain(state('one').chartIndicators),normalized=api.normalizeState({trades:api.records()}).trades.find(t=>t.id==='one').reviewStudio.chartIndicators;
  assert.deepEqual(plain(normalized),saved);assert(saved.every(s=>['ma','ema'].includes(s.type)),'presets must persist the existing study schema');
  const backup=await api.buildBackupPayload();assert.deepEqual(plain(backup.trades.find(t=>t.id==='one').reviewStudio.chartIndicators),saved);
  click('[data-act=close-only]');await open('one');studio=w.testStudio();render();assert.deepEqual(plain(studio.chartIndicators),saved);assert.deepEqual(current(),before);assert(!q('[data-act=ma]'));

  picker();click('[data-study-add=bb]');assert.equal(studio.chartIndicators.length,8,'individual additions still work beside a bundle');
  assert(!q('[data-study-add="ma-bundle"]').disabled,'four free slots must accept a whole bundle');click('[data-study-add="ma-bundle"]');assert.equal(studio.chartIndicators.length,12);validateBundle(plain(studio.chartIndicators.slice(-4)),'ma');
  const full=plain(studio.chartIndicators);assert.equal(new Set(full.map(s=>s.id)).size,12);
  for(let free=0;free<4;free++){
   if(free)studio.removeStudy(studio.chartIndicators.at(-1).id);
   assert.equal(studio.chartIndicators.length,12-free);assert(q('[data-study-add="ma-bundle"]').disabled);assert(q('[data-study-add="ema-bundle"]').disabled);
   const checkpoint=plain(studio.chartIndicators),snapshot=studio.snapshotState();
   studio.addStudy('ma-bundle');studio.addStudy('ema-bundle');
   assert.deepEqual(plain(studio.chartIndicators),checkpoint,`${free} slots must reject a bundle without adding a partial set`);assert.equal(studio.snapshotState(),snapshot);
  }
  studio.removeStudy(studio.chartIndicators.at(-1).id);assert.equal(studio.chartIndicators.length,8);assert(!q('[data-study-add="ema-bundle"]').disabled);click('[data-study-add="ema-bundle"]');assert.equal(studio.chartIndicators.length,12);validateBundle(plain(studio.chartIndicators.slice(-4)),'ema');assert.equal(new Set(studio.chartIndicators.map(s=>s.id)).size,12);
  click('[data-act=study-picker-close]');render();persist();assert.deepEqual(current(),before);assert.deepEqual(api.records().map(t=>({id:t.id,entry:t.entry,exit:t.exit,stop:t.stop,date:t.date})),tradePrices);

  // Saved old MA20/60 charts must not be silently converted into new presets.
  click('[data-act=close-only]');api.replace(api.records().map(t=>t.id==='two'?{...t,reviewStudio:{maOn:true,drawings:[],note:'기존 MA 설정'}}:t));
  await open('two');studio=w.testStudio();render();assert.deepEqual(Array.from(studio.chartIndicators,s=>s.period),[20,60]);assert.equal(studio.note,'기존 MA 설정');assert(!q('[data-act=ma]'));assert.deepEqual(h.errors,[]);
  console.log('PASS indicator bundles: searchable MA/EMA20/50/100/200 presets, distinct lines and IDs, independent SMA/EMA values, preserved chart/trades, individual edits/hide/remove, backup/reopen, atomic four-slot limits, default-off and legacy MA20/60 preservation');
 }finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
