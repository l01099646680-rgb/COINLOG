'use strict';
// This suite tests editing/persistence; annotated image saving is covered in review-screenshot-test.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const html=fs.readFileSync('coinlog.html','utf8');
const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://coinlog-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[],tasks=new Map();let clock=0,seq=0,paints=0,hidden=false,requests=0,sparse=false,sparseTime=0;
w.addEventListener('error',e=>errors.push(e.message));
Object.defineProperty(w.document,'hidden',{get:()=>hidden});
Object.defineProperty(w.performance,'now',{value:()=>clock});
w.setInterval=()=>0;
w.setTimeout=(fn,delay=0)=>{const id=++seq;tasks.set(id,{due:clock+Math.max(0,delay),fn});return id};
w.clearTimeout=id=>tasks.delete(id);
w.requestAnimationFrame=fn=>{const id=++seq,due=(Math.floor(clock/(1000/240))+1)*(1000/240);tasks.set(id,{due,fn:()=>fn(clock)});return id};
w.cancelAnimationFrame=id=>tasks.delete(id);
function advance(end){let guard=0;while(true){const next=[...tasks].filter(([,v])=>v.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;if(++guard>10000)throw Error('Timer loop');tasks.delete(next[0]);clock=next[1].due;next[1].fn()}clock=end}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
w.HTMLElement.prototype.getBoundingClientRect=()=>({width:3500,height:1900,left:64,top:100});
w.HTMLCanvasElement.prototype.setPointerCapture=()=>{};
w.HTMLCanvasElement.prototype.getContext=function(){return new Proxy({fillRect(x,y){if(x===0&&y===0)paints++}},{get:(target,key)=>key in target?target[key]:(()=>{}),set:(target,key,value)=>{target[key]=value;return true}})};
w.ResizeObserver=class{observe(){}disconnect(){}};
w.confirm=()=>true;
w.AbortSignal.timeout=()=>new w.AbortController().signal;
w.AbortSignal.any=signals=>signals[0];
w.fetch=async raw=>{if(String(raw).includes('/okx/'))return {ok:true,json:async()=>({connected:false})};requests++;const u=new URL(raw),iv=900000,end=Number(u.searchParams.get('after'));let rows;if(sparse)rows=[[sparseTime+=iv,100,102,99,101,1]];else rows=Array.from({length:100},(_,i)=>[Math.floor(end/iv)*iv-(i+1)*iv,100,102,99,101,1]);return {ok:true,json:async()=>({code:'0',data:rows})}};
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
w.eval(scripts+`
 idbGet=async()=>window.cachedBars?{bars:window.cachedBars}:null;
 idbSet=async(key,value)=>{window.lastCache=value;return true};
 scheduleAutoSync=()=>{};
 window.pollTest=()=>pollOkx();
 window.setStatusTest=data=>{okxRequest=async()=>({ok:true,json:async()=>data})};
 window.countMergesTest=()=>{const original=mergeOkxTrades;window.merges=0;mergeOkxTrades=(...args)=>{window.merges++;return original(...args)}};
 window.mergeTest=rows=>mergeOkxTrades(rows);
 window.setTradesTest=rows=>{trades=rows};
`+fs.readFileSync('review-geometry.js','utf8')+fs.readFileSync('review-fib.js','utf8')+fs.readFileSync('review.js','utf8'));
const entry=Date.parse('2026-11-16T08:00:00Z'),iv=900000;
const trade={id:'perf',symbol:'BTC',dir:'long',date:new Date(entry).toISOString(),entry:100,exit:101,stop:99,pnl:1,tf:'15m',setup:[],emo:[],mistake:[],thesis:'',lesson:''};
function move(x){w.document.querySelector('#review-studio canvas').dispatchEvent(new w.MouseEvent('pointermove',{clientX:64+x,clientY:300}))}
function close(){w.document.querySelector('[data-act=close-only]').click()}
(async()=>{
 await flush();
 // A large warm cache stays bounded even on a high resolution display.
 w.cachedBars=Array.from({length:15000},(_,i)=>({t:entry+(i-7500)*iv,o:100,h:102,l:99,c:101,v:1}));
 w.setTradesTest([structuredClone(trade)]);w.openReview('perf');await flush();advance(20);
 assert(w.lastCache.bars.length<=6000,'large candle caches must be trimmed');
 const canvas=w.document.querySelector('#review-studio canvas');
 assert(canvas.width*canvas.height<=4005000,'large displays must have a bounded backing canvas');
 // A 240 Hz stream of pointer events must not repaint the full chart 240 times.
 const before=paints,start=clock;
 for(let n=0;n<240;n++){advance(start+n*(1000/240));move(100+n%100)}
 advance(start+1000);assert(paints-before<=31,`excessive redraws: ${paints-before}`);assert(paints-before>=15);
 hidden=true;w.document.dispatchEvent(new w.Event('visibilitychange'));const paused=paints;
 for(let n=0;n<100;n++){move(200+n);advance(clock+5)}
 assert.equal(paints,paused,'hidden charts must stop painting');
 hidden=false;w.document.dispatchEvent(new w.Event('visibilitychange'));advance(clock+60);assert(paints>paused);
 close();const closed=paints;advance(clock+2000);await flush();assert.equal(paints,closed,'closed charts must release scheduled paints');
 // Unchanged OKX histories should need linear identity lookups, not N squared.
 const count=5000;let identityReads=0;
 const existing=Array.from({length:count},(_,i)=>({...trade,id:'okx_'+i,source:'okx',okxHash:'same'}));
 const incoming=existing.map(record=>({...record,get id(){identityReads++;return record.id}}));
 w.setTradesTest(existing);const result=w.mergeTest(incoming);assert.equal(result.added,0);assert.equal(result.updated,0);
 assert(identityReads<count*10,`quadratic history comparison: ${identityReads} identity reads`);
 // Exact aliases may convert a manual record to OKX; it must then leave the
 // manual duplicate candidates before another position in the same batch.
 const manual={...trade,id:'manual',okxId:'okx_alias',okxHash:'old',thesis:'keep my notes'};
 w.setTradesTest([manual]);
 const aliasResult=w.mergeTest([{...trade,id:'okx_alias',source:'okx',okxHash:'new'},{...trade,id:'okx_second',source:'okx',okxHash:'second'}]);
 assert.equal(aliasResult.updated,1);assert.equal(aliasResult.added,1);
 assert.equal(JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0].thesis,'keep my notes');
 w.setTradesTest([{...trade,id:'manual_only'}]);
 const duplicateResult=w.mergeTest([{...trade,id:'okx_duplicate',source:'okx',okxHash:'new'}]);
 assert.equal(duplicateResult.added,0);assert.equal(duplicateResult.possibleDuplicates,1);
 // Repeated status polls for one completed sync must apply the history once.
 w.countMergesTest();w.document.getElementById('okx-auto').checked=true;
 const status={connected:true,saved:true,trades:[],lastSync:'2026-11-17T00:00:00Z'};
 w.setStatusTest(status);await w.pollTest();await w.pollTest();assert.equal(w.merges,1);
 w.setStatusTest({...status,lastSync:'2026-11-17T00:01:00Z'});await w.pollTest();assert.equal(w.merges,2);
 hidden=true;await w.pollTest();assert.equal(w.merges,2);hidden=false;
 // Sparse/unexpected API data cannot start an unbounded automatic fetch chain.
 w.cachedBars=null;w.setTradesTest([structuredClone(trade)]);sparse=true;sparseTime=entry-100000*iv;
 const requestStart=requests;w.openReview('perf');await flush();
 for(let n=0;n<45;n++){advance(clock+350);await flush()}
 assert.equal(requests-requestStart,33,'one initial load plus at most 32 automatic pages');
 assert(w.document.querySelector('[data-status]').textContent.includes('추가 조회를 잠시 멈췄어요'));
 close();const finalRequests=requests;advance(clock+5000);await flush();assert.equal(requests,finalRequests);
 assert.deepEqual(errors,[]);
 // Electron must enter software rendering before app startup, retaining sandboxing.
 const calls=[],app={disableHardwareAcceleration:()=>calls.push('software'),requestSingleInstanceLock:()=>true,on:()=>{},whenReady:()=>{calls.push('ready');return {then:()=>{}}}};
 vm.runInNewContext(fs.readFileSync('desktop/main.cjs','utf8'),{require:id=>id==='electron'?{app}:id==='./okx.cjs'?{OkxService:class{}}:id==='./updater.cjs'?{UpdateService:class{}}:require(id),__dirname:process.cwd()+'/desktop'});
 assert.deepEqual(calls,['software','ready']);
 assert.equal(JSON.parse(fs.readFileSync('package.json')).name,'coinlog-review');
 console.log(`PASS performance: 240 Hz input capped, bounded 4M-pixel canvas and 6000 bars, hidden/closed cleanup, ${identityReads} lookups for ${count} OKX records, unchanged-poll deduplication, bounded pagination, software startup`);
 dom.window.close();
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
