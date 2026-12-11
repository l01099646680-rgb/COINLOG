'use strict';
const assert=require('node:assert/strict'),harness=require('./review-inline-harness.cjs');
const near=(a,b,e=.005)=>assert(Math.abs(a-b)<e,`${a} != ${b}`);
let h;
(async()=>{
 h=await harness();await h.open('one');const {w}=h,s=w.testStudio();s.cancelRender();clearTimeout(s.pageTimer);s.render();
 const originalRequest=s.request,originalPage=s.maybePage,originalLoad=s.load,raf=w.requestAnimationFrame,caf=w.cancelAnimationFrame;
 const nowDescriptor=Object.getOwnPropertyDescriptor(w.performance,'now');let clock=w.performance.now(),next=0,pages=0,requests=0;const frames=new Map();
 w.requestAnimationFrame=fn=>{frames.set(++next,fn);return next};w.cancelAnimationFrame=id=>frames.delete(id);Object.defineProperty(w.performance,'now',{configurable:true,value:()=>clock});
 s.request=()=>{requests++};s.maybePage=()=>{pages++};
 const interval=900000,start=Date.parse('2026-11-19T00:00:00Z'),initial={start,end:start+100*interval,auto:true},drawings=JSON.stringify(s.drawings);
 const reset=(view=initial)=>{s.cancelWheelMotion();clearTimeout(s.saveTimer);s.view={...view};s.drag=null;s.render();pages=0;requests=0};
 const tick=()=>{clock+=16;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn(clock))};
 const settle=()=>{let n=0;while(frames.size&&n++<80)tick();assert(!s.wheelMotion,'wheel must settle');assert.equal(frames.size,0)};
 const wheel=(deltaY,{x=10+s.PW*.3,y=s.priceTop+60,deltaX=0,deltaMode=0,shiftKey=false}={})=>{const e=new w.WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:64+x,clientY:100+y,deltaY,deltaX,deltaMode,shiftKey});s.canvas.dispatchEvent(e);assert(e.defaultPrevented);return e};
 const span=()=>s.view.end-s.view.start,targetSpan=()=>s.wheelMotion.target.end-s.wheelMotion.target.start,timeAt=ratio=>s.view.start+span()*ratio;
 reset();const anchor=timeAt(.3),before=span();wheel(-120);const target=targetSpan();assert(target<before);near(span(),before);assert.equal(frames.size,1);
 for(let i=0;i<10;i++)wheel(-.1);assert.equal(frames.size,1,'a wheel burst schedules one animation step');assert(targetSpan()<target);tick();assert(span()<before&&span()>targetSpan());near(timeAt(.3),anchor);
 while(frames.size){tick();near(timeAt(.3),anchor)}assert.equal(pages,1,'data loading occurs after a burst settles');assert(requests>1);
 // Pixel, line and page modes represent the same physical wheel distance.
 reset();wheel(-16);const pixel=targetSpan();reset();wheel(-1,{deltaMode:1});near(targetSpan(),pixel);reset();wheel(-16/s.H,{deltaMode:2});near(targetSpan(),pixel);
 reset();wheel(-.1);assert(before-targetSpan()>0&&before-targetSpan()<before*.001,'high-resolution trackpad deltas stay small and continuous');
 // Moving the cursor mid-burst re-anchors around the time currently beneath it.
 reset();wheel(-120,{x:10+s.PW*.15});tick();const secondAnchor=timeAt(.8);wheel(-60,{x:10+s.PW*.8});while(frames.size){tick();near(timeAt(.8),secondAnchor)}
 // Limits clamp the target, and reversing the wheel responds immediately.
 reset();for(let i=0;i<25;i++)wheel(-240);near(targetSpan(),8*interval);wheel(1);assert(targetSpan()>8*interval);settle();
 reset({start,end:start+3000*interval,auto:true});wheel(240);near(targetSpan(),3000*interval);wheel(-1);assert(targetSpan()<3000*interval);settle();
 // Trackpad horizontal scrolling and Shift-wheel move time without changing candle widths.
 reset();wheel(0,{deltaX:100});const panTarget=s.wheelMotion.target.start;assert(panTarget>start);near(targetSpan(),before);settle();near(s.view.start,panTarget);near(span(),before);
 reset();wheel(100,{shiftKey:true});near(s.wheelMotion.target.start,panTarget);settle();
 // Price-axis zoom keeps the cursor price fixed and leaves time unchanged.
 reset();const y=s.priceTop+(s.priceBottom-s.priceTop)*.25,price=s.hi-(s.hi-s.lo)*.25,lo=s.lo,hi=s.hi;
 wheel(120,{x:s.PW+30,y});assert.equal(s.view.auto,false);near(s.view.lo,lo);near(s.view.hi,hi);assert(s.wheelMotion.target.hi-s.wheelMotion.target.lo>hi-lo);
 while(frames.size){tick();near(s.view.hi-(s.view.hi-s.view.lo)*.25,price,1e-9);near(s.view.start,start);near(span(),before)}
 // An axis switch cancels the previous kind of motion instead of combining stale targets.
 reset();wheel(-120);tick();const currentSpan=span();wheel(0,{deltaX:50});near(targetSpan(),currentSpan);settle();
 // Starting a direct drag freezes the visible viewport; stale animation callbacks cannot move it.
 reset();wheel(-120);tick();const visible={...s.view};s.canvas.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,clientX:64+150,clientY:100+s.priceTop+80}));assert.equal(s.wheelMotion,null);assert.equal(frames.size,0);near(s.view.start,visible.start);near(s.view.end,visible.end);s.drag=null;
 // Persistence and screenshot identity finish the target before saving/capturing it.
 reset();wheel(-120);const final={...s.wheelMotion.target};assert(s.persist());assert.equal(s.wheelMotion,null);near(s.view.start,final.start);near(s.view.end,final.end);
 reset();wheel(-120);const snapshotTarget={...s.wheelMotion.target};s.snapshotState();assert.equal(s.wheelMotion,null);near(s.view.start,snapshotTarget.start);
 reset();wheel(-120);s.home();const home={...s.view};tick();assert.equal(s.wheelMotion,null);near(s.view.start,home.start);
 reset();wheel(-120);s.load=async()=>{};await s.changeMarket('1H','okx');assert.equal(s.wheelMotion,null);assert.equal(frames.size,0);assert.equal(s.view,null);tick();assert.equal(s.view,null);
 assert.equal(JSON.stringify(s.drawings),drawings,'navigation never changes drawings');assert.deepEqual(h.errors,[]);
 s.request=originalRequest;s.maybePage=originalPage;s.load=originalLoad;w.requestAnimationFrame=raf;w.cancelAnimationFrame=caf;if(nowDescriptor)Object.defineProperty(w.performance,'now',nowDescriptor);else delete w.performance.now;clearTimeout(s.saveTimer);s.cancelRender();h.dom.window.close();
 console.log('PASS smooth wheel: cursor anchor through eased frames, coalesced bursts, pixel/line/page normalization, fractional trackpad input, limit reversal, Shift/horizontal pan, price-axis anchor, drag cancellation, save/snapshot flush, market change and drawing preservation');
})().catch(e=>{h?.dom.window.close();console.error(e);process.exitCode=1});
