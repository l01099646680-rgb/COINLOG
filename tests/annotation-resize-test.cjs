'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),same=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));
(async()=>{
 const h=await createHarness(),{w,q,click,pointer,open,persist,state,api,until}=h;
 try{
  await open('one');let studio;w.CoinlogFibEditor=s=>{studio=s};click('[data-menu=fib]');click('.rv-tool-menu [data-tool=fib]');
  for(const [x,y] of [[160,140],[350,250]]){pointer('pointerdown',x,y);pointer('pointerup',x,y)}click('[data-act=fib-levels]');assert(studio);
  const G=w.CoinlogReviewGeometry,reset=()=>{studio.drawings=[];studio.history=[];studio.future=[];studio.selected=-1;studio.setTool('select');studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()},render=()=>{studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()},shape=d=>G.geometry(d,studio.transform(G.pane(d))),tick=(x,y)=>{pointer('pointerdown',x,y);pointer('pointerup',x,y)},drag=(a,b)=>{pointer('pointerdown',a.x,a.y);pointer('pointermove',b.x,b.y);pointer('pointerup',b.x,b.y);render()};
  reset();assert(q('.rv-annotation-tools [data-tool=arrow]'));assert(!q('.rv-tools [data-tool=arrow]'));click('.rv-annotation-tools [data-favorite=arrow]');assert(q('.rv-favorites [data-tool=arrow]'));
  // A click creates a compact text box, centered while editing and after saving.
  studio.setTool('text');tick(200,150);let editor=q('.rv-inline-text-editor'),input=editor.querySelector('textarea');
  assert.equal(editor.querySelectorAll('[data-text-resize]').length,8);assert.equal(w.getComputedStyle(input).textAlign,'center');
  input.value='지지 확인';input.dispatchEvent(new w.Event('input',{bubbles:true}));assert(parseFloat(editor.style.height)<60);assert(parseFloat(editor.style.width)<180);editor.requestSubmit();render();
  let text=studio.drawings[0],box=shape(text).textBox;assert(box.height<60);assert(box.width<180);
  const textCalls=[],label=studio.label.bind(studio);studio.label=(s,x,y,color)=>{textCalls.push({s,x,y});label(s,x,y,color)};studio.drawObject(text,false);studio.label=label;
  const layout=studio.textLayout(text,box.width);near(textCalls[0].x,box.left+box.width/2);near(textCalls[0].y-layout.ascent+(layout.ascent+layout.descent)/2,box.top+box.height/2);
  // Every text grip has a directional cursor and leaves the opposite edge anchored.
  for(const name of ['nw','n','ne','e','se','s','sw','w']){
   text=G.make('text',[studio.point({x:220,y:150}),studio.point({x:500,y:310})],{text:'상자의 가운데\n다음 줄',fontSize:16,tf:studio.tf,src:studio.src});studio.drawings=[text];studio.history=[];studio.future=[];studio.selected=0;studio.setTool('select');render();
   const before=shape(text).textBox,grip=shape(text).handles.find(h=>h.name===name);pointer('pointermove',grip.x,grip.y);render();assert.equal(studio.canvas.style.cursor,grip.cursor);
   drag(grip,{x:grip.x+(name.includes('w')?-25:name.includes('e')?25:0),y:grip.y+(name.includes('n')?-15:name.includes('s')?15:0)});
   const after=shape(text).textBox;if(name.includes('w'))near(after.left+after.width,before.left+before.width);else near(after.left,before.left);if(name.includes('n'))near(after.top+after.height,before.top+before.height);else near(after.top,before.top);
   assert.equal(studio.history.length,1,'a resize gesture is one undo step');click('[data-act=undo]');render();same(shape(studio.drawings[0]).textBox,before);studio.history=[];studio.future=[];
  }
  // The inside moves the whole annotation; fitting removes empty space and is reversible.
  text=studio.drawings[0];box=shape(text).textBox;drag({x:box.left+80,y:box.top+60},{x:box.left+100,y:box.top+80});let moved=shape(text).textBox;near(moved.width,box.width);near(moved.height,box.height);near(moved.left,box.left+20);near(moved.top,box.top+20);
  studio.showProperties();click('[data-act=text-fit]');render();let fitted=shape(text).textBox;assert(fitted.height<moved.height&&fitted.width<moved.width);near(fitted.left+fitted.width/2,moved.left+moved.width/2);near(fitted.top+fitted.height/2,moved.top+moved.height/2);click('[data-act=undo]');render();same(shape(studio.drawings[0]).textBox,moved);
  // Inline grips resize without submitting or losing text, including before IME commits.
  text=studio.drawings[0];studio.beginInlineText(JSON.parse(JSON.stringify(text)),0);editor=q('.rv-inline-text-editor');input=editor.querySelector('textarea');input.value='입력 중인 글';input.dispatchEvent(new w.Event('input',{bubbles:true}));
  const beforeInline=G.geometry(studio.inlineText.draft,studio.transform()).textBox,grip=editor.querySelector('[data-text-resize=se]'),emit=(target,type,x,y)=>target.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true,clientX:64+x,clientY:100+y}));
  input.dispatchEvent(new w.CompositionEvent('compositionstart',{bubbles:true}));emit(grip,'pointerdown',beforeInline.left+beforeInline.width,beforeInline.top+beforeInline.height);emit(grip,'pointermove',beforeInline.left+beforeInline.width+70,beforeInline.top+beforeInline.height+30);emit(grip,'pointerup',beforeInline.left+beforeInline.width+70,beforeInline.top+beforeInline.height+30);
  assert(q('.rv-inline-text-editor'));assert.equal(input.value,'입력 중인 글');assert(G.geometry(studio.inlineText.draft,studio.transform()).textBox.width>beforeInline.width);input.dispatchEvent(new w.CompositionEvent('compositionend',{bubbles:true}));editor.requestSubmit();assert.equal(studio.drawings[0].text,'입력 중인 글');render();
  // Paint circles begin at one corner; a click alone does not create a saved object.
  reset();studio.setTool('circle');tick(300,230);assert.equal(studio.drawings.length,0);drag({x:300,y:230},{x:400,y:310});let circle=studio.drawings[0];near(circle.markerWidth,100);near(circle.markerHeight,80);studio.setTool('circle');drag({x:500,y:230},{x:600,y:330});circle=studio.drawings[1];near(circle.markerSize,100);const history=studio.history.length;
  let circleGrip=shape(circle).handles.find(h=>h.name==='se');drag(circleGrip,{x:circleGrip.x+15,y:circleGrip.y+15});near(shape(circle).circleBox.left,500);near(shape(circle).circleBox.top,230);near(circle.markerSize,115);assert.equal(studio.history.length,history+1);click('[data-act=undo]');render();near(studio.drawings[1].markerSize,100);click('[data-act=redo]');render();near(studio.drawings[1].markerSize,115);
  circle=studio.drawings[1];studio.zoom(.5);render();near(shape(circle).circleBox.width,115);studio.setTool('circle');tick(700,230);assert.equal(studio.drawings.length,2);drag({x:700,y:230},{x:780,y:270});near(studio.drawings.at(-1).markerWidth,80);near(studio.drawings.at(-1).markerHeight,40);
  // Locked objects ignore drag gestures; RSI uses its own value coordinates during resize.
  circle=studio.drawings.at(-1);circle.locked=true;studio.selected=studio.drawings.length-1;studio.setTool('select');render();circleGrip=shape(circle).handles.find(h=>h.name==='e');pointer('pointermove',circleGrip.x,circleGrip.y);render();assert.equal(studio.canvas.style.cursor,'not-allowed');const locked=JSON.parse(JSON.stringify(circle));drag(circleGrip,{x:circleGrip.x+20,y:circleGrip.y});same(circle,locked);
  studio.setTool('circle');const rsiHeight=studio.rsiY(20)-studio.rsiY(80);drag({x:350,y:studio.rsiY(80)},{x:465,y:studio.rsiY(20)});circle=studio.drawings.at(-1);assert.equal(G.pane(circle),'rsi');const rsiCenter=JSON.parse(JSON.stringify(circle.a));circleGrip=shape(circle).handles.find(h=>h.name==='e');drag(circleGrip,{x:circleGrip.x-20,y:circleGrip.y});near(circle.a.p,rsiCenter.p);near(circle.markerWidth,95);near(circle.markerHeight,rsiHeight);
  studio.setTool('text');pointer('pointerdown',200,studio.rsiY(85));pointer('pointermove',500,studio.rsiY(15));pointer('pointerup',500,studio.rsiY(15));editor=q('.rv-inline-text-editor');editor.querySelector('textarea').value='RSI 관찰';editor.requestSubmit();text=studio.drawings.at(-1);assert.equal(G.pane(text),'rsi');const rsiGrip=shape(text).handles.find(h=>h.name==='se');drag(rsiGrip,{x:rsiGrip.x+30,y:studio.H+100});assert(text.a.p<=100&&text.b.p>=0);
  // Screenshot identity includes the centered text rendering revision and normalizes/restores edits.
  assert(studio.snapshotState().includes('"textLayout":2'));persist();const expected=JSON.parse(JSON.stringify(studio.drawings)),restored=api.normalizeState({trades:api.records()}).trades[0].reviewStudio.drawings;same(restored,expected.map(d=>({...d,text:d.text||''})));click('[data-act=close-only]');await open('one');same(state('one').drawings,expected);assert.equal(q('.rv-annotation-tools [data-favorite=arrow]').getAttribute('aria-pressed'),'true');click('[data-act=close-only]');
  assert.deepEqual(h.errors,[]);console.log('PASS annotation resize: top arrow/favorites, compact centered text, all 8 resize cursors/anchors, fit/undo, inline IME retention, drag-only circles, independent dimensions/zoom, locks, RSI bounds, snapshot revision and persistence');
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
