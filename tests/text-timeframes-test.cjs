'use strict';
const assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas'),createHarness=require('./review-inline-harness.cjs');
const frames=['1m','5m','15m','30m','1H','4H','1D','1W','1M'],labels=['1분','5분','15분','30분','1시간','4시간','일봉','주봉','월봉'];
const durations=[60000,300000,900000,1800000,3600000,14400000,86400000,604800000,2592000000],binance=['1m','5m','15m','30m','1h','4h','1d','1w','1M'];
(async()=>{
 const h=await createHarness(),{w,q,click,pointer,flush,until,open,persist,state,api}=h,requests=[];
 try{
  const shift=w.eval('shiftChartTime'),G=w.CoinlogReviewGeometry;
  // Calendar months keep exchange-local midnight even when the UTC timestamp is in the preceding month.
  assert.equal(new Date(shift(Date.parse('2024-01-31T16:00:00Z'),'1M',1,'okx')).toISOString(),'2024-02-29T16:00:00.000Z');
  assert.equal(new Date(shift(Date.parse('2025-01-31T16:00:00Z'),'1M',1,'okx')).toISOString(),'2025-02-28T16:00:00.000Z');
  assert.equal(new Date(shift(Date.parse('2024-02-01T00:00:00Z'),'1M',1,'binance')).toISOString(),'2024-03-01T00:00:00.000Z');
  assert.equal(new Date(shift(Date.parse('2026-03-31T08:17:00Z'),'1M',-1,'binance')).toISOString(),'2026-02-28T08:17:00.000Z');
  const reply=raw=>{
   const u=new URL(raw);requests.push(u);const okx=u.hostname==='www.okx.com',tf=okx?u.searchParams.get('bar'):frames[binance.indexOf(u.searchParams.get('interval'))];assert(frames.includes(tf));
   const end=+(u.searchParams.get('after')||u.searchParams.get('endTime')),iv=durations[frames.indexOf(tf)],offset=okx?8*3600000:0;
   let last=Math.floor(end/iv)*iv;
   if(tf==='1M'){const d=new Date(end+offset);last=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)-offset}
   const rows=Array.from({length:100},(_,i)=>[shift(last,tf,-i-1,okx?'okx':'binance'),100,102,98,101,100]);
   const data=okx?{code:'0',data:rows}:rows.reverse();return {ok:true,data,json:async()=>data};
  };
  w.coinlogDesktop.fetchMarket=async raw=>reply(raw);w.fetch=async raw=>reply(raw);
  await open('one');
  assert.deepEqual([...q('.rv-timeframes').querySelectorAll('button')].map(b=>b.textContent),labels);
  assert.deepEqual([...q('[data-tf]').options].map(o=>o.value),frames);
  // Obtain the existing editor instance through its public settings entry point.
  let studio;w.CoinlogFibEditor=s=>{studio=s};click('[data-menu=fib]');click('[data-tool=fib]');
  for(const [x,y] of [[220,160],[500,280]]){pointer('pointerdown',x,y);pointer('pointerup',x,y)}click('[data-act=fib-levels]');assert(studio);
  studio.cancelRender();clearTimeout(studio.pageTimer);
  // A complete old visibility list meant "all". Explicit subsets and new exclusions remain respected.
  const fib=G.make('fib',[{t:1,p:100},{t:2,p:110}],{tf:'15m',src:'okx',scope:'all',fibSettings:{...G.fibDefaults(),timeframes:frames.slice(0,7)}});
  assert(G.onMarket(fib,'1W','okx')&&G.onMarket(fib,'1M','okx'));assert.equal(G.fibSettings(fib).timeframes.length,9);
  assert(!G.onMarket({...fib,fibSettings:{...fib.fibSettings,timeframes:['15m','1H']}},'1M','okx'));
  assert(!G.onMarket({...fib,fibSettings:{...fib.fibSettings,timeframesAll:false}},'1M','okx'));
  // Compare clipped text pixels to an unclipped reference for Korean, Latin accents, and descenders.
  const originalCtx=studio.ctx,canvas=createCanvas(1166,750),ctx=canvas.getContext('2d');studio.ctx=ctx;
  const strings=['피보나치 382되돌림과 수평 작도\n해둔 지지저항','한글 ÁÉgjpq 텍스트\n두 번째 줄의 높이'];
  for(const size of [12,16,20,32,48])for(const text of strings){
   const d=G.make('text',[studio.point({x:100,y:100}),studio.point({x:1000,y:350})],{text,fontSize:size,color:'#ffffff',box:true,boxBorder:false,fill:0,tf:'15m',src:'okx'}),calls=[],fill=ctx.fillText.bind(ctx);
   ctx.clearRect(0,0,1166,750);ctx.fillText=(s,x,y)=>{calls.push({s,x,y,baseline:ctx.textBaseline,align:ctx.textAlign,font:ctx.font});fill(s,x,y)};
   studio.drawObject(d,false);const box=G.geometry(d,studio.transform()).textBox,reference=createCanvas(1166,750),ref=reference.getContext('2d');
   assert(calls.length>=2,'the box has room for both lines');for(const line of calls){assert.equal(line.baseline,'alphabetic');ref.font=line.font;ref.textBaseline=line.baseline;ref.textAlign=line.align;assert.equal(line.align,'center');assert(Math.abs(line.x-(box.left+box.width/2))<1e-7);ref.fillStyle='#ffffff';ref.fillText(line.s,line.x,line.y);const metrics=ref.measureText(line.s);assert(line.y-metrics.actualBoundingBoxAscent>=box.top+6);assert(line.y+metrics.actualBoundingBoxDescent<=box.top+box.height-6)}
   assert.deepEqual(ctx.getImageData(0,0,1166,750).data,ref.getImageData(0,0,1166,750).data,'text clipping must remove no glyph pixels');
   const layout=studio.textLayouts.get(d);studio.drawObject(d,false);assert.equal(studio.textLayouts.get(d),layout,'redraw reuses measured layout');ctx.fillText=fill;
  }
  studio.ctx=originalCtx;
  const shared=G.make('horizontal',[{t:Date.parse(api.records()[0].date),p:100}],{src:'okx',tf:'15m',scope:'all'});studio.drawings=[shared,fib];const saved=JSON.stringify(studio.drawings);
  for(const src of ['okx','binance'])for(let i=0;i<frames.length;i++){
   const before=requests.length;await studio.changeMarket(frames[i],src);studio.cancelRender();clearTimeout(studio.pageTimer);const url=requests.slice(before).find(u=>u.searchParams.has(src==='okx'?'bar':'interval'));assert(url);assert.equal(url.searchParams.get(src==='okx'?'bar':'interval'),src==='okx'?frames[i]:binance[i]);assert.equal(studio.tf,frames[i]);assert.equal(q('[data-tf]').value,frames[i]);assert.equal(JSON.stringify(studio.drawings),saved);
   if(src==='okx')assert(studio.visible(shared),'shared drawings survive timeframe changes');
  }
  await studio.changeMarket('1M','okx');studio.cancelRender();clearTimeout(studio.pageTimer);persist();assert.equal(state('one').tf,'1M');const view=state('one').view;click('[data-act=close-only]');await open('one');assert.equal(q('[data-tf]').value,'1M');assert.deepEqual(state('one').view,view);click('[data-act=close-only]');
  // Inline panel uses the same nine buttons and case-sensitive monthly API code.
  api.records().find(t=>t.id==='one').tf='1W';w.toggleChart('one');await until(()=>q('#wrap-one svg'));assert.equal(q('#c-one .tf-btn.on').dataset.tf,'1W');assert.deepEqual([...q('#c-one .tf-row').querySelectorAll('button')].map(b=>b.textContent),labels);
  for(const src of ['okx','binance']){
   w.localStorage.setItem('coinChartSrc',src);
   for(let i=0;i<frames.length;i++){
    const before=requests.length;w.setTf('one',frames[i]);await flush();await until(()=>q('#wrap-one svg'));const url=requests.slice(before).find(u=>u.searchParams.has(src==='okx'?'bar':'interval'));assert(url);assert.equal(url.searchParams.get(src==='okx'?'bar':'interval'),src==='okx'?frames[i]:binance[i]);assert.equal(q('#c-one .tf-btn.on').dataset.tf,frames[i]);
   }
  }
  assert.deepEqual(h.errors,[]);console.log('PASS text/timeframes: glyph pixels preserved at 12–48px, cached layout, nine controls in both charts, OKX/Binance requests including case-sensitive monthly bars, calendar/leap-month ranges, retained drawings/view and legacy Fibonacci visibility');
 }finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
