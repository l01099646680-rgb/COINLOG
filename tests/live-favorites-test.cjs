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
 trades=[{id:'tools',symbol:'BTC',dir:'long',entry:100,exit:101,stop:98,pnl:1,date:'2026-11-18T08:00:00Z',tf:'15m',setup:[],emo:[],mistake:[],thesis:'',lesson:''}];save();window.normalizeTest=normalizeState;window.seedReview=review=>{trades[0].reviewStudio=review;save()};
`+fs.readFileSync('review-geometry.js','utf8')+fs.readFileSync('review-fib.js','utf8')+fs.readFileSync('review.js','utf8'));
const q=selector=>w.document.querySelector(selector),click=selector=>q(selector).click(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const state=()=>JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0].reviewStudio;
const persist=()=>w.dispatchEvent(new w.Event('blur'));
const event=(type,x,y,extra={})=>q('#review-studio canvas').dispatchEvent(new w.MouseEvent(type,{bubbles:true,clientX:64+x,clientY:100+y,...extra}));
function tool(name){const group={line:'trend',ray:'trend',extended:'trend',horizontal:'levels',horizontalRay:'levels',vertical:'levels',cross:'levels',fib:'fib',fibExtension:'fib',rect:'shapes',ellipse:'shapes',brush:'shapes'}[name];if(group){click('[data-menu='+group+']');assert.equal(q('.rv-tool-menu').hidden,false)}click('[data-tool='+name+']')}
function draw(name,points=[[240,180],[500,280],[600,150]]){tool(name);const count=w.CoinlogReviewGeometry.required(name);for(const [x,y] of points.slice(0,count)){event('pointerdown',x,y);event('pointerup',x,y)}persist()}
const approx=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const change=(input,value)=>{if(input.type==='checkbox')input.checked=value;else input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}));input.dispatchEvent(new w.Event('change',{bubbles:true}))};
let plotWidth=1166,plotHeight=750;
w.ResizeObserver=class{constructor(cb){w.reviewResize=cb}observe(){}disconnect(){}};
w.HTMLElement.prototype.getBoundingClientRect=function(){
 const box={left:64,top:100,width:plotWidth,height:plotHeight,right:64+plotWidth,bottom:100+plotHeight};
 if(this.id==='review-studio')return {left:0,top:0,width:1500,height:900,right:1500,bottom:900};
 if(this.classList.contains('rv-favorites')){const count=this.querySelectorAll('[data-tool]').length,left=64+(parseFloat(this.style.left)||16),top=100+(parseFloat(this.style.top)||40),width=Math.min(plotWidth-16,25+count*34);return {left,top,width,height:40,right:left+width,bottom:top+40}}
 if(this.hasAttribute('data-color-open'))return {left:140,top:55,width:38,height:27,right:178,bottom:82};
 return box;
};
const favorite=name=>q('[data-menu-group=favorites] [data-favorite='+name+']');
(async()=>{
 // Retain existing recent settings and colored drawings without forcing white/1px.
 const G=w.CoinlogReviewGeometry;let currentTransform;const geometry=G.geometry;G.geometry=(d,t)=>{currentTransform=t;return geometry(d,t)};
 const legacy=JSON.parse(JSON.stringify(G.make('horizontal',[{t:Date.parse('2026-11-18T08:00:00Z'),p:103}],{color:'#f5c76b',width:4,tf:'15m',src:'okx'})));w.seedReview({version:5,tf:'15m',src:'okx',color:'#f5c76b',width:2,drawings:[legacy],note:'보관할 메모'});
 w.localStorage.setItem('coinReviewFavoriteTools',JSON.stringify(['nonsense','horizontal','horizontal']));w.openReview('tools');await pause(100);assert.equal(q('input[aria-label="작도 색상"]').value,'#f5c76b');assert.equal(q('[data-width]').value,'2');assert.equal(w.document.querySelectorAll('.rv-favorites [data-tool]').length,1);
 draw('horizontal',[[160,250]]);assert.equal(state().drawings.at(-1).color,'#f5c76b');assert.equal(state().drawings.at(-1).width,4);assert.deepEqual(state().drawings[0],legacy);assert.equal(state().note,'보관할 메모');
 click('[data-act=properties]');assert(!q('[data-prop-apply]'));const f=name=>q('[data-prop='+name+']');const width=f('width');width.focus();change(width,'3');persist();assert.equal(state().drawings.at(-1).width,3);assert.equal(q('[data-prop=width]'),width);assert.equal(w.document.activeElement,width,'valid edits keep focus');
 change(f('dash'),'dotted');persist();assert.equal(state().drawings.at(-1).dash,'dotted');click('[data-color-open=properties]');click('[data-swatch="#2962ff"]');persist();assert.equal(state().drawings.at(-1).color,'#2962ff','swatches apply immediately');
 click('[data-color-open=properties]');change(q('[data-palette-opacity]'),'47');persist();assert.equal(state().drawings.at(-1).opacity,.47);change(q('[data-palette-hex]'),'#abcdef');persist();assert.equal(state().drawings.at(-1).color,'#abcdef');click('[data-act=color-close]');
 const price=q('[data-anchor-price=a]');price.focus();const beforePrice=state().drawings.at(-1).a.p;for(const value of ['99','99.2','99.25'])change(price,value);persist();assert.equal(state().drawings.at(-1).a.p,99.25);assert.equal(w.document.activeElement,price);assert.equal(q('[data-anchor-price=a]'),price);
 change(price,'');persist();assert.equal(state().drawings.at(-1).a.p,99.25,'incomplete input keeps the last valid drawing');assert(q('[data-prop-message]').textContent.includes('모두 입력'));change(price,'99.5');persist();
 click('[data-act=properties-close]');click('[data-act=undo]');persist();assert.equal(state().drawings.at(-1).a.p,beforePrice,'typing a coordinate is one undo gesture');click('[data-act=redo]');persist();assert.equal(state().drawings.at(-1).a.p,99.5);
 await pause(60);tool('select');const lineY=currentTransform.y(99.5);event('pointerdown',160,lineY);event('pointerup',160,lineY);click('[data-act=properties]');change(f('locked'),true);persist();assert(state().drawings.at(-1).locked);assert(q('[data-prop-fields]').disabled);const locked=state().drawings.at(-1);change(f('width'),'4');persist();assert.deepEqual(state().drawings.at(-1),locked);change(f('locked'),false);persist();assert(!q('[data-prop-fields]').disabled);
 // Starring keeps the picker open and does not activate a tool or alter drawings.
 const beforeFavorites=state().drawings;click('[data-menu=trend]');click('[data-menu-group=trend] [data-favorite=line]');assert(!q('.rv-tool-menu').hidden);assert.equal(q('[data-menu-group=trend] [data-favorite=line]').getAttribute('aria-checked'),'true');assert.equal(w.document.querySelectorAll('.rv-favorites [data-tool=line]').length,1);assert(!q('.rv-favorites').hidden);persist();assert.deepEqual(state().drawings,beforeFavorites);
 click('[data-menu=favorites]');for(const name of ['arrow','fib','channel','text'])favorite(name).click();assert.equal(w.document.querySelectorAll('.rv-favorites [data-tool]').length,6);assert(!q('.rv-tool-menu').hidden);assert.deepEqual(JSON.parse(w.localStorage.getItem('coinReviewFavoriteTools')),['horizontal','line','arrow','fib','channel','text']);
 favorite('line').click();assert(!q('.rv-favorites [data-tool=line]'));assert.equal(q('[data-menu-group=trend] [data-favorite=line]').textContent,'☆');favorite('line').click();assert.equal(w.document.querySelectorAll('.rv-favorites [data-tool=line]').length,1);
 click('.rv-favorites [data-tool=arrow]');assert(q('.rv-tool-menu').hidden);assert(q('.rv-favorites [data-tool=arrow]').classList.contains('active'));event('pointerdown',300,190);event('pointerup',300,190);event('pointerdown',520,240);event('pointerup',520,240);persist();assert.equal(state().drawings.at(-1).tool,'arrow');
 const drawings=state().drawings,bar=q('.rv-favorites'),drag=q('[data-favorites-drag]'),r=bar.getBoundingClientRect();drag.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,clientX:r.left+8,clientY:r.top+8}));w.document.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,cancelable:true,clientX:64+240+8,clientY:100+160+8}));w.document.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true}));assert.equal(parseFloat(bar.style.left),240);assert.equal(parseFloat(bar.style.top),160);assert(w.localStorage.getItem('coinReviewFavoritesPosition'));persist();assert.deepEqual(state().drawings,drawings);
 plotWidth=330;plotHeight=250;w.reviewResize();const small=bar.getBoundingClientRect();assert(small.left>=72);assert(small.right<=64+330-8);assert(small.top>=108&&small.bottom<=100+250-8);
 click('[data-act=close-only]');w.openReview('tools');await pause(100);assert.equal(w.document.querySelectorAll('.rv-favorites [data-tool]').length,6);assert.deepEqual(state().drawings,drawings);assert(q('.rv-favorites').style.left);
 q('[data-tf]').value='5m';q('[data-tf]').dispatchEvent(new w.Event('change'));await pause(100);assert.equal(w.document.querySelectorAll('.rv-favorites [data-tool]').length,6);assert(!q('.rv-favorites').hidden);
 click('[data-menu=favorites]');for(const button of [...w.document.querySelectorAll('[data-menu-group=favorites] [data-favorite][aria-checked=true]')])button.click();assert(q('.rv-favorites').hidden);assert.deepEqual(JSON.parse(w.localStorage.getItem('coinReviewFavoriteTools')),[]);
 assert.deepEqual(errors,[]);click('[data-act=close-only]');dom.window.close();console.log('PASS live settings/favorites: retained recent settings without rewriting old objects, immediate style/opacity/hex/coordinates, stable focus, invalid-input protection, grouped undo and locking, per-tool stars, picker stays open, deduplicated persistent favorites, direct drawing, draggable/responsive retained bar and remove-all');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
