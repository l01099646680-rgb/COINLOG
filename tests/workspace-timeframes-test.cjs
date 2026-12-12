'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
(async()=>{
 const h=await createHarness(),{w,open,until,state}=h;
 try{
  await open('one');let primary=w.testStudio(),workspace=primary.workspace;
  const bar=()=>workspace.el.querySelector('.rv-workspace-timeframes');
  const active=()=>bar().querySelector('[aria-pressed=true]')?.dataset.workspaceFrame;
  const click=tf=>bar().querySelector('[data-workspace-frame="'+tf+'"]').click();
  const settled=async()=>{await until(()=>workspace.visiblePanes().every(p=>!p.busy&&p.bars.length));for(const p of workspace.panes){p.cancelRender();clearTimeout(p.pageTimer)}};
  assert.equal(bar().querySelectorAll('button').length,9);assert.equal(active(),'15m');
  workspace.applyLayout('grid-4');await settled();assert.equal(active(),'15m');
  const second=workspace.panes[1];second.canvas.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:300,clientY:200}));second.drag=null;
  assert.equal(workspace.selectedPane,second);assert.equal(active(),'1H');assert.match(bar().getAttribute('aria-label'),/차트 2/);
  const before=workspace.panes.map(p=>p.tf);click('5m');await settled();assert.equal(second.tf,'5m');assert.equal(active(),'5m');assert.equal(second.q('[data-pane-tf]').value,'5m');
  for(const i of [0,2,3])assert.equal(workspace.panes[i].tf,before[i],'top row must change only the selected pane');
  second.q('[data-pane-tf]').value='30m';second.q('[data-pane-tf]').dispatchEvent(new w.Event('change',{bubbles:true}));await settled();assert.equal(active(),'30m','pane dropdown must update shared button highlight');
  workspace.maximize(3);assert.equal(active(),'1D');click('4H');await settled();assert.equal(workspace.panes[3].tf,'4H');assert.equal(workspace.visiblePanes().length,1);
  workspace.maximize(null);assert.equal(active(),'4H');assert.equal(workspace.visiblePanes().length,4);
  workspace.select(0);assert.equal(active(),'15m');primary.q('[data-frame="1H"]').click();await settled();assert.equal(active(),'1H','legacy timeframe buttons must update the common top row');
  const held=primary.tf;primary.inlineText={composing:true};click('1D');assert.equal(primary.tf,held,'IME text must not be discarded');primary.inlineText=null;
  primary.savingShot=true;click('1D');assert.equal(primary.tf,held,'capture must not change timeframe');primary.savingShot=false;
  primary.q('.rv-indicator-dialog').showModal();click('1D');assert.equal(primary.tf,held,'pending indicator settings must be preserved');primary.q('.rv-indicator-dialog').close();
  assert.equal(workspace.changeTimeframe('bad-frame'),false);assert.equal(workspace.changeTimeframe(primary.tf),false,'active interval does not reset chart viewport');
  workspace.select(1);assert.equal(workspace.persist(),true);assert.equal(state('one').multiChart.panels[0].tf,'30m');assert.equal(workspace.close(),true);
  await open('one');primary=w.testStudio();workspace=primary.workspace;await settled();assert.equal(workspace.selectedPane.paneIndex,1);assert.equal(active(),'30m','saved active pane and timeframe are reflected after reopening');
  assert.deepEqual(h.errors,[]);assert.equal(workspace.close(),true);
  console.log('PASS workspace timeframes: visible nine-button row, selected-pane routing, pane/legacy selector sync, maximize/restore, IME/modal/screenshot guards, persisted selection');
 }finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
