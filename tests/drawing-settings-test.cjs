'use strict';
// This suite tests editing/persistence; annotated image saving is covered in review-screenshot-test.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{createCanvas}=require('@napi-rs/canvas');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://drawing-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];w.addEventListener('error',event=>errors.push(event.message));
w.HTMLCanvasElement.prototype.getContext=function(){this._canvas=createCanvas(1166,750);return this._canvas.getContext('2d')};
w.HTMLCanvasElement.prototype.setPointerCapture=()=>{};w.HTMLElement.prototype.getBoundingClientRect=()=>({width:1166,height:750,left:64,top:100});w.matchMedia=()=>({matches:false});w.ResizeObserver=class{observe(){}disconnect(){}};
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
w.AbortSignal.timeout=()=>new w.AbortController().signal;w.AbortSignal.any=signals=>signals[0];w.localStorage.setItem('coinReviewMagnet','off');w.prompt=()=>{throw Error('unsupported prompt')};
w.fetch=async raw=>{if(String(raw).startsWith('/okx/'))return {ok:true,json:async()=>({connected:false})};const url=new URL(raw),iv=url.searchParams.get('bar')==='5m'?300000:900000,end=+url.searchParams.get('after');return {ok:true,json:async()=>({code:'0',data:Array.from({length:100},(_,i)=>{const t=Math.floor(end/iv)*iv-(i+1)*iv,base=100+Math.sin(t/iv*.2)*2;return [t,base,base+1,base-.8,base+.3,100+i]})})}};
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+`
 idbGet=async()=>null;idbSet=async()=>true;scheduleAutoSync=()=>{};
 trades=[{id:'tools',symbol:'BTC',dir:'long',entry:100,exit:101,stop:98,pnl:1,date:'2026-11-18T08:00:00Z',tf:'15m',setup:[],emo:[],mistake:[],thesis:'',lesson:''}];save();window.normalizeTest=normalizeState;window.seedDrawings=drawings=>{trades[0].reviewStudio={version:2,tf:'15m',src:'okx',drawings,note:'기존 복기 메모'};save()};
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
 const G=w.CoinlogReviewGeometry;
 // Existing 0.3.0 objects have no scope: analytical drawings migrate by type without copies.
 const a={t:Date.parse('2026-11-18T05:00:00Z')+.125,p:100},b={t:Date.parse('2026-11-18T08:00:00Z')+.125,p:101};
 const legacy=[G.make('line',[a,b],{tf:'15m',src:'okx',color:'#aabbcc'}),G.make('arrow',[a,b],{tf:'15m',src:'okx'}),G.make('text',[a],{tf:'15m',src:'okx',text:'기존 설명'})];
 w.seedDrawings(legacy);w.openReview('tools');await pause(100);
 assert(q('.rv-annotation-tools [data-tool=arrow]'));assert.equal(q('.rv-annotation-tools [data-tool=arrow]').closest('[role=toolbar]').className,'rv-annotation-tools');
 const rendered=[],geometry=G.geometry;G.geometry=(d,t)=>{rendered.push(G.kind(d));return geometry(d,t)};
 // Observe render calls to prove actual filtering, rather than only retaining records in storage.
 rendered.length=0;
 const savedBefore=state();q('[data-tf]').value='5m';q('[data-tf]').dispatchEvent(new w.Event('change'));await pause(100);persist();
 assert.equal(state().drawings.length,3);assert.deepEqual(state().drawings,savedBefore.drawings);assert(G.onMarket(state().drawings[0],'5m','okx'));assert(!G.onMarket(state().drawings[1],'5m','okx'));assert(rendered.includes('line'));assert(!rendered.includes('arrow'));assert(!rendered.includes('text'));
 click('[data-act=close-only]');w.openReview('tools');await pause(100);assert.equal(state().tf,'5m');assert.equal(state().drawings.length,3);
 // A newly drawn channel is editable by one click, without changing Canvas dimensions or dragging it.
 draw('channel');let channel=state().drawings.at(-1);tool('select');event('pointerdown',370,230);event('pointerup',370,230);assert(!q('.rv-quick').hidden);assert(q('.rv-properties').hidden);click('[data-act=properties]');
 assert.equal(q('.rv-properties').hidden,false);assert(q('[data-prop-title]').textContent.includes('평행 채널'));assert.equal(q('[data-prop-extensions]').hidden,false);
 const apply=()=>{q('.rv-properties form').requestSubmit();persist()};const field=name=>q('[data-prop='+name+']');
 field('color').value='#ff4466';field('width').value='4';field('dash').value='dashed';field('extendLeft').checked=true;field('extendRight').checked=true;field('midline').checked=false;field('fill').value='18';apply();
 channel=state().drawings.at(-1);assert.equal(channel.color,'#ff4466');assert.equal(channel.width,4);assert.equal(channel.dash,'dashed');assert(channel.extendLeft&&channel.extendRight);assert.equal(channel.midline,false);assert.equal(channel.fill,.18);
 const originalTime=channel.a.t;apply();assert.equal(state().drawings.at(-1).a.t,originalTime,'unchanged time fields retain exact sub-ms anchors');
 const valid=JSON.stringify(state().drawings.at(-1));q('[data-anchor-time=b]').value=q('[data-anchor-time=a]').value;apply();assert.equal(JSON.stringify(state().drawings.at(-1)),valid);assert(q('[data-prop-message]').textContent.includes('서로 다른 시간'));
 click('[data-act=properties-close]');click('[data-act=properties]');q('[data-anchor-price=a]').value='99.25';q('[data-anchor-time=a]').value='2026-11-18T13:00:00.000';apply();assert.equal(state().drawings.at(-1).a.p,99.25);assert.equal(state().drawings.at(-1).a.t,Date.parse('2026-11-18T04:00:00Z'));
 // Locking blocks property edits and bulk operations until explicitly unlocked.
 field('locked').checked=true;apply();assert(q('[data-prop-fields]').disabled);const locked=JSON.stringify(state().drawings.at(-1));field('color').value='#000000';apply();assert.equal(JSON.stringify(state().drawings.at(-1)),locked);field('locked').checked=false;apply();assert(!q('[data-prop-fields]').disabled);
 click('[data-act=lock-all]');assert(q('[data-prop-fields]').disabled);click('[data-act=lock-all]');
 // Scope can isolate an analytical drawing to the current timeframe and survive undo/reopen.
 field('scope').value='timeframe';apply();assert.equal(state().drawings.at(-1).scope,'timeframe');assert.equal(state().drawings.at(-1).tf,'5m');
 click('[data-act=undo]');persist();assert.equal(state().drawings.at(-1).scope,'all');click('[data-act=redo]');persist();assert.equal(state().drawings.at(-1).scope,'timeframe');
 q('[data-tf]').value='15m';q('[data-tf]').dispatchEvent(new w.Event('change'));await pause(100);assert(q('.rv-properties').hidden);persist();assert(!G.onMarket(state().drawings.at(-1),'15m','okx'));
 // Fibonacci settings, annotations, and the review note remain separate.
 draw('fib');click('[data-act=properties]');const ratios=[0,.5,1,1.618];w.document.querySelectorAll('[data-fib-row]').forEach((row,i)=>{row.querySelector('[data-level-enabled]').checked=i<ratios.length;if(i<ratios.length)row.querySelector('[data-level-value]').value=String(ratios[i])});q('[data-fib=reverse]').checked=true;q('[data-fib=showPrices]').checked=false;q('[data-fib=showLevels]').checked=false;q('[data-fib=extend]').value='both';q('.rv-fib-dialog form').requestSubmit();click('[data-fib-cancel]');persist();
 const fib=state().drawings.at(-1);assert.deepEqual(fib.levels,[0,.5,1,1.618]);assert(fib.reverse&&fib.extendLeft);assert.equal(fib.showLabels,false);
 click('[data-act=fib-levels]');q('[data-level-value]').value='';q('.rv-fib-dialog form').requestSubmit();persist();assert.deepEqual(state().drawings.at(-1),fib);assert(q('[data-fib-error]').textContent);click('[data-fib-cancel]');
 tool('text');event('pointerdown',180,130);event('pointerup',180,130);q('.rv-text-editor textarea').value='화살표로 설명';q('.rv-inline-text-editor').requestSubmit();await flush();persist();click('[data-act=properties]');field('text').value='<script>설명</script>';field('fontSize').value='24';field('scope').value='all';apply();
 assert.equal(state().drawings.at(-1).text,'<script>설명</script>');assert.equal(state().drawings.at(-1).fontSize,24);assert.equal(state().drawings.at(-1).scope,'all');assert.equal(state().note,'기존 복기 메모');assert(!q('.rv-properties script'));
 const allBefore=state().drawings;click('[data-act=close-only]');w.openReview('tools');await pause(100);persist();assert.deepEqual(state().drawings,allBefore);assert.equal(q('.rv-note textarea').value,'기존 복기 메모');
 // Clearing the current chart includes shared drawings while preserving other-timeframe objects.
 click('[data-act=clear]');persist();assert.equal(state().drawings.length,1);assert.equal(state().drawings[0].tool,'channel');click('[data-act=undo]');persist();assert.deepEqual(state().drawings,allBefore);
 assert.deepEqual(errors,[]);click('[data-act=close-only]');dom.window.close();
 console.log('PASS drawing settings: direct arrow, legacy timeframe migration, per-object scope, single-click toolbar, channel extensions/midline/fill, coordinates in Korea time, exact anchor retention, invalid-input rollback, lock/undo/redo, Fibonacci options, safe text/font size, review-note separation, close/reopen and shared clearing');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
