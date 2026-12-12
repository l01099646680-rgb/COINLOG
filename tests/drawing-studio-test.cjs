'use strict';
// This suite tests editing/persistence; annotated image saving is covered in review-screenshot-test.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{createCanvas}=require('@napi-rs/canvas');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://drawing-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];w.addEventListener('error',event=>errors.push(event.message));
w.HTMLCanvasElement.prototype.getContext=function(){this._canvas=createCanvas(1166,750);return this._canvas.getContext('2d')};
w.HTMLCanvasElement.prototype.setPointerCapture=()=>{};w.HTMLElement.prototype.getBoundingClientRect=()=>({width:1166,height:750,left:64,top:100});w.ResizeObserver=class{observe(){}disconnect(){}};
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
w.AbortSignal.timeout=()=>new w.AbortController().signal;w.AbortSignal.any=signals=>signals[0];w.localStorage.setItem('coinReviewMagnet','off');w.prompt=()=>{throw Error('unsupported prompt')};
w.fetch=async raw=>{if(String(raw).startsWith('/okx/'))return {ok:true,json:async()=>({connected:false})};const url=new URL(raw),iv=url.searchParams.get('bar')==='5m'?300000:900000,end=+url.searchParams.get('after');return {ok:true,json:async()=>({code:'0',data:Array.from({length:100},(_,i)=>{const t=Math.floor(end/iv)*iv-(i+1)*iv,base=100+Math.sin(t/iv*.2)*2;return [t,base,base+1,base-.8,base+.3,100+i]})})}};
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+`
 idbGet=async()=>null;idbSet=async()=>true;scheduleAutoSync=()=>{};
 trades=[{id:'tools',symbol:'BTC',dir:'long',entry:100,exit:101,stop:98,pnl:1,date:'2026-11-18T08:00:00Z',tf:'15m',setup:[],emo:[],mistake:[],thesis:'',lesson:''}];save();window.normalizeTest=normalizeState;
`+fs.readFileSync('review-geometry.js','utf8')+fs.readFileSync('review-fib.js','utf8')+fs.readFileSync('review.js','utf8'));
const q=selector=>w.document.querySelector(selector),click=selector=>q(selector).click(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const state=()=>JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0].reviewStudio;
const persist=()=>w.dispatchEvent(new w.Event('blur'));
const event=(type,x,y,extra={})=>q('#review-studio canvas').dispatchEvent(new w.MouseEvent(type,{bubbles:true,clientX:64+x,clientY:100+y,...extra}));
function tool(name){const group={line:'trend',ray:'trend',extended:'trend',horizontal:'levels',horizontalRay:'levels',vertical:'levels',cross:'levels',fib:'fib',fibExtension:'fib',rect:'shapes',ellipse:'shapes',brush:'shapes'}[name];if(group){click('[data-menu='+group+']');assert.equal(q('.rv-tool-menu').hidden,false)}click('[data-tool='+name+']')}
function draw(name,points=[[240,180],[500,280],[600,150]]){tool(name);const count=w.CoinlogReviewGeometry.required(name);for(const [x,y] of points.slice(0,count)){event('pointerdown',x,y);event('pointerup',x,y)}persist()}
const approx=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
(async()=>{
 w.openReview('tools');await pause(100);
 draw('channel');let before=state().drawings.at(-1);assert.equal(before.tool,'channel');assert(before.c);
 // Whole-object movement must translate every channel anchor by the same delta.
 tool('select');event('pointerdown',370,230);event('pointermove',390,245);event('pointerup',390,245);persist();let moved=state().drawings.at(-1);
 for(const key of ['b','c']){approx(moved[key].t-before[key].t,moved.a.t-before.a.t);approx(moved[key].p-before[key].p,moved.a.p-before.a.p)}
 before=moved;tool('select');event('pointerdown',620,165);event('pointermove',650,200);event('pointerup',650,200);persist();moved=state().drawings.at(-1);
 assert.deepEqual(moved.a,before.a);assert.deepEqual(moved.b,before.b);assert.notDeepEqual(moved.c,before.c);
 for(const name of ['line','ray','extended','horizontal','horizontalRay','vertical','cross','arrow','rect','ellipse','measure','fib','fibExtension'])draw(name);
 assert.equal(state().drawings.length,14);
 // Fibonacci style, ratios, reversal and extension options persist with the third point.
 click('[data-act=fib-reverse]');click('[data-act=extend-left]');q('[data-width]').value='3';q('[data-width]').dispatchEvent(new w.Event('change'));q('[data-dash]').value='dotted';q('[data-dash]').dispatchEvent(new w.Event('change'));
 click('[data-act=fib-levels]');assert(q('.rv-fib-dialog[open]'));const ratios=[0,.5,1,1.618,2];w.document.querySelectorAll('[data-fib-row]').forEach((row,i)=>{row.querySelector('[data-level-enabled]').checked=i<ratios.length;if(i<ratios.length)row.querySelector('[data-level-value]').value=String(ratios[i])});q('.rv-fib-dialog form').requestSubmit();click('[data-fib-cancel]');await flush();persist();
 let extension=state().drawings.at(-1);assert(extension.reverse);assert(extension.extendLeft);assert.equal(extension.width,3);assert.equal(extension.dash,'dotted');assert.deepEqual(extension.levels,[0,.5,1,1.618,2]);
 tool('brush');event('pointerdown',160,350);for(let i=1;i<=20;i++)event('pointermove',160+i*8,350+Math.sin(i)*20);event('pointerup',320,370);persist();assert.equal(state().drawings.at(-1).tool,'brush');assert(state().drawings.at(-1).points.length>5);
 tool('text');event('pointerdown',180,130);event('pointerup',180,130);q('.rv-text-editor textarea').value='지지 확인';q('.rv-inline-text-editor').requestSubmit();await flush();persist();assert.equal(state().drawings.at(-1).text,'지지 확인');assert.equal(state().drawings.length,16);
 const saved=state(),clean=w.normalizeTest({trades:[{...JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0],reviewStudio:saved}]}).trades[0].reviewStudio;
 assert.equal(clean.drawings.length,16);assert.deepEqual(JSON.parse(JSON.stringify(clean.drawings.find(d=>d.tool==='fibExtension').c)),extension.c);assert.deepEqual(JSON.parse(JSON.stringify(clean.drawings.find(d=>d.tool==='fibExtension').levels)),extension.levels);
 // Undo/redo and hide/lock protect drawings, and unfinished drawing points are not saved.
 click('[data-act=undo]');persist();assert.equal(state().drawings.length,15);click('[data-act=redo]');persist();assert.equal(state().drawings.length,16);
 click('[data-act=hide]');tool('eraser');event('pointerdown',240,180);persist();assert.equal(state().drawings.length,16);click('[data-act=hide]');
 click('[data-act=lock-all]');tool('eraser');event('pointerdown',240,180);persist();assert.equal(state().drawings.length,16);click('[data-act=lock-all]');
 // Magnet modes and the chosen mode survive reopen.
 click('[data-act=magnet]');assert.equal(q('[data-magnet-mode]').textContent,'약');click('[data-act=magnet]');assert.equal(q('[data-magnet-mode]').textContent,'강');persist();assert.equal(state().magnet,'strong');
 tool('fib');event('pointerdown',260,170);click('[data-act=close-only]');assert.equal(state().drawings.length,16);
 w.openReview('tools');await pause(100);assert.equal(q('[data-magnet-mode]').textContent,'강');persist();assert.equal(state().drawings.length,16);
 const viewBefore=state().view;q('canvas').dispatchEvent(new w.WheelEvent('wheel',{clientX:600,clientY:300,deltaY:-100,cancelable:true}));persist();assert.deepEqual(state().drawings,saved.drawings);assert.notDeepEqual(state().view,viewBefore);
 q('[data-tf]').value='5m';q('[data-tf]').dispatchEvent(new w.Event('change'));await pause(100);persist();assert.equal(state().tf,'5m');assert.equal(state().drawings.length,16);
 q('[data-tf]').value='15m';q('[data-tf]').dispatchEvent(new w.Event('change'));await pause(100);persist();assert.equal(state().drawings.length,16);
 await pause(60);fs.writeFileSync('../tmp/drawing-studio-canvas.png',q('#review-studio canvas')._canvas.toBuffer('image/png'));
 assert.deepEqual(errors,[]);click('[data-act=close-only]');
 console.log('PASS drawing studio: grouped menus, line variants, three-point channel creation/movement/handles, Fibonacci extension/settings/style/reversal, brush/text, old-normalizer preservation, undo/redo, hide/lock, magnet preferences, partial-drawing cancellation, zoom and timeframe retention');
 dom.window.close();
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
