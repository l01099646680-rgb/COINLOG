'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const copy=value=>JSON.parse(JSON.stringify(value));
(async()=>{
 const h=await createHarness(),{w,q,click,flush,api}=h;w.scrollBy=()=>{};
 const savedOpen=w.openReview,opened=[];w.openReview=id=>opened.push(id);
 const dialog=()=>q('.practice-dialog'),field=name=>dialog().querySelector('[name="'+name+'"]'),submit=()=>dialog().querySelector('form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 const dates=()=>{field('rangeStart').value='2026-11-19T15:00';field('rangeEnd').value='2026-11-19T19:00'};
 try{
  const actual=copy(api.records()),actualDisk=w.localStorage.getItem('coinReviewLog_v1');
  click('.tab[data-view=practice]');assert.match(q('#practice-list').textContent,/실제 거래 내역이 없어도/);
  q('#practice-search').value='no match';click('#practice-create');field('symbol').value='BTC-USDT-SWAP';field('title').value='<b>눌림 확인</b>';dates();submit();await flush();
  assert.equal(dialog(),null);assert.equal(api.practices().length,1);const id=api.practices()[0].id;assert.equal(opened[0],id);assert.equal(api.practices()[0].symbol,'BTC');assert.equal(q('#practice-search').value,'');assert.equal(q('.practice-card h3').textContent,'<b>눌림 확인</b>');assert.equal(q('.practice-card h3 b'),null);
  assert.equal(api.practices()[0].entry,null);assert.equal(api.practices()[0].pnl,undefined);assert.deepEqual(copy(api.records()),actual);assert.equal(w.localStorage.getItem('coinReviewLog_v1'),actualDisk);assert.equal(api.periodTrades().length,2);assert.equal(q('#foot-count').textContent,'2');
  let fileClicks=0;q('#file-'+id).onclick=()=>fileClicks++;q('#dz-'+id).click();assert.equal(fileClicks,1,'screenshot picker must have a real file input');assert(q('#c-'+id).classList.contains('show'));
  assert.equal(w.practiceParseDate('2026-02-31T12:00'),null);assert.equal(w.practiceParseDate('2026-11-19T15:00'),'2026-11-19T06:00:00.000Z');assert.equal(w.practiceBaseSymbol('ETH/USDT'),'ETH');assert.equal(w.practiceBaseSymbol('SHELLUSDT.P'),'SHELL');
  w.openPracticeDialog();dates();field('rangeEnd').value='2026-11-19T14:00';submit();assert(dialog());assert.match(q('.practice-dialog .dialog-error').textContent,/나중/);assert.equal(api.practices().length,1);click('.practice-dialog [data-cancel]');
  const record=api.practices()[0];record.rangeStart='2026-11-19T06:00:12.345Z';record.date=record.rangeStart;record.reviewStudio={tf:'5m',src:'okx',drawings:[],note:'차트에서 기다린 이유',view:{start:1,end:2,auto:true},multiChart:{layout:'grid-4',active:1,panels:[{tf:'1H',src:'okx',drawings:[],view:{start:3,end:4,auto:true}}]}};w.savePracticeReviews();
  w.openPracticeDialog(id);assert(field('tf').disabled);field('title').value='제목만 수정';submit();await flush();assert.equal(api.practices()[0].rangeStart,'2026-11-19T06:00:12.345Z','title-only editing preserves exact chart-picked timestamps');assert.equal(api.practices()[0].reviewStudio.note,'차트에서 기다린 이유');assert.equal(api.practices()[0].reviewStudio.tf,'5m');assert.match(q('.practice-market').textContent,/5분/);
  api.practices()[0].rangeEnd='2026-11-19T06:00:30.789Z';w.savePracticeReviews();w.openPracticeDialog(id);field('title').value='짧은 구간';submit();assert.equal(dialog(),null,'sub-minute ranges remain editable');assert.equal(api.practices()[0].rangeEnd,'2026-11-19T06:00:30.789Z');
  w.openPracticeDialog(id);field('rangeStart').value='2026-11-19T14:00';submit();await flush();assert.equal(api.practices()[0].reviewStudio.view,null);assert.equal(api.practices()[0].reviewStudio.multiChart.panels[0].view,null,'changed range re-centers all saved panes without removing drawings/settings');
  w.openPracticeDialog(id);field('title').value='로컬 변경';api.practices()[0].title='다른 기기 변경';submit();assert.match(q('.practice-dialog .dialog-error').textContent,/다른 기기/);assert.equal(api.practices()[0].title,'다른 기기 변경');click('.practice-dialog [data-cancel]');w.savePracticeReviews();
  const before=copy(api.practices()),disk=w.localStorage.getItem('coinReviewPractice_v1'),set=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(key==='coinReviewPractice_v1')throw Error('quota');return set.call(this,key,value)};
  w.openPracticeDialog();dates();submit();assert(dialog());assert.match(q('.practice-dialog .dialog-error').textContent,/저장하지 못/);assert.deepEqual(copy(api.practices()),before);assert.equal(w.localStorage.getItem('coinReviewPractice_v1'),disk);click('.practice-dialog [data-cancel]');w.Storage.prototype.setItem=set;
  const pending=w.deletePracticeReview(id);click('.app-input-dialog [data-action=cancel]');await pending;assert.equal(api.practices().length,1);
  const removed=w.deletePracticeReview(id);q('.app-input-dialog form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await removed;assert.equal(api.practices().length,0);assert.equal(JSON.parse(w.localStorage.getItem('coinReviewPractice_v1')).length,0);assert.equal(w.localStorage.getItem('coinReviewLog_v1'),actualDisk);
  assert.deepEqual(h.errors,[]);console.log('PASS practice UI: separate create/edit/delete, KST range validation, base-symbol normalization, exact-date preservation, screenshot picker, conflict and quota protection, actual-trade/stat isolation');
 }finally{w.openReview=savedOpen;h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
