'use strict';
const assert = require('node:assert/strict');
const createHarness = require('./review-inline-harness.cjs');

(async () => {
 const h=await createHarness(), {w,q,click,pointer,open,persist,state}=h;
 const tap=(x,y)=>{pointer('pointerdown',x,y);pointer('pointerup',x,y)};
 const drag=(x,y,toX,toY)=>{pointer('pointerdown',x,y);pointer('pointermove',toX,toY);pointer('pointerup',toX,toY)};
 const details=(x,y)=>{tap(x,y);tap(x,y);pointer('dblclick',x,y);assert(q('.rv-properties').open)};
 const change=(selector,value)=>{const input=q(selector);if(input.type==='checkbox')input.checked=value;else input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const drawings=()=>{persist();return state('one').drawings};
 try {
  await open('one');
  assert(q('.rv-annotation-tools [data-tool=paintRect]'));assert(q('[data-menu-group=shapes] [data-tool=rect]'));
  click('.rv-annotation-tools [data-tool=paintRect]');drag(420,290,220,165);
  let box=drawings()[0];assert.equal(box.tool,'paintRect');assert.deepEqual([box.markerWidth,box.markerHeight,box.fill],[200,125,0]);
  tap(310,220);assert(!q('.rv-quick').hidden);assert(!q('.rv-properties').open);
  change('[data-quick-width]','3');change('[data-quick-dash]','dashed');
  click('[data-color-open=quick]');click('[data-swatch="#ef3354"]');
  assert.deepEqual([drawings()[0].width,drawings()[0].dash,drawings()[0].color],[3,'dashed','#ef3354']);
  details(310,220);
  assert.deepEqual([...q('.rv-properties').querySelectorAll('[role=tab]')].map(el=>el.textContent),['모양','글자','좌표','보이는 주기']);
  change('[data-prop=markerWidth]',300);click('[data-prop-tab=text]');change('[data-prop=text]','취소 테스트');
  click('[data-prop-dismiss]');assert.deepEqual(drawings()[0],{...box,width:3,dash:'dashed',color:'#ef3354'});
  details(310,220);click('[data-prop-tab=text]');change('[data-prop=text]','지지 구간');change('[data-prop=labelColor]','#ffcc55');
  click('[data-prop-tab=visibility]');change('[data-prop=scope]','frames');change('[data-prop-frame="1H"]',true);
  click('[data-prop-confirm]');box=drawings()[0];assert.equal(box.caption,'지지 구간');assert.equal(box.labelColor,'#ffcc55');assert(box.timeframes.includes('15m')&&box.timeframes.includes('1H'));
  click('[data-act=undo]');assert(!drawings()[0].caption);click('[data-act=redo]');assert.equal(drawings()[0].caption,'지지 구간');
  drag(420,227.5,460,227.5);assert.equal(drawings()[0].markerWidth,240);assert.equal(drawings()[0].markerHeight,125);assert(!q('dialog[open]'));
  const resized=drawings()[0];drag(350,220,380,235);assert.notDeepEqual(drawings()[0].a,resized.a);assert.equal(drawings()[0].markerWidth,240);
  click('[data-tool=horizontalRay]');tap(130,120);tap(510,120);
  assert(!q('.rv-quick').hidden);details(510,120);assert(!q('[data-prop-price-row]').hidden);
  change('[data-prop=showPriceLabel]',false);click('[data-prop-confirm]');assert.equal(drawings()[1].showPriceLabel,false);
  tap(510,120);click('[data-quick=lock]');assert(q('[data-quick=delete]').disabled);click('[data-quick=lock]');tap(650,370);assert(q('.rv-quick').hidden);
  click('.rv-annotation-tools [data-tool=paintRect]');pointer('pointerdown',350,300);pointer('pointermove',420,370);pointer('pointercancel',420,370);assert.equal(drawings().length,2);
  const saved=drawings();click('[data-act=close-only]');await open('one');assert.deepEqual(drawings(),saved);
  const imported=h.api.normalizeState({trades:h.api.records()}).trades[0].reviewStudio.drawings;
  assert.equal(imported[0].caption,'지지 구간');assert.equal(imported[0].markerWidth,240);assert.equal(imported[1].showPriceLabel,false);
  assert.deepEqual(h.errors,[]);console.log('PASS rectangle, quick editing, detailed settings, cancel, undo/redo, scopes, horizontal ray, drag, backup and reopen.');
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
