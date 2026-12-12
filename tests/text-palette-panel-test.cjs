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
`+fs.readFileSync('review-geometry.js','utf8')+fs.readFileSync('review-fib.js','utf8')+fs.readFileSync('review.js','utf8').replace('active=new Studio(trade)','active=window.testStudio=new Studio(trade)'));
const q=selector=>w.document.querySelector(selector),click=selector=>q(selector).click(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const state=()=>JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0].reviewStudio;
const persist=()=>w.dispatchEvent(new w.Event('blur'));
const event=(type,x,y,extra={})=>q('#review-studio canvas').dispatchEvent(new w.MouseEvent(type,{bubbles:true,clientX:64+x,clientY:100+y,...extra}));
function tool(name){const group={line:'trend',ray:'trend',extended:'trend',horizontal:'levels',horizontalRay:'levels',vertical:'levels',cross:'levels',fib:'fib',fibExtension:'fib',rect:'shapes',ellipse:'shapes',brush:'shapes'}[name];if(group){click('[data-menu='+group+']');assert.equal(q('.rv-tool-menu').hidden,false)}click('[data-tool='+name+']')}
function draw(name,points=[[240,180],[500,280],[600,150]]){tool(name);const count=w.CoinlogReviewGeometry.required(name);for(const [x,y] of points.slice(0,count)){event('pointerdown',x,y);event('pointerup',x,y)}persist()}
const approx=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
let plotWidth=1166,plotHeight=750;
w.ResizeObserver=class{constructor(cb){w.reviewResize=cb}observe(){}disconnect(){}};
w.HTMLElement.prototype.getBoundingClientRect=function(){
 const base={left:64,top:100,width:plotWidth,height:plotHeight,right:64+plotWidth,bottom:100+plotHeight};
 if(this.id==='review-studio')return {left:0,top:0,width:1500,height:900,right:1500,bottom:900};
 if(this.classList.contains('rv-properties')){const left=64+(parseFloat(this.style.left)||plotWidth-395),top=100+(parseFloat(this.style.top)||40);return {left,top,width:295,height:Math.min(500,parseFloat(this.style.maxHeight)||500),right:left+295,bottom:top+500}}
 if(this.hasAttribute('data-color-open'))return {left:140,top:55,width:38,height:27,right:178,bottom:82};
 return base;
};
const pointerDocument=(type,x,y)=>w.document.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y}));
const submitProps=()=>{q('.rv-properties form').requestSubmit();persist()};
(async()=>{
 w.openReview('tools');await pause(100);draw('line');click('[data-act=properties]');
 click('[data-color-open=toolbar]');assert(!q('[data-color-palette]').hidden);assert.equal(w.document.querySelectorAll('[data-swatch]').length,80);click('[data-swatch="#ef3354"]');persist();assert.equal(state().drawings[0].color,'#ef3354');assert(q('[data-color-palette]').hidden);
 click('[data-color-open=toolbar]');q('[data-palette-opacity]').value='50';q('[data-palette-opacity]').dispatchEvent(new w.Event('change'));persist();assert.equal(state().drawings[0].opacity,.5);w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(q('[data-color-palette]').hidden);assert(!q('.rv-properties').hidden);
 const before=state().drawings;click('[data-color-open=properties]');click('[data-swatch="#2962ff"]');q('[data-prop=width]').value='3';q('[data-prop=width]').dispatchEvent(new w.Event('change',{bubbles:true}));persist();assert.equal(state().drawings[0].color,'#2962ff');assert.equal(state().drawings[0].width,3);const live=state().drawings;
 const pane=q('.rv-properties'),header=q('[data-prop-drag]'),r=pane.getBoundingClientRect();header.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,clientX:r.left+20,clientY:r.top+15}));pointerDocument('pointermove',64+60+20,100+400+15);pointerDocument('pointerup',144,515);
 assert.equal(parseFloat(pane.style.left),124);assert.equal(parseFloat(pane.style.top),100);assert.equal(q('[data-prop=color]').value,'#2962ff');assert.equal(q('[data-prop=width]').value,'3');assert.deepEqual(state().drawings,live,'moving settings must not move drawings');assert(w.localStorage.getItem('coinReviewPropertiesPosition'));
 submitProps();assert.equal(state().drawings[0].color,'#2962ff');assert.equal(state().drawings[0].width,3);
 q('[data-prop=locked]').checked=true;submitProps();click('[data-color-open=properties]');assert(q('[data-color-palette]').hidden);q('[data-prop=locked]').checked=false;submitProps();
 // A text box is a drag gesture, and no unfinished annotation is persisted.
 tool('text');q('[data-font-size]').value='24';q('[data-font-size]').dispatchEvent(new w.Event('change'));event('pointerdown',150,180);event('pointermove',500,330);persist();assert.equal(state().drawings.length,1);event('pointerup',500,330);assert(q('.rv-inline-text-editor'));assert.equal(q('[data-font-size]').value,'24');
 q('.rv-text-editor textarea').value='첫 번째 관찰: 지지 구간을 확인\n두 번째 관찰: 거래량과 캔들 모양을 함께 확인하고 다음 봉을 기다린다';q('[data-font-size]').value='32';q('[data-font-size]').dispatchEvent(new w.Event('change'));q('.rv-inline-text-editor').requestSubmit();await flush();persist();
 let text=state().drawings.at(-1);assert.equal(text.type,'text');assert(text.box&&text.b);assert(text.a.t<text.b.t&&text.a.p>text.b.p);assert.equal(text.fontSize,32);assert(text.text.includes('\n'));assert.equal(state().fontSize,32);
 const G=w.CoinlogReviewGeometry,clean=w.normalizeTest({trades:[{...JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0]}]}).trades[0].reviewStudio;assert.deepEqual(JSON.parse(JSON.stringify(clean.drawings.at(-1).b)),text.b);assert.equal(clean.drawings.at(-1).fontSize,32);
 const textCount=state().drawings.length;tool('text');event('pointerdown',100,160);event('pointermove',300,260);event('pointerup',300,260);q('.rv-inline-text-editor textarea').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await flush();persist();assert.equal(state().drawings.length,textCount);
 tool('select');event('pointerdown',340,240);event('pointerup',340,240);event('dblclick',340,240);assert(q('.rv-inline-text-editor'));assert(q('.rv-text-editor textarea').value.includes('첫 번째'));q('[data-font-size]').value='20';q('[data-font-size]').dispatchEvent(new w.Event('change'));q('.rv-inline-text-editor').requestSubmit();await flush();persist();assert.equal(state().drawings.at(-1).fontSize,20);
 text=state().drawings.at(-1);tool('select');event('pointerdown',340,250);event('pointermove',360,270);event('pointerup',360,270);persist();let moved=state().drawings.at(-1);approx(moved.b.t-text.b.t,moved.a.t-text.a.t);approx(moved.b.p-text.b.p,moved.a.p-text.a.p);
 text=moved;const grip=G.geometry(w.testStudio.drawings.at(-1),w.testStudio.transform()).handles.find(h=>h.name==='se');event('pointerdown',grip.x,grip.y);event('pointermove',grip.x+80,grip.y+60);event('pointerup',grip.x+80,grip.y+60);persist();assert.deepEqual(state().drawings.at(-1).a,text.a);assert.notDeepEqual(state().drawings.at(-1).b,text.b);const resized=state().drawings.at(-1);click('[data-act=undo]');persist();assert.deepEqual(state().drawings.at(-1).b,text.b);click('[data-act=redo]');persist();assert.deepEqual(state().drawings.at(-1).b,resized.b);
 await pause(60);fs.writeFileSync('../tmp/review-040-textbox.png',q('canvas')._canvas.toBuffer('image/png'));
 const saved=state().drawings;click('[data-act=close-only]');w.openReview('tools');await pause(100);assert.deepEqual(state().drawings,saved);tool('select');const selectedBox=G.geometry(w.testStudio.drawings.at(-1),w.testStudio.transform()).textBox;event('pointerdown',selectedBox.left+selectedBox.width/2,selectedBox.top+selectedBox.height/2);event('pointerup',selectedBox.left+selectedBox.width/2,selectedBox.top+selectedBox.height/2);assert(!q('.rv-properties').hidden);assert(q('.rv-properties').style.left,'settings position survives reopen');
 plotWidth=650;plotHeight=380;Object.defineProperty(w,'innerWidth',{value:650,configurable:true});Object.defineProperty(w,'innerHeight',{value:380,configurable:true});w.reviewResize();const panel=q('.rv-properties');assert(parseFloat(panel.style.left)>=8&&parseFloat(panel.style.left)+470<=650);assert(parseFloat(panel.style.top)+348<=380);
 const legacy=G.make('text',[{t:1,p:2}],{text:'기존 텍스트',fontSize:24});assert(!legacy.b);assert.equal(G.geometry(legacy,{x:t=>t,y:p=>p,bounds:{left:0,right:100,top:0,bottom:100}}).labels[0].text,'기존 텍스트');assert.deepEqual(errors,[]);click('[data-act=close-only]');dom.window.close();
 console.log('PASS text/palette/settings: drag-created text boxes, multiline/font editing, cancel, move/resize/undo, legacy and saved-data compatibility, 80 swatches, opacity, immediate inspector colors, lock, draggable bounded settings with retained inputs and restored position');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
