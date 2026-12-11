'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const plain=x=>JSON.parse(JSON.stringify(x)),same=(a,b,message)=>assert.deepEqual(plain(a),plain(b),message),near=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} != ${b}`);
(async()=>{
 const h=await createHarness(),{w,q,open,persist,state,api,click}=h;
 try{
  await open('one');let s=w.testStudio();const G=w.CoinlogReviewGeometry;
  const render=()=>{s.cancelRender();clearTimeout(s.pageTimer);s.render()},shape=d=>G.geometry(d,s.transform(G.pane(d))),box=d=>shape(d).rectBox||shape(d).markerBox;
  const emit=(type,x,y,extras={})=>{const e=new w.MouseEvent(type,{bubbles:true,clientX:64+x,clientY:100+y,...extras});for(const [key,value]of Object.entries(extras))if(!(key in e))Object.defineProperty(e,key,{value});s.canvas.dispatchEvent(e)};
  const tick=(x,y,extras)=>{emit('pointerdown',x,y,extras);emit('pointerup',x,y,extras);render()},drag=(a,b,extras)=>{emit('pointerdown',a.x,a.y,extras);emit('pointermove',b.x,b.y,extras);emit('pointerup',b.x,b.y,extras);render()};
  const reset=tool=>{s.drawings=[];s.selected=-1;s.history=[];s.future=[];s.setTool(tool);render()};
  s.moveIndicator('volume',-1);s.view.auto=false;s.view.lo=90;s.view.hi=110;render();assert(s.volumePane&&s.volOn);
  for(const b of s.bars){b.vBase=b.v/100;b.vQuote=b.vBase*b.c}
  assert.equal(s.paneAt({x:250,y:s.volumeY(50)}),'volume');assert.equal(s.paneAt({x:250,y:s.panes.volume.top+10}),null,'header is not the drawing surface');
  near(s.point({x:300,y:s.volumeY(63)},'volume').p,63);

  // Actual pointer creation remains free of price/RSI snapping, with both drawing styles.
  for(const magnet of ['off','weak','strong']){
   reset('rect');s.magnet=magnet;const start={x:253,y:s.volumeY(80)},end={x:517,y:s.volumeY(20)};
   tick(start.x,start.y,{ctrlKey:true});assert.equal(s.drawings.length,0);assert.equal(s.pendingPane,'volume');
   tick(end.x,end.y,{ctrlKey:true});const d=s.drawings[0];assert.equal(d.pane,'volume');assert.equal(d.volumeCoord,'relative');
   near(d.a.p,80);near(d.b.p,20);near(s.x(d.a.t),253);near(s.x(d.b.t),517);assert.equal(s.snapTarget,null);assert.equal(shape(d).handles.length,8);
   for(const reverse of [false,true]){
    reset('paintRect');s.magnet=magnet;tick(start.x,start.y);assert.equal(s.drawings.length,0,'click alone does not create a marker');
    drag(reverse?end:start,reverse?start:end,{ctrlKey:true,pointerType:'touch',pointerId:7});const paint=s.drawings[0];
    assert.equal(paint.pane,'volume');assert.equal(paint.volumeCoord,'relative');near(box(paint).left,start.x);near(box(paint).top,start.y);near(box(paint).width,end.x-start.x);near(box(paint).height,end.y-start.y);assert.equal(s.snapTarget,null);
   }
  }
  // Other tools cannot accidentally place price drawings onto the volume panel.
  for(const tool of ['line','circle','text','brush','fib']){
   reset(tool);emit('pointermove',300,s.volumeY(80));drag({x:300,y:s.volumeY(80)},{x:500,y:s.volumeY(20)});
   assert.equal(s.drawings.length,0);assert.equal(s.pending.length,0);assert.equal(s.preview(),null);assert.equal(s.snapTarget,null);
  }
  reset('rect');tick(250,s.y(104));tick(500,s.volumeY(20));assert.equal(s.pending.length,1,'unfinished price rectangles cannot cross panes');assert.equal(s.drawings.length,0);s.setTool('select');

  const names=['nw','n','ne','e','se','s','sw','w'];
  const make=(tool,reverse=false)=>{
   const a=s.point({x:260,y:s.volumeY(75)},'volume'),b=s.point({x:540,y:s.volumeY(25)},'volume');
   const d=tool==='rect'?G.make(tool,reverse?[b,a]:[a,b],{pane:'volume',volumeCoord:'relative',tf:s.tf,src:s.src,color:'#ff00ff'}):G.make(tool,[s.point({x:400,y:s.volumeY(50)},'volume')],{pane:'volume',volumeCoord:'relative',tf:s.tf,src:s.src,color:'#ff00ff',markerWidth:280,markerHeight:s.volumeY(25)-s.volumeY(75)});
   s.drawings=[d];s.selected=0;s.history=[];s.future=[];s.setTool('select');s.magnet='strong';render();return d;
  };
  for(const tool of ['rect','paintRect'])for(const reverse of tool==='rect'?[false,true]:[false])for(const name of names){
   const d=make(tool,reverse),original=plain(d),before=plain(box(d)),handle=shape(d).handles.find(h=>h.name===name);
   emit('pointermove',handle.x,handle.y);render();assert.equal(s.canvas.style.cursor,handle.cursor);
   const target={x:handle.x+(name.includes('w')?-23:29),y:handle.y+(name.includes('n')?-8:9)};
   drag(handle,target,{ctrlKey:true});const after=box(d);
   if(name.includes('w')){near(after.left,target.x);near(after.left+after.width,before.left+before.width)}
   else if(name.includes('e')){near(after.left,before.left);near(after.left+after.width,target.x)}
   else {near(after.left,before.left);near(after.width,before.width);if(tool==='rect'){assert.equal(d.a.t,original.a.t);assert.equal(d.b.t,original.b.t)}}
   if(name.includes('n')){near(after.top,target.y);near(after.top+after.height,before.top+before.height)}
   else if(name.includes('s')){near(after.top,before.top);near(after.top+after.height,target.y)}
   else {near(after.top,before.top);near(after.height,before.height);assert.equal(d.a.p,original.a.p);assert.equal(d.b.p,original.b.p)}
   assert.equal(s.snapTarget,null);assert.equal(s.history.length,1);const resized=plain(d);
   s.action('undo');render();same(s.drawings[0],original);s.action('redo');render();same(s.drawings[0],resized);
  }
  // The panel bounds constrain resizing; moving the body and locks preserve existing behavior.
  for(const tool of ['rect','paintRect']){
   let d=make(tool),handle=shape(d).handles.find(h=>h.name==='n');drag(handle,{x:handle.x+40,y:s.volumeY(100)-200});near(box(d).top,s.volumeY(100));
   d=make(tool);handle=shape(d).handles.find(h=>h.name==='s');drag(handle,{x:handle.x-40,y:s.volumeY(0)+200});near(box(d).top+box(d).height,s.volumeY(0));
   d=make(tool);const before=plain(box(d)),from={x:before.left+80,y:before.top+before.height/2};drag(from,{x:from.x+17,y:from.y+5},{ctrlKey:true});near(box(d).left,before.left+17);near(box(d).top,before.top+5);near(box(d).width,before.width);near(box(d).height,before.height);
   d.locked=true;const locked=plain(d),history=s.history.length;handle=shape(d).handles.find(h=>h.name==='e');drag(handle,{x:handle.x+45,y:handle.y+4});same(d,locked);assert.equal(s.history.length,history);
  }
  let d=make('rect');const stableView=plain(s.view);drag({x:900,y:s.volumeY(50)},{x:935,y:s.volumeY(40)});assert(s.view.start<stableView.start);assert.equal(s.view.lo,90);assert.equal(s.view.hi,110);s.view=stableView;render();
  s.setTool('eraser');const oldCount=s.drawings.length;tick(box(d).left+30,box(d).top+box(d).height/2);assert.equal(s.drawings.length,oldCount-1);s.action('undo');render();assert.equal(s.drawings.length,oldCount);

  // Coordinates stay on the volume panel through reorder, splitter drags and unit changes.
  d=make('rect',true);const rect=plain(d),paint=G.make('paintRect',[s.point({x:700,y:s.volumeY(50)},'volume')],{pane:'volume',volumeCoord:'relative',tf:s.tf,src:s.src,color:'#00ffff',markerWidth:120,markerHeight:35});s.drawings.push(paint);
  const drawings=plain(s.drawings);
  for(const step of [1,1,-1,-1]){s.moveIndicator('volume',step);render();same(s.drawings,drawings);near(s.point({x:500,y:s.volumeY(37)},'volume').p,37);assert.equal(s.hit({x:box(d).left+30,y:box(d).top+box(d).height/2}),0)}
  assert.equal(s.visiblePanes[0],'volume');const boundary=s.panes.volume.bottom,beforeHeight=box(d).height;
  drag({x:950,y:boundary},{x:950,y:boundary+25});same(s.drawings,drawings);assert(box(d).height>beforeHeight);near(box(paint).height,35);
  const afterResize=plain(box(d)),key=s.snapshotState();
  for(const unit of ['contracts','quote','base']){w.setChartVolumeUnit(unit);render();same(s.drawings,drawings);same(box(d),afterResize);assert.equal(s.visible(d),true)}
  w.setChartVolumeUnit('contracts');render();assert.notEqual(s.snapshotState(),key);w.setChartVolumeUnit('base');render();
  s.selected=0;s.showProperties();assert(q('[data-prop-title]').textContent.includes('거래량'));assert(q('[data-prop-anchors]').textContent.includes('영역 높이 (%)'));
  q('[data-anchor-price=a]').value='101';assert.equal(s.applyProperties(),false);assert(q('[data-prop-message]').textContent.includes('0~100'));s.closeProperties({focus:false});

  // An imported volume tag is never reinterpreted as price or as an unversioned height.
  for(const malformed of [{...plain(d),volumeCoord:undefined},{...plain(d),volumeCoord:'contracts'},{...plain(d),type:'line',tool:'line'}]){
   assert.equal(G.pane(malformed),'volume');assert.equal(s.visible(malformed),false);s.drawings.push(malformed);
  }
  assert.equal(JSON.parse(s.snapshotState()).drawings.length,2);s.drawings.splice(2);assert.equal(G.pane(null),'price');assert.equal(G.pane({pane:'unknown'}),'price');

  // Both kinds render into screenshot pixels and participate in the snapshot identity.
  const beforeShot=plain(s.drawings),image=s.snapshotCanvas(),pixels=image.getContext('2d'),b=box(d),scale=image.width/s.W;
  const pixel=pixels.getImageData(Math.round((b.left+b.width*.3)*scale),Math.round(b.top*scale+44),1,1).data;
  assert(pixel[0]>180&&pixel[2]>180&&pixel[1]<100,'screenshot contains the magenta volume rectangle');same(s.drawings,beforeShot);
  const screenshotKey=s.snapshotState();s.drawings[0].caption='거래량 집중 구간';assert.notEqual(s.snapshotState(),screenshotKey);delete s.drawings[0].caption;
  const hiddenCopy=plain(s.drawings);s.selected=0;s.action('vol');render();assert.equal(s.selected,-1);assert.equal(s.visible(d),false);assert.equal(JSON.parse(s.snapshotState()).drawings.length,0);same(s.drawings,hiddenCopy);
  const hiddenImage=s.snapshotCanvas(),hiddenPixels=hiddenImage.getContext('2d').getImageData(0,0,hiddenImage.width,hiddenImage.height).data;let magenta=false;
  for(let i=0;i<hiddenPixels.length;i+=4)if(hiddenPixels[i]>180&&hiddenPixels[i+2]>180&&hiddenPixels[i+1]<100){magenta=true;break}
  assert.equal(magenta,false,'hidden volume rectangles are absent from screenshot pixels');
  s.action('vol');render();assert.equal(s.visible(d),true);same(s.drawings,hiddenCopy);
  s.action('volume-overlay');render();assert.equal(s.visible(d),false);assert.equal(JSON.parse(s.snapshotState()).drawings.length,0);s.moveIndicator('volume',-1);render();assert.equal(s.visible(d),true);same(s.drawings,hiddenCopy);
  // Hiding the pane cancels unfinished volume gestures instead of creating phantom drawings.
  const saved=plain(s.drawings);s.setTool('paintRect');emit('pointerdown',800,s.volumeY(80));emit('pointermove',900,s.volumeY(20));assert(s.markerDraft);s.action('vol');emit('pointerup',900,s.volumeY(20));render();same(s.drawings,saved);assert.equal(s.markerDraft,null);assert.equal(s.drag,null);s.action('vol');s.setTool('select');render();

  persist();const expected=plain(s.drawings);same(state('one').drawings,expected);
  const normalized=api.normalizeState({trades:api.records()}).trades[0].reviewStudio.drawings;same(normalized,expected.map(d=>({...d,text:d.text||''})));
  click('[data-act=close-only]');await open('one');s=w.testStudio();render();same(s.drawings,expected);assert(s.drawings.every(d=>G.pane(d)==='volume'&&d.volumeCoord==='relative'&&s.visible(d)));assert(s.snapshotCanvas().toDataURL('image/png').length>1000);
  assert.deepEqual(h.errors,[]);click('[data-act=close-only]');
  console.log('PASS volume rectangles: actual rect/paint creation, no price magnet, restricted tools, 8 handles, move/lock/undo, bounds, pan/eraser, reorder/splitters, quantity-unit invariance, properties, screenshots, hide/overlay/cancel, backup and reopen');
 }finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
