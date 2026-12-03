'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} != ${b}`),plain=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 const h=await createHarness(),{w,q,click,pointer,open,persist,state,api}=h;
 try{
  await open('one');let studio;w.CoinlogFibEditor=s=>{studio=s};
  click('[data-menu=fib]');click('.rv-tool-menu [data-tool=fib]');
  for(const [x,y] of [[180,140],[400,260]]){pointer('pointerdown',x,y);pointer('pointerup',x,y)}click('[data-act=fib-levels]');assert(studio);
  const G=w.CoinlogReviewGeometry,render=()=>{studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()},last=()=>studio.drawings.at(-1);
  const box=d=>{const g=G.geometry(d,studio.transform(G.pane(d)));return g.circleBox||g.markerBox};
  const emit=(type,x,y,extras={})=>{const e=new w.MouseEvent(type,{bubbles:true,clientX:64+x,clientY:100+y,...extras});for(const [k,v]of Object.entries(extras))if(!(k in e))Object.defineProperty(e,k,{value:v});studio.canvas.dispatchEvent(e)};
  const reset=tool=>{studio.drawings=[];studio.history=[];studio.future=[];studio.selected=-1;studio.setTool(tool);render()};
  const drag=(a,b,extras={})=>{emit('pointerdown',...a,extras);emit('pointermove',...b,extras);emit('pointerup',...b,extras);render()};
  for(const tool of ['circle','paintRect'])for(const magnet of ['off','weak','strong']){
   reset(tool);studio.magnet=magnet;
   emit('pointermove',303,211,{ctrlKey:true});assert.equal(studio.preview(),null);assert.equal(studio.snapTarget,null);
   emit('pointerdown',303,211);assert.equal(studio.markerDraft,null);assert.equal(studio.preview(),null);emit('pointerup',303,211);
   for(const delta of [[0,0],[3,3],[120,0],[0,100]])drag([303,211],[303+delta[0],211+delta[1]]);
   assert.equal(studio.drawings.length,0);assert.equal(studio.history.length,0);
   for(const delta of [[217,105],[-217,105],[217,-105],[-217,-105]]){
    studio.setTool(tool);drag([403,231],[403+delta[0],231+delta[1]],{ctrlKey:true});
    const b=box(last());near(b.left,Math.min(403,403+delta[0]));near(b.top,Math.min(231,231+delta[1]));near(b.width,217);near(b.height,105);
    assert.equal(studio.snapTarget,null);assert.equal(studio.magnet,magnet);
   }
   // The release position is authoritative even if the browser coalesces all move events.
   studio.setTool(tool);emit('pointerdown',290,180);emit('pointerup',510,270);near(last().markerWidth,220);near(last().markerHeight,90);
   const count=studio.drawings.length;studio.setTool(tool);emit('pointerdown',300,200);emit('pointermove',450,300);assert(studio.preview());emit('pointermove',300,200);assert.equal(studio.preview(),null);emit('pointerup',300,200);assert.equal(studio.drawings.length,count);
   for(const cancel of ['pointercancel','escape','tool']){
    studio.setTool(tool);emit('pointerdown',200,180);emit('pointermove',400,300);assert(studio.markerDraft);
    if(cancel==='pointercancel')emit(cancel,400,300);
    else if(cancel==='escape')studio.canvas.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    else studio.setTool('select');
    emit('pointerup',400,300);assert.equal(studio.markerDraft,null);assert.equal(studio.drawings.length,count);
   }
  }
  for(const tool of ['circle','paintRect']){
   reset(tool);studio.magnet='strong';drag([250,170],[650,370]);const d=last(),before=box(d);
   assert(G.hit(d,{x:before.left+before.width*.75,y:before.top+before.height/2},studio.transform()),'large annotation body is selectable');
   // Moving the body keeps the pointer offset, even when Ctrl would normally enable snapping.
   drag([350,270],[367,281],{ctrlKey:true});let moved=box(d);near(moved.left,before.left+17);near(moved.top,before.top+11);near(moved.width,400);near(moved.height,200);
   if(tool==='circle'){
    const g=G.geometry(d,studio.transform()),a=g.handles.find(h=>h.name==='a');drag([a.x,a.y],[a.x+13,a.y+7]);moved=box(d);near(moved.left,before.left+30);near(moved.top,before.top+18);
   }
   const shape=G.geometry(d,studio.transform()),e=shape.handles.find(h=>h.name==='e'),old=box(d);
   drag([e.x,e.y],[e.x+33,e.y+19]);near(box(d).width,433);near(box(d).height,old.height);near(box(d).top,old.top);
   studio.action('undo');near(box(last()).width,400);studio.action('redo');near(box(last()).width,433);
   studio.zoom(.65);render();near(box(last()).width,433);near(box(last()).height,200);
   // Touch uses the same corner-to-corner gesture in the RSI pane.
   studio.setTool(tool);const y1=studio.rsiY(85),y2=studio.rsiY(15);drag([250,y1],[460,y2],{pointerType:'touch',pointerId:7});assert.equal(G.pane(last()),'rsi');near(last().markerWidth,210);near(last().markerHeight,y2-y1);assert(last().a.p>=0&&last().a.p<=100);
  }
  // Original candle-anchored rectangle still takes two points and follows the magnet.
  reset('rect');studio.magnet='strong';const sample=studio.bars.find(b=>b.t>studio.view.start&&b.t<studio.view.end),x=studio.x(sample.t),y=studio.y(sample.c);
  emit('pointerdown',x+1,y+2);emit('pointerup',x+1,y+2);assert.equal(studio.drawings.length,0);assert.equal(studio.pending.length,1);near(studio.pending[0].t,sample.t);
  emit('pointerdown',x+90,y+40);emit('pointerup',x+90,y+40);assert.equal(last().tool,'rect');
  studio.setTool('circle');drag([300,170],[600,320]);studio.setTool('paintRect');drag([700,180],[850,260]);
  const expected=plain(studio.drawings);persist();const imported=api.normalizeState({trades:api.records()}).trades[0].reviewStudio.drawings;assert.deepEqual(plain(imported),expected.map(d=>({...d,text:d.text||''})));
  click('[data-act=close-only]');await open('one');assert.deepEqual(state('one').drawings,expected);assert.deepEqual(h.errors,[]);
  console.log('PASS paint markers: drag-only/no phantom, four directions, all magnet modes/Ctrl, release coordinates, cancellations, free move/center, independent resize, large hit area, undo/zoom, touch/RSI, candle rectangle compatibility, backup/reopen.');
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
