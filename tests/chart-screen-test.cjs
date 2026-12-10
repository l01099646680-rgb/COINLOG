'use strict';
const assert=require('node:assert/strict'),harness=require('./review-inline-harness.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);let h;
(async()=>{
 h=await harness();const {w,q,api,until,flush}=h;let width=344,requests=0,scrolls=0;
 Object.defineProperty(w,'innerHeight',{value:844});
 w.HTMLElement.prototype.scrollIntoView=()=>scrolls++;
 w.HTMLElement.prototype.getBoundingClientRect=function(){return this.classList.contains('app-header')?{width:390,height:80,left:0,top:0,bottom:80}:{width,height:50,left:24,top:300,bottom:350}};
 const end=Date.parse('2026-11-19T12:00:00Z'),bars=Array.from({length:100},(_,i)=>[end-i*900000,100,104,99,102,100+i]);
 w.fetch=async()=>{requests++;return {ok:true,json:async()=>({code:'0',data:bars})}};
 w.toggleChart('one');await until(()=>q('[data-chart-touch]'));
 const wrap=q('#wrap-one'),data=api.inlineChartData.get(wrap),panel=q('#c-one'),viewport=wrap.querySelector('.inline-chart-viewport'),svg=wrap.querySelector('svg'),target=q('[data-chart-touch]');
 Object.defineProperties(viewport,{clientWidth:{get:()=>data.width},clientHeight:{get:()=>data.height}});
 const initialRecords=JSON.stringify(api.records()),initialView=JSON.stringify(data.view),initialScene=q('[data-chart-scene]').innerHTML,initialRequests=requests,initialScrolls=scrolls;
 assert(data.height>=300,'mobile chart has useful height even below tall controls');
 const input=q('input[data-screen-zoom]');input.value='200';w.Function(input.getAttribute('oninput')).call(input);
 assert.equal(svg.style.width,data.width*2+'px');assert.equal(svg.style.height,data.height*2+'px');assert.equal(viewport.style.height,data.height+'px');
 assert.equal(q('[data-chart-scene]').innerHTML,initialScene,'whole-screen zoom scales the same SVG, including text and RSI');assert.equal(JSON.stringify(data.view),initialView);assert.equal(wrap.dataset.screenMode,'screen');
 near(viewport.scrollLeft,data.width/2);near(viewport.scrollTop,data.height/2);
 const touch=(type,points)=>{const e=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:points.map(([x,y],identifier)=>({identifier,clientX:x,clientY:y}))});target.dispatchEvent(e);return e};
 // Native one-finger scrolling remains available in screen mode.
 touch('touchstart',[[100,400]]);assert(!touch('touchmove',[[80,450]]).defaultPrevented);touch('touchend',[]);
 const oldZoom=2,oldLeft=viewport.scrollLeft,oldTop=viewport.scrollTop,x=150-24,y=400-300;
 touch('touchstart',[[100,400],[200,400]]);touch('touchmove',[[90,390],[210,410]]);
 const zoom=Number(panel.dataset.screenZoom);near(zoom,2*Math.hypot(120,20)/100);near((viewport.scrollLeft+x)/zoom,(oldLeft+x)/oldZoom);near((viewport.scrollTop+y)/zoom,(oldTop+y)/oldZoom);
 assert.equal(JSON.stringify(data.view),initialView);assert.equal(wrap.querySelector('svg'),svg);assert.equal(q('[data-chart-touch]'),target);
 touch('touchend',[[90,390]]);const before=viewport.scrollLeft;touch('touchmove',[[90,390]]);near(viewport.scrollLeft,before);touch('touchmove',[[80,380]]);near(viewport.scrollLeft,before+10);touch('touchend',[]);
 // Reverse immediately at the maximum, cancel, and reject stale gestures on a mode change.
 w.setInlineScreenZoom('one',3);touch('touchstart',[[100,400],[200,400]]);touch('touchmove',[[50,400],[250,400]]);near(Number(panel.dataset.screenZoom),3);touch('touchmove',[[55,400],[245,400]]);near(Number(panel.dataset.screenZoom),2.85);touch('touchcancel',[]);
 const cancelZoom=panel.dataset.screenZoom;touch('touchmove',[[0,400],[300,400]]);assert.equal(panel.dataset.screenZoom,cancelZoom);
 touch('touchstart',[[100,400],[200,400]]);w.setInlineScreenMode('one','candles');touch('touchmove',[[80,400],[220,400]]);assert.equal(panel.dataset.screenZoom,cancelZoom);assert.equal(JSON.stringify(data.view),initialView);touch('touchend',[]);
 w.inlineChartAction('one','in');assert.notEqual(JSON.stringify(data.view),initialView);const candleView=JSON.stringify(data.view);
 w.setInlineScreenHeight('one',640);assert.equal(data.height,640);assert.equal(JSON.stringify(data.view),candleView);assert.equal(svg.style.height,640*2.85+'px');
 w.setInlineScreenZoom('one',NaN);near(Number(panel.dataset.screenZoom),2.85);w.setInlineScreenHeight('one',Infinity);assert.equal(data.height,640);
 w.setInlineScreenZoom('one',900);near(Number(panel.dataset.screenZoom),3);w.setInlineScreenZoom('one',0);near(Number(panel.dataset.screenZoom),1);
 w.setInlineScreenZoom('one',2);viewport.scrollLeft=42;viewport.scrollTop=30;w.renderInlineChart(wrap,true);assert.equal(viewport.scrollLeft,42);assert.equal(viewport.scrollTop,30);const wheel=new w.WheelEvent('wheel',{deltaY:-10,ctrlKey:true,clientX:150,clientY:400,bubbles:true,cancelable:true});target.dispatchEvent(wheel);assert(wheel.defaultPrevented);assert(Number(panel.dataset.screenZoom)>2);assert.equal(JSON.stringify(data.view),candleView);
 // Ordinary wheel scrolls the surface; it must not zoom candles or suppress page scrolling.
 const ordinary=new w.WheelEvent('wheel',{deltaY:100,bubbles:true,cancelable:true});target.dispatchEvent(ordinary);assert(!ordinary.defaultPrevented);
 width=750;w.dispatchEvent(new w.Event('resize'));await new Promise(r=>setTimeout(r,130));assert.equal(data.width,732);assert.equal(JSON.stringify(data.view),candleView);assert.equal(requests,initialRequests);assert.equal(scrolls,initialScrolls);
 w.toggleChart('one');w.toggleChart('one');assert.equal(q('#wrap-one'),wrap);assert.equal(data.height,640);assert.equal(JSON.stringify(data.view),candleView);
 const saved=JSON.parse(w.localStorage.getItem('coinInlineScreen_v1'));assert.equal(saved.height,640);assert.equal(saved.mode,'screen');
 w.resetInlineScreen('one');assert.equal(svg.style.width,data.width+'px');assert.equal(viewport.scrollLeft,0);assert.equal(viewport.scrollTop,0);assert.equal(wrap.dataset.screenMode,'candles');assert.equal(JSON.stringify(data.view),candleView,'reset screen must not reset candle selection');assert.equal(panel.dataset.screenHeight,'0');
 assert.equal(JSON.stringify(api.records()),initialRecords);assert.deepEqual(h.errors,[]);await flush();h.dom.window.close();console.log('PASS chart screen: independent SVG/label/RSI scaling, scrollable viewport, height, native scroll, anchored 2-axis pinch, transitions, reversal/cancel, mode isolation, wheel, limits, cached reflow, preferences and record preservation');
})().catch(e=>{h?.dom.window.close();console.error(e);process.exitCode=1});
