'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} != ${b}`),plain=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 const h=await createHarness(),{w,q,click,pointer,open,persist,state,api}=h;
 try{
  let studio;const edit=w.CoinlogFibEditor;w.CoinlogFibEditor=s=>{studio=s;edit(s)};
  await open('one');click('[data-menu=fib]');click('.rv-tool-menu [data-tool=fib]');
  for(const [x,y] of [[160,140],[350,250]]){pointer('pointerdown',x,y);pointer('pointerup',x,y)}click('[data-act=fib-levels]');click('[data-fib-cancel]');
  const G=w.CoinlogReviewGeometry,render=()=>{studio.cancelRender();clearTimeout(studio.pageTimer);studio.render()},shape=d=>G.geometry(d,studio.transform(G.pane(d))),tap=p=>{pointer('pointerdown',p.x,p.y);assert(!q('dialog[open]'),'pointerdown must not interrupt a drag');pointer('pointerup',p.x,p.y)},drag=(a,b)=>{pointer('pointerdown',a.x,a.y);pointer('pointermove',b.x,b.y);pointer('pointerup',b.x,b.y);render();assert(!q('dialog[open]'),'drag must not open settings')};
  const set=d=>{studio.closeProperties({focus:false});studio.cancelFibEditor?.();studio.drawings=[d];studio.selected=0;studio.history=[];studio.future=[];studio.setTool('select');render();return d};
  const circle=(pane='price')=>G.make('circle',[studio.point({x:450,y:pane==='rsi'?studio.rsiY(50):250},pane)],{markerSize:100,color:'#ffffff',pane,tf:studio.tf,src:studio.src});
  for(const name of ['n','s','e','w','nw','ne','se','sw']){
   const d=set(circle()),before=shape(d).circleBox,grip=shape(d).handles.find(h=>h.name===name),x=grip.x+(name.includes('e')?-20:name.includes('w')?20:0),y=grip.y+(name.includes('s')?-15:name.includes('n')?15:0);
   drag(grip,{x,y});const after=shape(d).circleBox;
   near(after.width,name.includes('e')||name.includes('w')?80:100);near(after.height,name.includes('n')||name.includes('s')?85:100);
   near(name.includes('w')?after.left+after.width:after.left,name.includes('w')?before.left+before.width:before.left);
   near(name.includes('n')?after.top+after.height:after.top,name.includes('n')?before.top+before.height:before.top);
   assert.equal(studio.history.length,1);const saved=plain(d);click('[data-act=undo]');render();near(shape(studio.drawings[0]).circleBox.width,100);near(shape(studio.drawings[0]).circleBox.height,100);click('[data-act=redo]');render();assert.deepEqual(plain(studio.drawings[0]),saved);
  }
  let d=set(circle()),grip=shape(d).handles.find(h=>h.name==='e');drag(grip,{x:grip.x-200,y:grip.y});near(d.markerWidth,6);near(d.markerHeight,100);grip=shape(d).handles.find(h=>h.name==='w');drag(grip,{x:grip.x-500,y:grip.y});near(d.markerWidth,506);near(d.markerHeight,100);
  d=set(circle('rsi'));grip=shape(d).handles.find(h=>h.name==='n');drag(grip,{x:grip.x,y:grip.y+20});near(d.markerWidth,100);near(d.markerHeight,80);assert.equal(G.pane(d),'rsi');
  // Ellipse hit testing follows its actual outline rather than its old circular radius.
  d=set(circle());d.markerWidth=120;d.markerHeight=40;render();const t=studio.transform(),center={x:t.x(d.a.t),y:t.y(d.a.p)};assert(G.hit(d,{x:center.x+50,y:center.y},t));assert(!G.hit(d,{x:center.x,y:center.y+45},t));
  tap(center);assert(!q('.rv-quick').hidden);assert(!q('.rv-properties').open);click('[data-act=properties]');assert(q('.rv-properties').open);assert.equal(q('.rv-properties').getAttribute('aria-label'),'작도 설정');assert.deepEqual([...q('.rv-properties').querySelectorAll('[role=tab]')].map(e=>e.textContent),['모양','글자','좌표','보이는 주기']);assert(!q('[data-prop-panel=style]').hidden);assert(q('[data-prop-panel=coordinates]').hidden);assert(q('[data-prop-panel=visibility]').hidden);assert(q('[data-prop-fib-row]').hidden);
  const change=(selector,value)=>{const input=q(selector);input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}))};
  change('[data-prop=markerWidth]','90');near(d.markerWidth,90);near(d.markerHeight,40);change('[data-prop=markerHeight]','35');near(d.markerWidth,90);near(d.markerHeight,35);
  change('[data-prop=markerWidth]','0');near(d.markerWidth,90);assert(q('[data-prop-message]').textContent.includes('6~4096'));change('[data-prop=markerWidth]','90');
  click('[data-color-open=properties]');assert.equal(q('[data-color-palette]').parentElement,q('.rv-properties'));click('[data-swatch="#ef3354"]');assert.equal(d.color,'#ef3354');
  click('[data-prop-tab=coordinates]');assert(!q('[data-prop-panel=coordinates]').hidden);assert(q('[data-prop-panel=style]').hidden);const oldTime=d.a.t;change('[data-anchor-price=a]',String(d.a.p+1));near(d.a.t,oldTime);
  q('[data-prop-tab=coordinates]').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(q('[data-prop-tab=visibility]').getAttribute('aria-selected'),'true');assert(!q('[data-prop-panel=visibility]').hidden);
  change('[data-prop=scope]','timeframe');assert.equal(d.scope,'timeframe');q('.rv-properties').dispatchEvent(new w.Event('cancel',{cancelable:true}));assert(!q('dialog[open]'));assert.equal(q('[data-color-palette]').parentElement.id,'review-studio');assert.equal(w.document.activeElement,studio.canvas);
  // Every supported drawing gets the object settings tabs; Fibonacci uses its complete level editor directly.
  let tools=0;
  for(const kind of Object.keys(G.names).filter(k=>!['select','eraser'].includes(k))){
   const points=Array.from({length:10},(_,i)=>studio.point({x:160+i*55,y:170+(i%3)*60}));
   const obj=G.make(kind,points,{tf:studio.tf,src:studio.src,text:'메모',markerSize:40});set(obj);studio.showProperties();const dialog=q('dialog[open]');assert(dialog,kind+' opens settings');assert.deepEqual([...dialog.querySelectorAll('[role=tab]')].map(e=>e.textContent),['fib','fibExtension'].includes(kind)?['모습','좌표','보임']:['모양','글자','좌표','보이는 주기'],kind);
   if(['fib','fibExtension'].includes(kind)){assert(dialog.classList.contains('rv-fib-dialog'));assert(q('.rv-properties').hidden);assert(q('[data-fib-rows]'));studio.cancelFibEditor()}else{assert(dialog.classList.contains('rv-object-dialog'));studio.closeProperties()}
   tools++;
  }
  for(const kind of ['line','rect','arrow','shortLine','circle','text','fib','fibExtension']){
   const obj=set(G.make(kind,[studio.point({x:200,y:180}),studio.point({x:500,y:300}),studio.point({x:600,y:200})],{tf:studio.tf,src:studio.src,text:'메모',markerSize:80}));
   const geom=shape(obj),p=['circle','shortLine'].includes(kind)?{x:200,y:180}:kind==='text'?{x:300,y:230}:geom.segments.map(s=>({x:(s.a.x+s.b.x)/2,y:(s.a.y+s.b.y)/2})).find(p=>!G.handleAt(geom,p,12));
   assert(p,kind+' has clickable body');tap(p);assert(!q('.rv-quick').hidden,kind+' quick controls');assert(!q('dialog[open]'));tap(p);pointer('dblclick',p.x,p.y);assert(q('dialog[open]'),kind+' double click');assert.equal(!!q('.rv-fib-dialog[open]'),['fib','fibExtension'].includes(kind));studio.cancelFibEditor?.();studio.closeProperties();
  }
  d=set(circle());d.markerWidth=110;d.markerHeight=45;d.locked=true;render();grip=shape(d).handles.find(h=>h.name==='e');const locked=plain(d);drag(grip,{x:grip.x+20,y:grip.y});assert.deepEqual(plain(d),locked);
  d.locked=false;studio.rememberToolStyle(d);const beforeZoom=shape(d).circleBox;studio.zoom(.5);render();near(shape(d).circleBox.width,beforeZoom.width);near(shape(d).circleBox.height,beforeZoom.height);
  persist();const saved=plain(studio.drawings);assert.deepEqual(plain(api.normalizeState({trades:api.records()}).trades[0].reviewStudio.drawings),saved.map(d=>({...d,text:d.text||''})));click('[data-act=close-only]');await open('one');assert.deepEqual(state('one').drawings,saved);click('[data-act=close-only]');
  assert.deepEqual(h.errors,[]);console.log(`PASS drawing settings/ellipse: 8 independent grips and anchored edges, limits, undo/redo, RSI, ellipse hits, single-click vs drag, tabs for ${tools} tools, direct Fibonacci, palette, keyboard, validation, zoom and saved compatibility`);
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
