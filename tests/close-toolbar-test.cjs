'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
(async()=>{
 const h=await createHarness(),{w,q,click,pointer,open,until,persist,state,api}=h;
 try{
  let encodes=0;const encode=w.HTMLCanvasElement.prototype.toDataURL;w.HTMLCanvasElement.prototype.toDataURL=function(...a){encodes++;return encode.apply(this,a)};
  const capture=async()=>{click('[data-act=snapshot]');await until(()=>!q('[data-act=snapshot]').disabled&&/저장했어요|이미/.test(q('[data-status]').textContent))},count=async()=>(await api.getShotRecords('one')).length;
  const draw=()=>{click('[data-menu=levels]');click('.rv-tool-menu [data-tool=horizontal]');pointer('pointerdown',260,270);pointer('pointerup',260,270)};
  await open('one');for(const tool of ['arrow','text','circle','shortLine']){assert(q('.rv-drawing-options .rv-annotation-tools [data-tool='+tool+']'));assert(!q('.rv-tools [data-tool='+tool+']'));click('.rv-annotation-tools [data-favorite='+tool+']');assert(q('.rv-favorites [data-tool='+tool+']'))}
  assert(!q('.rv-header [data-act=close-only]').hidden);assert.equal(q('[data-act=close-only]').textContent,'닫기 ✕');assert.equal(q('[data-act=close]').textContent,'스크린샷 저장 후 닫기');
  draw();await capture();assert.equal(await count(),1);let before=encodes;click('[data-act=in]');q('.rv-note textarea').value='그냥 닫아도 작도와 메모 유지';q('.rv-note textarea').dispatchEvent(new w.Event('input',{bubbles:true}));click('[data-act=close-only]');assert(!q('#review-studio'));assert.equal(encodes,before);assert.equal(await count(),1);assert.equal(state('one').note,'그냥 닫아도 작도와 메모 유지');
  await open('one');assert.equal(state('one').drawings.length,1);click('[data-act=close]');await until(()=>!q('#review-studio'));assert.equal(await count(),2,'explicit save-and-close captures changed chart work');
  await open('one');before=encodes;await capture();await capture();assert.equal(encodes,before,'both screenshot actions reuse an unchanged saved state');assert.equal(await count(),2);click('[data-act=close]');await until(()=>!q('#review-studio'));assert.equal(await count(),2);
  await open('one');draw();persist();before=encodes;click('[data-act=close-only]');assert.equal(encodes,before);assert.equal(await count(),2,'plain close never adds an image even after a new annotation');await open('one');assert.equal(state('one').drawings.length,2);for(const tool of ['arrow','text','circle','shortLine'])assert.equal(q('.rv-annotation-tools [data-favorite='+tool+']').getAttribute('aria-pressed'),'true');click('[data-act=close-only]');
  assert.deepEqual(h.errors,[]);console.log('PASS close/toolbar: distinct persistent header actions, plain close preserves edits without screenshots, save-and-close is explicit, repeated unchanged captures are reused, top-right annotation tools retain direct selection and favorites');
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
