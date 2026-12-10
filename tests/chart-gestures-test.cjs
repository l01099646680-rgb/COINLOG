'use strict';
const assert=require('node:assert/strict'),harness=require('./review-inline-harness.cjs');
const near=(a,b,epsilon=1e-7)=>assert(Math.abs(a-b)<epsilon,`${a} != ${b}`);
let h;
(async()=>{
 h=await harness();const {w,q,api,until}=h;
 Object.defineProperty(w,'innerWidth',{value:390,configurable:true});Object.defineProperty(w,'innerHeight',{value:844,configurable:true});
 w.HTMLElement.prototype.getBoundingClientRect=function(){return this.classList.contains('app-header')?{width:390,height:80,left:0,top:0,bottom:80}:{width:344,height:45,left:15,top:150,bottom:195}};
 const end=Date.parse('2026-11-19T12:00:00Z'),bars=Array.from({length:100},(_,i)=>{const b=100+Math.sin(i*.2)*4;return[end-i*900000,b,b+1,b-1,b+.4,100+i]});let requests=0;
 w.fetch=async()=>{requests++;return {ok:true,json:async()=>({code:'0',data:bars})}};
 w.toggleChart('one');await until(()=>q('[data-chart-touch]'));
 const wrap=q('#wrap-one'),state=()=>api.inlineChartData.get(wrap),target=q('[data-chart-touch]'),svg=q('svg[data-inline-chart]');
 // CSS-scaled SVG and padding must not move the zoom anchor (simulate a doubled screen zoom).
 svg.getBoundingClientRect=()=>({left:24,top:300,width:652,height:440});
 const plotLeft=40,plotWidth=412,fraction=x=>(x-plotLeft)/plotWidth;
 const touch=(type,points)=>{const e=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:points.map(([x,y],i)=>({identifier:i,clientX:x,clientY:y}))});target.dispatchEvent(e);return e};
 w.setInlineViewport(wrap,30,30);const original=state().view;
 touch('touchstart',[[170,350],[270,350]]);const anchor=original.start+fraction(220)*original.count;
 touch('touchmove',[[160,350],[280,350]]);near(state().view.count,25);near(state().view.start+fraction(220)*state().view.count,anchor);
 await until(()=>wrap.dataset.visibleCandles==='26');assert.equal(q('[data-chart-touch]'),target);assert.equal(q('svg[data-inline-chart]'),svg);
 // The same original target receives moves after a repaint, not a new disconnected SVG.
 touch('touchmove',[[145,350],[295,350]]);near(state().view.count,20);near(state().view.start+fraction(220)*state().view.count,anchor);
 touch('touchmove',[[165,350],[315,350]]);near(state().view.count,20);near(state().view.start+fraction(240)*state().view.count,anchor);
 touch('touchend',[[165,350]]);let before={...state().view};touch('touchmove',[[165,350]]);near(state().view.start,before.start);
 touch('touchmove',[[165.5,350]]);near(state().view.start,before.start-.5/plotWidth*before.count);assert(!Number.isInteger(state().view.start),'subpixel panning is continuous');
 touch('touchstart',[[165.5,350],[265.5,350]]);before={...state().view};touch('touchmove',[[165.5,350],[265.5,350]]);near(state().view.start,before.start);near(state().view.count,before.count);
 touch('touchcancel',[]);before={...state().view};touch('touchmove',[[120,350]]);near(state().view.start,before.start);
 // Limits respond immediately when the fingers reverse, without a dead zone.
 w.setInlineViewport(wrap,30,8);touch('touchstart',[[170,350],[270,350]]);touch('touchmove',[[120,350],[320,350]]);near(state().view.count,8);touch('touchmove',[[125,350],[315,350]]);assert(state().view.count>8);touch('touchend',[]);
 w.setInlineViewport(wrap,0,30);touch('touchstart',[[200,350]]);touch('touchmove',[[240,350]]);near(state().view.start,0);touch('touchmove',[[239,350]]);assert(state().view.start>0);touch('touchend',[]);
 // Each burst is painted once per animation frame. Touch remains native for page scrolling.
 const raf=w.requestAnimationFrame,cancel=w.cancelAnimationFrame;let paints=0;const frames=[];w.requestAnimationFrame=fn=>{frames.push(fn);return frames.length};w.cancelAnimationFrame=()=>{};
 if(state().frame){cancel(state().frame);state().frame=null}
 const draw=w.drawCandles;w.drawCandles=(...args)=>{paints++;return draw(...args)};
 touch('touchstart',[[200,350]]);for(let i=1;i<=120;i++)touch('touchmove',[[200-i*.1,350]]);assert.equal(paints,0);assert.equal(frames.length,1);frames.shift()();assert.equal(paints,1);touch('touchend',[]);w.drawCandles=draw;w.requestAnimationFrame=raf;w.cancelAnimationFrame=cancel;state().frame=null;
 before={...state().view};touch('touchstart',[[200,350]]);assert(!touch('touchmove',[[201,380]]).defaultPrevented);near(state().view.start,before.start);touch('touchend',[]);
 w.inlineChartAction('one','in');assert(state().view.count<before.count);w.inlineChartAction('one','out');near(state().view.count,before.count);
 assert.equal(requests,1,'gestures never refetch market data');
 // Reloading while fingers are down cannot apply the old market's viewport.
 touch('touchstart',[[170,350],[270,350]]);w.setTf('one','1H');await until(()=>api.inlineChartData.get(wrap)?.interval===3600000);const replacement=JSON.stringify(state().view);touch('touchmove',[[140,350],[300,350]]);assert.equal(JSON.stringify(state().view),replacement);
 // Studio: continuing with one finger must pan without selecting or modifying a drawing.
 await h.open('one');const studio=w.testStudio();studio.cancelRender();clearTimeout(studio.pageTimer);studio.render();
 const emit=(type,id,x,y)=>{const e=new w.MouseEvent(type,{bubbles:true,clientX:15+x,clientY:150+y});Object.defineProperties(e,{pointerType:{value:'touch'},pointerId:{value:id}});studio.canvas.dispatchEvent(e)};
 studio.view={start:end-50*900000,end:end+50*900000,auto:true};studio.render();const drawings=JSON.stringify(studio.drawings);
 emit('pointerdown',1,80,80);emit('pointerdown',2,180,80);let span=studio.view.end-studio.view.start;emit('pointermove',1,60,80);near(studio.view.end-studio.view.start,span/1.2,.001);
 emit('pointerup',2,180,80);before={...studio.view};emit('pointermove',1,60,80);near(studio.view.start,before.start,.001);emit('pointermove',1,61,80);assert(studio.view.start<before.start);
 emit('pointerdown',2,181,80);before={...studio.view};emit('pointermove',2,181,80);near(studio.view.start,before.start,.001);
 emit('pointerdown',3,220,80);emit('pointerup',3,220,80);emit('pointermove',1,59,80);assert(studio.view.end-studio.view.start<before.end-before.start);
 emit('pointercancel',1,59,80);before=JSON.stringify(studio.view);emit('pointermove',2,160,80);assert.equal(JSON.stringify(studio.view),before);assert.equal(studio.touchPoints.size,0);assert.equal(studio.drag,null);assert.equal(JSON.stringify(studio.drawings),drawings);
 assert.deepEqual(h.errors,[]);h.dom.window.close();console.log('PASS chart gestures: stable touch target, scaled coordinates, anchored continuous pinch/pan, finger transitions, limit reversal, one paint per frame, vertical scroll, button zoom, stale market events and studio drawing preservation');
})().catch(e=>{h?.dom.window.close();console.error(e);process.exitCode=1});
