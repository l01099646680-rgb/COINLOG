'use strict';
const assert=require('node:assert/strict'),create=require('./review-inline-harness.cjs');
(async()=>{
 const h=await create(),{w,q,click,api}=h;
 try{
  const start=Date.parse('2026-11-19T08:00:00Z'),iso=n=>new Date(start+n*60000).toISOString();
  const trade=(id,n,extra={})=>({id,symbol:'BTC',dir:'long',date:iso(n),exitDate:iso(n+10),entry:100,exit:101,realized:2,updatedAt:iso(n+10),...extra});
  api.replace([trade('one',0),trade('two',30,{dir:'short',entry:101,exit:100,realized:-1}),trade('three',60),trade('far',800),trade('eth',15,{symbol:'ETH'}),trade('hidden',40,{listVisibility:{hidden:true,updatedAt:iso(50)}})]);
  assert.equal(api.suggestTradeGroups(api.records()).length,1);
  assert.deepEqual(Array.from(api.suggestTradeGroups(api.records())[0],t=>t.id),['one','two','three']);
  assert.equal(api.suggestTradeGroups([trade('a',0),trade('b',80)],30).length,0);
  assert.equal(api.suggestTradeGroups([trade('a',0),trade('b',80)],120).length,1);
  assert.equal(api.suggestTradeGroups([trade('a',0,{instId:'BTC-USDC-SWAP'}),trade('b',1)]).length,0);
  // Open and cancel never mutate records. Confirm only the checked recommendation members.
  const before=JSON.stringify(api.records());w.openGroupDialog();assert.equal(JSON.stringify(api.records()),before);click('[data-candidate="0"]');q('[data-group-trade="three"]').checked=false;q('[data-group-name]').value='지지 구간 재진입';click('[data-group-confirm]');
  const id=api.records().find(t=>t.id==='one').reviewGroup.id;
  assert.equal(api.records().find(t=>t.id==='two').reviewGroup.id,id);assert.equal(api.records().find(t=>t.id==='three').reviewGroup,null);
  assert.equal(api.groupMembers(id).length,2);assert.ok(q('[data-trade-group]'));assert.equal(api.suggestTradeGroups(api.records()).length,0);
  const originalDrawings={drawings:[{id:'draw1',type:'line',a:{t:start,p:100},b:{t:start+900000,p:102}}],note:'개별 복기 보존',updatedAt:iso(100)};
  const one=api.records().find(t=>t.id==='one');one.reviewStudio=originalDrawings;api.save();
  // Hidden trades leave list/recommendations only; source records and statistics are unchanged.
  const statsBefore=api.periodTrades().map(t=>[t.id,t.realized,t.entry,t.exit]);assert.equal(w.setTradeHidden('three',true),true);
  assert.ok(!api.filteredTradeRows().some(t=>t.id==='three'));assert.deepEqual(api.periodTrades().map(t=>[t.id,t.realized,t.entry,t.exit]),statsBefore);
  q('#flt-visibility').value='hidden';api.renderList();assert.equal(api.filteredTradeRows().length,2);w.setTradeHidden('three',false);assert.equal(api.filteredTradeRows().length,1);
  q('#flt-visibility').value='visible';api.renderList();
  // A legacy peer's newer trade body cannot erase organization metadata. Opposite merge order converges.
  const local=JSON.parse(JSON.stringify(api.records())),legacy=local.map(({reviewGroup,listVisibility,...t})=>({...t,updatedAt:iso(3000)}));
  const merged=api.mergeStates({trades:local},{trades:legacy});assert.equal(merged.trades.find(t=>t.id==='one').reviewGroup.id,id);assert.equal(merged.trades.find(t=>t.id==='hidden').listVisibility.hidden,true);
  assert.deepEqual(JSON.parse(JSON.stringify(api.mergeStates({trades:legacy},{trades:local}).trades.map(t=>[t.id,t.reviewGroup,t.listVisibility]))),JSON.parse(JSON.stringify(merged.trades.map(t=>[t.id,t.reviewGroup,t.listVisibility]))));
  assert.equal(api.normalizeState({trades:local}).trades.find(t=>t.id==='one').reviewGroup.id,id);
  // Quota failure must be atomic.
  const storageSet=w.Storage.prototype.setItem,atomic=JSON.stringify(api.records());w.Storage.prototype.setItem=function(key,value){if(key==='coinReviewLog_v1')throw Error('quota');return storageSet.call(this,key,value)};
  assert.equal(w.setTradeHidden('one',true),false);assert.equal(JSON.stringify(api.records()),atomic);w.Storage.prototype.setItem=storageSet;
  // Detect a sync change while the selection dialog is open.
  w.openGroupDialog(id);api.records().find(t=>t.id==='two').entry=102;click('[data-group-confirm]');assert.match(q('[data-group-error]').textContent,/변경/);click('[data-group-close]');
  // One chart, original trade identities, correct long/short executions and isolated notes.
  w.openGroupReview(id);await h.until(()=>q('[data-status]')?.textContent.includes('개 캔들'));const studio=w.testStudio();
  assert.equal(studio.groupTrades.length,2);assert.equal(studio.groupTradeMarkers().map(m=>m.buy?'B':'S').join(''),'BSSB');assert.ok(studio.view.start<start&&studio.view.end>Date.parse(iso(40)));assert.equal(q('[data-review-member]').options.length,2);
  q('.rv-note textarea').value='첫 거래 메모';q('.rv-note textarea').dispatchEvent(new w.Event('input',{bubbles:true}));h.persist();
  q('[data-review-member]').value='two';q('[data-review-member]').dispatchEvent(new w.Event('change'));await h.until(()=>w.testStudio()?.id==='two'&&q('[data-status]')?.textContent.includes('개 캔들'));
  assert.equal(q('.rv-note textarea').value,'');assert.equal(api.records().find(t=>t.id==='one').reviewStudio.note,'첫 거래 메모');assert.equal(api.records().find(t=>t.id==='one').reviewStudio.drawings.length,1);
  const second=w.testStudio();second.groupTrades.push(trade('missing-exit',80,{exitDate:null}));assert.equal(second.groupTradeMarkers().filter(m=>m.id==='missing-exit').length,1);second.groupTrades.pop();
  const groupedSnapshot=second.snapshotState();second.groupTrades=[];assert.notEqual(second.snapshotState(),groupedSnapshot);second.close();
  // Disband explicitly, and ensure the tombstone survives stale group metadata.
  w.openGroupDialog(id);click('[data-group-clear]');click('[data-group-confirm]');assert.equal(api.groupMembers(id).length,0);assert.equal(api.records().find(t=>t.id==='one').reviewStudio.note,'첫 거래 메모');
  assert.equal(api.mergeStates({trades:api.records()},{trades:local}).trades.find(t=>t.id==='one').reviewGroup.id,null);
  // Input text must remain text; recommendation counts are bounded.
  assert.throws(()=>api.applyTradeGroup(['one','eth'],'bad'),/같은 종목/);
  const chained=Array.from({length:200},(_,i)=>trade('chain'+i,i*10));assert.ok(api.suggestTradeGroups(chained).every(rows=>rows.length<=80&&Date.parse(rows.at(-1).exitDate)-Date.parse(rows[0].date)<=86400000));
  assert.equal(h.errors.length,0,h.errors.join('\n'));console.log('trade groups: recommendations, user selection, hide/statistics, quota rollback, sync, workspace markers, per-trade notes and ungroup passed');
 }finally{w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
