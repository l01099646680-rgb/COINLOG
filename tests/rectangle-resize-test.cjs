'use strict';
const assert=require('node:assert/strict'),G=require('../review-geometry.js');
const bounds={left:0,right:1000,top:0,bottom:600};
// Match chart coordinates: increasing time moves right, increasing price moves up.
const T={x:t=>t*2+20,y:p=>500-p*3,bounds,interval:1,price:String};
const names=['nw','n','ne','e','se','s','sw','w'];
const expectedBox={left:100,top:140,width:240,height:180};
const point=(x,y)=>({t:(x-20)/2,p:(500-y)/3});
const copy=x=>JSON.parse(JSON.stringify(x));
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);

function checkHandles(d,key){
 const original=copy(d),shape=G.geometry(d,T),box=shape[key];
 assert.deepEqual(shape.handles.map(h=>h.name),names);
 for(const handle of shape.handles){
  assert.equal(handle.resize,true);
  assert.equal(G.handleAt(shape,handle).name,handle.name);
  assert.equal(G.hit(d,handle,T),true);
  assert.equal(handle.cursor,['n','s'].includes(handle.name)?'ns-resize':['e','w'].includes(handle.name)?'ew-resize':['nw','se'].includes(handle.name)?'nwse-resize':'nesw-resize');
 }
 assert.equal(G.hit(d,{x:box.left+box.width/2,y:box.top+box.height/2},T),true,'inside remains draggable');
 assert.equal(G.hit(d,{x:box.left+box.width+40,y:box.top+box.height/2},T),false);
 assert.deepEqual(d,original,'geometry must not rewrite stored anchors');
 return shape;
}

function checkResize(shape,key){
 const before=shape[key],original=copy(before),right=before.left+before.width,bottom=before.top+before.height;
 for(const handle of shape.handles){
  const name=handle.name;
  // Deliberately move both pointer axes: a side handle must ignore the other axis.
  const mouse={x:handle.x+(name.includes('w')?-33:47),y:handle.y+(name.includes('n')?-21:29)};
  const after=G.resizeBox(before,name,mouse,bounds,6,6);
  if(name.includes('w')){near(after.left,mouse.x);near(after.left+after.width,right)}
  else if(name.includes('e')){near(after.left,before.left);near(after.left+after.width,mouse.x)}
  else {near(after.left,before.left);near(after.width,before.width)}
  if(name.includes('n')){near(after.top,mouse.y);near(after.top+after.height,bottom)}
  else if(name.includes('s')){near(after.top,before.top);near(after.top+after.height,mouse.y)}
  else {near(after.top,before.top);near(after.height,before.height)}
 }
 // Crossing is limited to six pixels while the opposite edge remains fixed.
 const west=G.resizeBox(before,'w',{x:right+100,y:0},bounds,6,6);
 near(west.width,6);near(west.left+west.width,right);near(west.top,before.top);near(west.height,before.height);
 const north=G.resizeBox(before,'n',{x:0,y:bottom+100},bounds,6,6);
 near(north.height,6);near(north.top+north.height,bottom);near(north.left,before.left);near(north.width,before.width);
 const east=G.resizeBox(before,'e',{x:before.left-100,y:0},bounds,6,6);
 near(east.width,6);near(east.left,before.left);
 const south=G.resizeBox(before,'s',{x:0,y:before.top-100},bounds,6,6);
 near(south.height,6);near(south.top,before.top);
 assert.deepEqual(before,original,'resizeBox does not mutate its input');
}

// All four drawing directions produce the same handles without changing a/b order.
for(const [a,b] of [
 [[100,140],[340,320]],[[340,320],[100,140]],
 [[100,320],[340,140]],[[340,140],[100,320]]
]){
 const rect=G.make('rect',[point(...a),point(...b)]),shape=checkHandles(rect,'rectBox');
 assert.deepEqual(shape.rectBox,expectedBox);
 assert.equal(shape.segments.length,4);
 checkResize(shape,'rectBox');
 const zoomed=G.geometry(rect,{...T,x:t=>T.x(t)*2,y:p=>T.y(p)*2});
 near(zoomed.rectBox.width,expectedBox.width*2);near(zoomed.rectBox.height,expectedBox.height*2);
}

// Paint rectangles retain pixel dimensions and use the same independent side grips.
const paint=G.make('paintRect',[point(220,230)],{markerWidth:240,markerHeight:180});
const painted=checkHandles(paint,'markerBox');
assert.deepEqual(painted.markerBox,expectedBox);checkResize(painted,'markerBox');
const zoomedPaint=G.geometry(paint,{...T,x:t=>T.x(t)*2,y:p=>T.y(p)*2});
near(zoomedPaint.markerBox.width,240);near(zoomedPaint.markerBox.height,180);

