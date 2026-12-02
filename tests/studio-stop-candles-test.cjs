'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const app=process.env.COINLOG_APP_DIR||path.join(__dirname,'..'),html=fs.readFileSync(path.join(app,fs.existsSync(path.join(app,'index.html'))?'index.html':'coinlog.html'),'utf8');
const entry=Date.parse('2026-11-20T00:00:00Z'),iv=900000;
const bars=Array.from({length:600},(_,i)=>({t:entry+i*iv,o:100+i/100,c:100.3+i/100,h:101+i/100,l:99+i/100,v:100+i}));
const fixture={id:'stop-fixture',symbol:'BTC',dir:'long',date:new Date(entry+300*iv).toISOString(),entry:105,exit:101,stop:100,pnl:-3,tf:'15m',setup:[],emo:[],mistake:[],lesson:'기존 거래 메모',reviewStudio:{note:'작업실 메모',drawings:[{id:'keep-line',tool:'line',a:{t:entry,p:100},b:{t:entry+iv,p:101},src:'okx',tf:'15m'}]}};
function harness(record=fixture){
 const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://stop-candles-test.invalid/app/',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,errors=[],requests=[],labels=[];
 Object.defineProperty(w,'crypto',{value:webcrypto});w.indexedDB=new IDBFactory();w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.ResizeObserver=class{observe(){}disconnect(){}};
 w.AbortSignal.timeout=()=>new w.AbortController().signal;w.AbortSignal.any=signals=>signals[0];
 w.setTimeout=()=>1;w.clearTimeout=()=>{};w.setInterval=()=>1;w.clearInterval=()=>{};w.requestAnimationFrame=()=>1;w.cancelAnimationFrame=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 const context=new Proxy({measureText:text=>({width:String(text).length*7}),fillText:text=>labels.push(text)},{get:(o,k)=>k in o?o[k]:()=>{}});w.HTMLCanvasElement.prototype.getContext=()=>context;
 w.HTMLElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:700});w.HTMLCanvasElement.prototype.setPointerCapture=()=>{};w.HTMLCanvasElement.prototype.hasPointerCapture=()=>false;
 w.addEventListener('error',e=>errors.push(e.message));w.fetch=async raw=>{const u=new URL(raw);requests.push(u);const end=Number(u.searchParams.get('after'));return {ok:true,json:async()=>({code:'0',data:bars.filter(b=>b.t<end).slice(-100).map(b=>[b.t,b.o,b.h,b.l,b.c,b.v])})}};
 w.localStorage.setItem('coinReviewLog_v1',JSON.stringify([record]));
 const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
 const review=fs.readFileSync(path.join(app,'review.js'),'utf8').replace(/\}\)\(\);\s*$/, 'window.TestStudio=Studio;window.studio=()=>active;})();');
 w.eval(main+'\n'+fs.readFileSync(path.join(app,'review-geometry.js'),'utf8')+'\n'+fs.readFileSync(path.join(app,'review-fib.js'),'utf8')+'\n'+review+'\nwindow.testApi={records:()=>trades,save,idbGet,idbSet,editTrade};');
 const original=w.TestStudio.prototype.load;w.TestStudio.prototype.load=async function(){this.bars=structuredClone(bars);this.home();this.indicators();this.render()};w.openReview(record.id);w.TestStudio.prototype.load=original;
 const studio=w.studio();return {w,dom,studio,requests,labels,errors,api:w.testApi,by:id=>w.document.getElementById(id)};
}
(async()=>{
 const h=harness(),s=h.studio;try{
  const drawings=JSON.stringify(s.drawings),note=s.note,tradeNotes=h.api.records()[0].lesson;
  s.q('[data-act=set-stop]').click();assert(s.q('.rv-stop-dialog').open);s.q('[data-act=stop-use-exit]').click();assert.equal(s.q('[data-stop-price]').value,'101');assert.equal(h.api.records()[0].stop,100,'shortcut is a draft until confirmed');
  s.q('.rv-stop-dialog form').dispatchEvent(new h.w.Event('submit',{cancelable:true,bubbles:true}));assert.equal(h.api.records()[0].stop,101);assert.equal(h.api.records()[0].r,-1);assert(!s.q('.rv-stop-dialog').open);assert.equal(JSON.parse(h.w.localStorage.getItem('coinReviewLog_v1'))[0].stop,101);
  h.labels.length=0;s.render();assert(h.labels.some(t=>String(t).includes('손절 · 청산 101')),'identical price labels combine');
  s.openStopDialog();s.q('[data-stop-price]').value='110';assert(s.validateStopInput().includes('낮아야'));assert.equal(s.saveStop(),false);assert.equal(h.api.records()[0].stop,101);s.closeStopDialog();
  s.openStopDialog();s.q('[data-stop-price]').value='99';s.q('[data-act=stop-cancel]').click();assert.equal(h.api.records()[0].stop,101);
  s.openStopDialog();s.pickStop();await s.down({clientX:450,clientY:s.y(103.5),pointerId:1,button:0});assert(!s.pickingStop);assert(s.q('.rv-stop-dialog').open);assert(Math.abs(Number(s.q('[data-stop-price]').value)-103.5)<1e-8);s.closeStopDialog();
  s.openStopDialog();s.pickStop();s.key({key:'Escape',target:s.canvas,preventDefault(){}});assert(!s.pickingStop);
  s.openStopDialog();s.q('[data-stop-price]').value='99';const oldSet=h.w.Storage.prototype.setItem;h.w.Storage.prototype.setItem=function(key,value){if(key==='coinReviewLog_v1')throw Error('full');return oldSet.call(this,key,value)};assert.equal(s.saveStop(),false);assert.equal(h.api.records()[0].stop,101);assert.equal(JSON.parse(h.w.localStorage.getItem('coinReviewLog_v1'))[0].stop,101);h.w.Storage.prototype.setItem=oldSet;s.closeStopDialog();
  s.openStopDialog();h.api.records()[0].stop=102;assert.equal(s.saveStop(),false);assert(s.q('[data-stop-error]').textContent.includes('다른 곳'));s.closeStopDialog();
  s.openStopDialog();s.q('[data-act=stop-clear]').click();assert(s.saveStop());assert.equal(h.api.records()[0].stop,null);assert.equal(h.api.records()[0].r,null);
  assert.equal(JSON.stringify(s.drawings),drawings);assert.equal(s.note,note);assert.equal(h.api.records()[0].lesson,tradeNotes);
  h.api.editTrade(fixture.id);h.by('f-exit').value='100.125';h.by('stop-use-exit').click();assert.equal(h.by('f-stop').value,'100.125');assert.equal(h.api.records()[0].stop,null,'form shortcut does not save trade');
  h.by('f-exit').value='';h.by('stop-use-exit').click();assert.equal(h.by('f-stop').value,'100.125','missing exit does not clear stop');
  assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close()}
 const short=harness({...fixture,dir:'short',entry:100,exit:104,stop:106});try{short.studio.openStopDialog();short.studio.action('stop-use-exit');assert(short.studio.saveStop());assert.equal(short.api.records()[0].r,-1)}finally{short.dom.window.close()}
 const c=harness(),sc=c.studio;try{
  sc.bars=[{...bars[0],c:100},{...bars[1],o:104,c:110,h:111},{...bars[2],c:99},{...bars[3],c:99}];sc.indicators();
  sc.showCandleInfo(bars[1].t);assert.equal(sc.q('[data-bar-change]').textContent,'+10 (+10.00%)');assert(sc.q('[data-bar-change]').classList.contains('rv-up'));
  sc.showCandleInfo(bars[2].t);assert.equal(sc.q('[data-bar-change]').textContent,'-11 (-10.00%)');assert(sc.q('[data-bar-change]').classList.contains('rv-down'));
  sc.showCandleInfo(bars[3].t);assert.equal(sc.q('[data-bar-change]').textContent,'0 (0.00%)');sc.showCandleInfo(bars[0].t);assert.equal(sc.q('[data-bar-change]').textContent,'변화 —');
  sc.bars=[bars[0],bars[100]];sc.showCandleInfo(bars[50].t);assert(sc.q('.rv-info').textContent.includes('데이터가 없어요'));sc.showCandleInfo(bars[100].t);assert.equal(sc.q('[data-bar-change]').textContent,'변화 —');
 }finally{c.dom.window.close()}
 const g=harness(),sg=g.studio;try{
  const before=JSON.stringify(g.api.records()),fragments=[...bars.slice(0,100),...bars.slice(500)];
  sg.view={start:bars[10].t,end:bars[590].t,auto:true};await g.api.idbSet(sg.cacheKey(),{bars:fragments});sg.bars=[];
  const loader=sg.load.bind(sg);let pending;sg.load=(...args)=>(pending=loader(...args));await sg.load(true);assert(sg.visibleGaps().length>0,'reproduce stale cache with internal hole');
  sg.pageEnds={older:true,newer:true};let pages=0;
  while(sg.visibleGaps().some(g=>!sg.gapChecks.has(g.key))&&pages++<10){sg.maybePage();await pending}
  assert.equal(sg.visibleGaps().length,0);assert.equal(sg.bars.length,600);assert(pages>=3&&pages<=5);assert.equal(new Set(sg.bars.map(b=>b.t)).size,600);assert.equal((await g.api.idbGet(sg.cacheKey())).bars.length,600);assert.equal(JSON.stringify(g.api.records()),before,'paging cannot edit review records');
  sg.bars=fragments;sg.indicators();assert.equal(sg.rsi[100],null);assert.equal(sg.mas[0][100],null,'indicators cannot bridge unknown data');sg.gapChecks.clear();g.w.fetch=async()=>({ok:true,json:async()=>({code:'0',data:[]})});const gap=sg.visibleGaps()[0];await sg.load(false,'gap',gap);assert.equal(sg.gapChecks.get(gap.key),'empty');assert.equal(sg.bars.length,200,'no synthetic candles');
  sg.render();assert(!sg.q('[data-act=repair-gaps]').hidden);let called=0;sg.load=async()=>called++;sg.maybePage();assert.equal(called,0,'no repeated requests for unavailable gap');sg.action('repair-gaps');assert.equal(called,1);
  sg.load=loader;sg.gapChecks.clear();g.w.fetch=async()=>{throw Error('offline')};await sg.load(false,'gap',gap);assert.equal(sg.gapChecks.get(gap.key),'error');assert(!sg.busy);
  let release;g.w.fetch=()=>new Promise(resolve=>{release=resolve});const inFlight=sg.load(false,'gap',gap);sg.abort.abort();sg.bars=[bars[0]];release({ok:true,json:async()=>({code:'0',data:bars.slice(100,200).map(b=>[b.t,b.o,b.h,b.l,b.c,b.v])})});await inFlight;assert.equal(sg.bars.length,1,'stale market response ignored');
  sg.tf='1M';sg.bars=['2026-01-31T16:00:00Z','2026-02-28T16:00:00Z','2026-03-31T16:00:00Z'].map(t=>({...bars[0],t:Date.parse(t)}));sg.view={start:sg.bars[0].t,end:sg.bars.at(-1).t};assert.equal(sg.visibleGaps().length,0,'calendar month boundaries');
  assert.deepEqual(g.errors,[]);
 }finally{g.dom.window.close()}
 console.log('PASS studio stops and candles: long/short copy, save/cancel/pick/clear, same-price labels, storage failure rollback, concurrent edit guard, notes/drawings preservation, candle percent, cache gap pagination, unavailable/error gaps, aborts, month boundaries');
})().catch(error=>{console.error(error);process.exitCode=1});
