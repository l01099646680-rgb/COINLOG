'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));

(async()=>{
 const h=await createHarness(),{w,q,click,open,pointer,persist,state,flush}=h;
 let nativeTimeout,nativeClear;
 try{
  await open('one');let studio=w.testStudio();const G=w.CoinlogReviewGeometry;
  const render=()=>{studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()};
  function createText(x,y,value){
   click('.rv-annotation-tools [data-tool=text]');pointer('pointerdown',x,y);pointer('pointermove',x+240,y+90);pointer('pointerup',x+240,y+90);
   const field=q('.rv-inline-text-editor textarea');assert(field,'new text box opens its inline editor');field.value=value;field.dispatchEvent(new w.Event('input',{bubbles:true}));q('.rv-inline-text-editor').requestSubmit();persist();render();
  }
  createText(180,180,'첫 번째 메모\n원본 문장');createText(620,320,'두 번째 메모');
  const original=plain(state('one').drawings);assert.equal(original.length,2);
  const body=index=>{render();const box=G.geometry(studio.drawings[index],studio.transform('price')).textBox;return {x:box.left+box.width*.5,y:box.top+box.height*.5}};
  const tapPoint=p=>{pointer('pointerdown',p.x,p.y);pointer('pointerup',p.x,p.y)};
  const tap=index=>tapPoint(body(index));
  const clearSelection=()=>{render();tapPoint({x:studio.PW-30,y:studio.panes.price.bottom-25});assert.equal(studio.selected,-1)};
  const key=(value,extra={})=>w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true,...extra}));
  const inline=()=>q('.rv-inline-text-editor textarea');
  // Control only the interaction delay. Real app rendering/persistence timers
  // continue to run, so the test does not freeze the application wholesale.
  const edits=new Map();let timerId=-100;
  nativeTimeout=w.setTimeout.bind(w);nativeClear=w.clearTimeout.bind(w);
  w.setTimeout=(fn,ms,...args)=>{if(ms===500){const id=timerId--;edits.set(id,()=>fn(...args));return id}return nativeTimeout(fn,ms,...args)};
  w.clearTimeout=id=>{if(edits.delete(id))return;nativeClear(id)};
  const elapsed=async()=>{const pending=[...edits];for(const [id,fn] of pending)if(edits.delete(id))fn();await flush()};
  const enter=async index=>{clearSelection();tap(index);await elapsed();assert(!inline());tap(index);assert(!inline(),'selected click must leave the double-click window open');assert(edits.size,'selected text body must schedule inline editing');await elapsed();assert(inline(),'selected text must enter inline editing after the delay')};

  clearSelection();tap(0);assert.equal(studio.selected,0);assert(!q('.rv-quick').hidden,'first click must keep the existing quick toolbar');await elapsed();assert(!inline(),'first click only selects');
  tap(0);assert(!inline());await elapsed();assert(inline());assert.equal(inline().value,original[0].text);
  inline().value='바뀐 문장\n다음 줄';inline().dispatchEvent(new w.Event('input',{bubbles:true}));q('.rv-inline-text-editor').requestSubmit();persist();assert.equal(state('one').drawings[0].text,'바뀐 문장\n다음 줄');
  assert.deepEqual(state('one').drawings[0].a,original[0].a);assert.deepEqual(state('one').drawings[0].b,original[0].b);assert.equal(state('one').drawings[1].text,original[1].text);
  click('[data-act=undo]');persist();assert.equal(state('one').drawings[0].text,original[0].text);click('[data-act=redo]');persist();assert.equal(state('one').drawings[0].text,'바뀐 문장\n다음 줄');
  await enter(0);inline().value='취소할 문장';inline().dispatchEvent(new w.Event('input',{bubbles:true}));inline().dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));persist();assert(!inline());assert.equal(state('one').drawings[0].text,'바뀐 문장\n다음 줄');

  await enter(0);let field=inline();field.dispatchEvent(new w.CompositionEvent('compositionstart',{bubbles:true}));field.value='한글 조합 보존';field.dispatchEvent(new w.Event('input',{bubbles:true}));field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,isComposing:true,bubbles:true,cancelable:true}));persist();assert(inline());assert.equal(state('one').drawings[0].text,'바뀐 문장\n다음 줄','IME draft must not prematurely commit');
  click('[data-act=close-only]');assert(q('#review-studio'),'closing during composition must be refused');field.dispatchEvent(new w.CompositionEvent('compositionend',{bubbles:true}));field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));persist();assert(!inline());assert.equal(state('one').drawings[0].text,'한글 조합 보존');

  // The native second click/dblclick must cancel delayed inline activation and
  // preserve the existing staged settings flow, including Cancel and Confirm.
  clearSelection();tap(0);tap(0);const center=body(0);pointer('dblclick',center.x,center.y);assert(!q('.rv-properties').hidden);assert(studio.propertyPreview);await elapsed();assert(!inline(),'double-click must never open a competing textarea');
  const details=q('[data-prop=text]');details.value='상세 설정 취소';details.dispatchEvent(new w.Event('input',{bubbles:true}));persist();assert.equal(state('one').drawings[0].text,'한글 조합 보존');click('[data-prop-dismiss]');assert(!studio.propertyPreview);assert.equal(state('one').drawings[0].text,'한글 조합 보존');
  tap(0);tap(0);pointer('dblclick',body(0).x,body(0).y);q('[data-prop=text]').value='상세 설정 확정';q('[data-prop=text]').dispatchEvent(new w.Event('input',{bubbles:true}));q('.rv-properties form').requestSubmit();persist();assert.equal(state('one').drawings[0].text,'상세 설정 확정');await elapsed();assert(!inline());

  // Real touch pointer identity is needed to exercise touch double-tap routing.
  function touch(type,p,id=41){const event=new w.MouseEvent(type,{bubbles:true,cancelable:true,clientX:64+p.x,clientY:100+p.y,button:0});Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:id},isPrimary:{value:true}});q('#review-studio canvas').dispatchEvent(event)}
  clearSelection();const p=body(0);touch('pointerdown',p);touch('pointerup',p);touch('pointerdown',p);touch('pointerup',p);assert(studio.propertyPreview,'touch double-tap still opens detailed settings');await elapsed();assert(!inline());click('[data-prop-dismiss]');

  // Move and resize are separate gestures; even selected text must stay out of
  // inline mode when a drag or a handle interaction occurs.
  clearSelection();tap(0);let a=body(0),before=plain(studio.drawings[0]);pointer('pointerdown',a.x,a.y);pointer('pointermove',a.x+25,a.y+20);pointer('pointerup',a.x+25,a.y+20);await elapsed();persist();assert(!inline());assert.notDeepEqual(state('one').drawings[0].a,before.a);assert.equal(state('one').drawings[0].text,before.text);
  render();const grip=G.geometry(studio.drawings[0],studio.transform('price')).handles.find(handle=>handle.name==='se');assert(grip);pointer('pointerdown',grip.x,grip.y);pointer('pointermove',grip.x+35,grip.y+25);pointer('pointerup',grip.x+35,grip.y+25);await elapsed();assert(!inline());persist();
  render();const newGrip=G.geometry(studio.drawings[0],studio.transform('price')).handles.find(handle=>handle.name==='se');tapPoint(newGrip);await elapsed();assert(!inline(),'a click on a resize handle is not a text-body edit');
  click('[data-act=lock]');persist();before=plain(studio.drawings[0]);tap(0);await elapsed();assert(!inline(),'locked text cannot enter inline editing');a=body(0);pointer('pointerdown',a.x,a.y);pointer('pointermove',a.x+30,a.y);pointer('pointerup',a.x+30,a.y);await elapsed();persist();assert.deepEqual(state('one').drawings[0],before);click('[data-act=lock]');

  const schedule=()=>{clearSelection();tap(0);tap(0);assert(edits.size,'test requires a pending text edit')};
  schedule();tap(1);await elapsed();assert.equal(studio.selected,1);assert(!inline(),'another drawing selection cancels the old editor');
  schedule();click('.rv-tools [data-tool=select]');await elapsed();assert(!inline(),'tool changes cancel pending activation');
  schedule();click('[data-act=notes]');await elapsed();assert(!inline(),'toolbar actions cancel pending activation');
  schedule();key('Escape');await elapsed();assert(!inline());assert.equal(studio.selected,-1);
  schedule();const point=body(0);pointer('pointercancel',point.x,point.y);await elapsed();assert(!inline(),'cancelled pointers must not start text editing');
  schedule();q('#review-studio canvas').dispatchEvent(new w.WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:64+body(0).x,clientY:100+body(0).y,deltaY:1}));await elapsed();assert(!inline(),'zoom cancels pending text activation');
  persist();const saved=plain(state('one').drawings);schedule();click('[data-act=close-only]');await elapsed();assert(!q('#review-studio'));assert(!inline(),'closed workspace cannot be resurrected by a timer');
  await open('one');studio=w.testStudio();render();assert.deepEqual(plain(studio.drawings),saved);assert.deepEqual(plain(state('one').drawings),saved);assert.equal(studio.drawings[0].text,'상세 설정 확정');assert.equal(studio.drawings[1].text,'두 번째 메모');assert.deepEqual(h.errors,[]);
  console.log('PASS selected text: first-click selection, delayed selected-body inline editing, commit/undo/redo, Escape rollback, Korean IME, staged mouse/touch double-click settings, drag/resize/locks, pending cancellation and saved/reopened annotation preservation');
 }finally{if(nativeTimeout)w.setTimeout=nativeTimeout;if(nativeClear)w.clearTimeout=nativeClear;h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