// Measurement and ellipse anchor editing remain unchanged.
for(const kind of ['measure','ellipse']){
 const shape=G.geometry(G.make(kind,[point(100,140),point(340,320)]),T);
 assert.deepEqual(shape.handles.map(h=>h.name),['a','b']);
 assert.equal(shape.rectBox,undefined);
}
console.log('PASS rectangle geometry: 8 directional handles, all anchor orders, independent side axes, opposite-edge/min-size constraints, paint pixel sizing and unchanged other tools');

// Exercise the pointer path, including undo and serialization, rather than only geometry.
(async()=>{
 const h=await require('./review-inline-harness.cjs')(),{w,open,pointer,click,persist,state,api}=h;
 try{
  await open('one');let studio=w.testStudio();assert(studio);
  const SG=w.CoinlogReviewGeometry,render=()=>{studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()},same=(a,b,message)=>assert.deepEqual(copy(a),copy(b),message),close=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} != ${b}`);
  studio.view.auto=false;studio.view.lo=90;studio.view.hi=110;render();
  const shape=d=>SG.geometry(d,studio.transform(SG.pane(d))),box=d=>shape(d).rectBox;
  const drag=(from,to)=>{pointer('pointerdown',from.x,from.y);pointer('pointermove',to.x,to.y);pointer('pointerup',to.x,to.y);render()};
  const set=d=>{studio.drawings=[d];studio.selected=0;studio.history=[];studio.future=[];studio.magnet='off';studio.setTool('select');render();return d};
  const rect=(a,b,pane='price')=>SG.make('rect',[studio.point(a,pane),studio.point(b,pane)],{tf:studio.tf,src:studio.src,pane,color:'#f5c76b'});
  const left=240,right=540,top=studio.priceTop+55,bottom=Math.min(studio.priceBottom-40,top+160);
  assert(bottom-top>80);
  const orders=[[[left,top],[right,bottom]],[[right,bottom],[left,top]],[[left,bottom],[right,top]],[[right,top],[left,bottom]]];
  for(const order of orders)for(const name of names){
   const d=set(rect(...order.map(([x,y])=>({x,y})))),original=copy(d),before=copy(box(d)),handle=shape(d).handles.find(h=>h.name===name);
   pointer('pointermove',handle.x,handle.y);render();assert.equal(studio.canvas.style.cursor,handle.cursor);
   // Cardinal drags move diagonally so accidental edits to the other axis are caught.
   const target={x:handle.x+(name.includes('w')?-25:31),y:handle.y+(name.includes('n')?-17:23)};
   drag(handle,target);const after=box(d);
   if(name.includes('w')){close(after.left,target.x);close(after.left+after.width,before.left+before.width)}
   else if(name.includes('e')){close(after.left,before.left);close(after.left+after.width,target.x)}
   else {assert.equal(d.a.t,original.a.t);assert.equal(d.b.t,original.b.t)}
   if(name.includes('n')){close(after.top,target.y);close(after.top+after.height,before.top+before.height)}
   else if(name.includes('s')){close(after.top,before.top);close(after.top+after.height,target.y)}
   else {assert.equal(d.a.p,original.a.p);assert.equal(d.b.p,original.b.p)}
   assert.equal(Math.sign(d.a.t-d.b.t),Math.sign(original.a.t-original.b.t),'a/b time order survives resize');
   assert.equal(Math.sign(d.a.p-d.b.p),Math.sign(original.a.p-original.b.p),'a/b price order survives resize');
   assert(!names.some(n=>Object.hasOwn(d,n)),'handle names must never become persisted anchors');
   assert.equal(studio.history.length,1,'one gesture creates one undo entry');const resized=copy(d);
   studio.action('undo');render();same(studio.drawings[0],original);
   studio.action('redo');render();same(studio.drawings[0],resized);
  }
  // Body movement preserves shape and pointer offset; locked rectangles cannot resize.
  let d=set(rect({x:left,y:top},{x:right,y:bottom})),before=copy(box(d));
  drag({x:left+60,y:top+45},{x:left+79,y:top+58});let after=box(d);
  close(after.left,before.left+19);close(after.top,before.top+13);close(after.width,before.width);close(after.height,before.height);
  d.locked=true;const locked=copy(d),history=studio.history.length,grip=shape(d).handles.find(h=>h.name==='e');
  pointer('pointermove',grip.x,grip.y);render();assert.equal(studio.canvas.style.cursor,'not-allowed');
  drag(grip,{x:grip.x+40,y:grip.y+15});same(d,locked);assert.equal(studio.history.length,history);
  // A side grip may snap its active axis to OHLC, but never alters the opposite axis.
  for(const reversed of [false,true])for(const name of ['n','s','e','w']){
   const points=[{x:240,y:studio.y(104)},{x:540,y:studio.y(96)}];if(reversed)points.reverse();
   d=set(rect(...points));studio.magnet='strong';const original=copy(d),handle=shape(d).handles.find(h=>h.name===name),sampleX=name==='w'?180:650;
   const sample=studio.bars.reduce((best,b)=>Math.abs(studio.x(b.t)-sampleX)<Math.abs(studio.x(best.t)-sampleX)?b:best);
   const target={x:studio.x(sample.t)+.8,y:studio.y(sample.h)+.8};
   const expected=SG.snap(studio.point(target),studio.bars,studio.transform(),'strong').point;
   drag(handle,target);
   if(name==='e'||name==='w'){
    assert.equal(d.a.p,original.a.p);assert.equal(d.b.p,original.b.p);
    const active=name==='w'?(original.a.t<original.b.t?'a':'b'):(original.a.t>original.b.t?'a':'b');
    assert.equal(d[active].t,expected.t);assert.equal(d[active==='a'?'b':'a'].t,original[active==='a'?'b':'a'].t);
   }else{
    assert.equal(d.a.t,original.a.t);assert.equal(d.b.t,original.b.t);
    const active=name==='n'?(original.a.p>original.b.p?'a':'b'):(original.a.p<original.b.p?'a':'b');
    close(d[active].p,expected.p);assert.equal(d[active==='a'?'b':'a'].p,original[active==='a'?'b':'a'].p);
   }
  }
  // Crossing a side cannot flip anchor identity; the opposite edge stays in place.
  for(const name of ['n','s','e','w']){
   d=set(rect({x:right,y:bottom},{x:left,y:top}));before=copy(box(d));const handle=shape(d).handles.find(h=>h.name===name);
   const target={x:name==='w'?right+80:name==='e'?left-80:handle.x+30,y:name==='n'?bottom+80:name==='s'?top-80:handle.y+30};
   drag(handle,target);after=box(d);
   if(name==='e'||name==='w'){close(after.width,6);close(after.height,before.height);close(name==='w'?after.left+after.width:after.left,name==='w'?right:left)}
   else {close(after.height,6);close(after.width,before.width);close(name==='n'?after.top+after.height:after.top,name==='n'?bottom:top)}
  }
  // RSI bounds clamp price only, even when the pointer moves outside its panel.
  for(const name of ['n','s']){
   d=set(rect({x:right,y:studio.rsiY(20)},{x:left,y:studio.rsiY(80)},'rsi'));const original=copy(d),handle=shape(d).handles.find(h=>h.name===name);
   drag(handle,{x:handle.x+75,y:name==='n'?studio.rsiY(100)-150:studio.rsiY(0)+150});
   assert.equal(d.a.t,original.a.t);assert.equal(d.b.t,original.b.t);
   assert(d.a.p>=0&&d.a.p<=100&&d.b.p>=0&&d.b.p<=100);
   close(name==='n'?Math.max(d.a.p,d.b.p):Math.min(d.a.p,d.b.p),name==='n'?100:0);
  }
  // Legacy rectangles keep their original a/b orientation through save/import/reopen.
  d=set(rect({x:right,y:bottom},{x:left,y:top}));delete d.tool;const original=copy(d),handle=shape(d).handles.find(h=>h.name==='e');
  drag(handle,{x:handle.x+37,y:handle.y+22});assert.equal(d.type,'rect');assert.equal(d.tool,undefined);
  assert.equal(d.a.p,original.a.p);assert.equal(d.b.p,original.b.p);assert.equal(d.b.t,original.b.t);assert(d.a.t>original.a.t);
  const expected=copy(studio.drawings);persist();same(state('one').drawings,expected);
  const normalized=api.normalizeState({trades:api.records()}).trades[0].reviewStudio.drawings;
  same(normalized,expected.map(d=>({...d,text:d.text||''})));
  click('[data-act=close-only]');await open('one');studio=w.testStudio();
  const reopened=studio.drawings[0];same(reopened.a,expected[0].a);same(reopened.b,expected[0].b);assert.equal(SG.kind(reopened),'rect');
  assert.equal(shape(reopened).handles.length,8);assert.deepEqual(h.errors,[]);click('[data-act=close-only]');
  console.log('PASS rectangle Studio: all 8 grips × 4 anchor orders, diagonal cardinal movement, move/lock, one-step undo/redo, active-axis OHLC snapping, 6px crossing bounds, RSI clamp and legacy save/import/reopen identity');
 }finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
