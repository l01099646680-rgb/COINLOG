'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const plain=value=>JSON.parse(JSON.stringify(value)),same=(a,b,message)=>assert.deepEqual(plain(a),plain(b),message);
const entry=Date.parse('2026-11-19T08:00:00Z');
const intervals={'1m':60000,'5m':300000,'15m':900000,'30m':1800000,'1H':3600000,'4H':14400000,'1D':86400000,'1W':604800000};
const bars=(iv,count=800,end=entry+200*iv)=>Array.from({length:count},(_,i)=>{const t=Math.floor(end/iv)*iv-(count-i)*iv,base=100+Math.sin(t/iv*.2)*2;return {t,o:base,h:base+1,l:base-.8,c:base+.3,v:100+i}});

(async()=>{
 const h=await createHarness(),{w,api,open,state,until}=h;
 let stage='initialization';
 try{
  // The shared fixture previously returned 15m rows for every request. Seed each
  // actual timeframe and return correctly spaced rows for later paging requests.
  for(const [tf,iv] of Object.entries(intervals))await api.idbSet('review-bars:okx:BTC:'+tf,{bars:bars(iv)});
  w.coinlogDesktop.fetchMarket=async raw=>{const u=new URL(raw),tf=(u.searchParams.get('bar')||'15m').replace(/utc$/i,''),iv=intervals[tf]||900000,end=Number(u.searchParams.get('after'))||entry+100*iv;return {ok:true,data:{code:'0',data:bars(iv,100,end).reverse().map(b=>[b.t,b.o,b.h,b.l,b.c,b.v])}}};
  await open('one');let primary=w.testStudio(),workspace=primary.workspace;
  const render=()=>{for(const p of workspace.panes){p.cancelRender();clearTimeout(p.pageTimer);if(!p.el.hidden)p.render()}};
  const loaded=async()=>{await until(()=>workspace.visiblePanes().every(p=>p.bars.length&&!p.busy));render()};
  const work=p=>plain({tf:p.tf,src:p.src,drawings:p.drawings.map(d=>({...d,text:d.text||''})),chartIndicators:p.chartIndicators,view:p.view,note:p.note});
  const serializedWork=work;
  const setDrawing=(p,index)=>{p.drawings=[w.CoinlogReviewGeometry.make('line',[{t:entry-2*intervals[p.tf],p:101+index},{t:entry+2*intervals[p.tf],p:99+index}],{tf:p.tf,src:p.src,color:['#ff0000','#00ff00','#0000ff','#ffff00'][index]})];p.selected=0;p.dirty=true};

  stage='layout counts and independence';
  assert(workspace);assert.equal(workspace.layout,'single');assert.equal(workspace.visiblePanes().length,1);
  const layouts=[['columns-2',2],['rows-2',2],['columns-3',3],['left-3',3],['grid-4',4]];
  for(const [layout,count] of layouts){assert.equal(workspace.applyLayout(layout),true);await loaded();assert.equal(workspace.visiblePanes().length,count);assert.equal(workspace.el.dataset.layout,layout)}
  assert.equal(workspace.panes.length,4);assert.equal(w.document.querySelectorAll('#review-studio').length,1,'only the original studio retains the legacy ID');
  for(let i=0;i<4;i++){
   const p=workspace.panes[i];assert.equal(p.tf,['15m','1H','4H','1D'][i]);setDrawing(p,i);p.note='차트 '+i+' 복기';p.chartIndicators=[];p.addStudy(i%2?'ema':'ma');p.chartIndicators[0].period=20+i*10;p.indicators();p.view={start:entry-(20+i)*intervals[p.tf],end:entry+(10+i)*intervals[p.tf],auto:false,lo:90+i,hi:110+i};p.dirty=true;
  }
  const original=workspace.panes.map(work);
  await workspace.panes[1].changeMarket('5m','okx');await loaded();assert.equal(workspace.panes[1].tf,'5m');
  for(const index of [0,2,3])same(work(workspace.panes[index]),original[index],'changing one timeframe cannot reset another chart');
  same(work(workspace.panes[1]).drawings,original[1].drawings);same(workspace.panes[1].chartIndicators,original[1].chartIndicators);
  workspace.panes[1].view={start:entry-1200000,end:entry+2400000,auto:false,lo:95,hi:108};workspace.panes[1].dirty=true;
  workspace.select(3);assert.equal(workspace.selectedPane.paneIndex,3);assert.equal(workspace.panes.filter(p=>p.el.classList.contains('rv-pane-active')).length,1);

  stage='atomic persistence and hidden panes';
  assert.equal(workspace.persist(),true);let saved=state('one');assert.equal(saved.multiChart.layout,'grid-4');assert.equal(saved.multiChart.active,3);assert.equal(saved.multiChart.panels.length,3);
  const savedWork=workspace.panes.map(work);same(serializedWork(saved),savedWork[0]);saved.multiChart.panels.forEach((p,i)=>same(serializedWork(p),savedWork[i+1]));
  assert.equal(workspace.applyLayout('single'),true);render();assert.equal(workspace.visiblePanes().length,1);assert.equal(workspace.panes.length,4,'hidden chart state remains in memory');assert.equal(workspace.persist(),true);
  const beforeClose=plain(state('one'));assert.equal(workspace.close(),true);await open('one');primary=w.testStudio();workspace=primary.workspace;await loaded();assert.equal(workspace.layout,'single');assert.equal(workspace.panes.length,1,'hidden saved panes are restored lazily');
  same(state('one').multiChart.panels,beforeClose.multiChart.panels);
  workspace.applyLayout('grid-4');await loaded();workspace.panes.forEach((p,i)=>same(work(p),savedWork[i],'single → close → reopen → split retains chart '+i));
  const backup=await api.buildBackupPayload();same(backup.trades.find(t=>t.id==='one').reviewStudio.multiChart.panels.map(work),state('one').multiChart.panels.map(work));

  stage='keyboard routing';
  for(let i=0;i<4;i++){const p=workspace.panes[i];p.history=[];p.future=[];p.checkpoint();p.drawings[0].caption='pane-'+i;p.selected=0;p.dirty=true}
  workspace.select(2);w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true}));
  assert.equal(workspace.panes[2].drawings[0].caption,undefined);for(const i of [0,1,3])assert.equal(workspace.panes[i].drawings[0].caption,'pane-'+i);
  workspace.panes[2].selected=0;w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));assert.equal(workspace.panes[2].drawings.length,0);for(const i of [0,1,3])assert.equal(workspace.panes[i].drawings.length,1);
  workspace.panes[2].action('undo');assert.equal(workspace.panes[2].drawings.length,1);

  stage='time and cursor links';
  workspace.linkTime=false;const beforeIndependent=workspace.panes.map(p=>plain(p.view));const source=workspace.panes[2];source.view={...source.view,start:entry-86400000,end:entry+43200000};source.request();
  for(const i of [0,1,3])same(workspace.panes[i].view,beforeIndependent[i]);
  workspace.linkTime=true;workspace.syncViewport(source);for(const p of workspace.panes){assert.equal(p.view.start,source.view.start);assert.equal(p.view.end,source.view.end)}
  workspace.linkTime=false;render();source.mouse={x:300,y:100};workspace.linkCursor=true;workspace.syncCursor(source);const time=source.point(source.mouse).t;
  for(const p of workspace.panes)if(p!==source)assert.equal(p.linkedCursorTime,time);
  workspace.clearCursor();assert(workspace.panes.every(p=>p.linkedCursorTime==null));workspace.linkCursor=false;workspace.syncCursor(source);assert(workspace.panes.every(p=>p.linkedCursorTime==null));source.mouse=null;

  stage='snapshot identity and all-pane validation';
  workspace.linkTime=false;for(const p of workspace.panes){p.pageEnds.older=true;p.pending=[];p.drag=null;p.brushDraft=null;p.textDraft=null;p.view={...p.view,start:entry-20*intervals[p.tf],end:entry+10*intervals[p.tf]};p.render()}
  const shotKey=primary.snapshotState();workspace.panes[3].drawings[0].caption='다른 분할 차트 변경';assert.notEqual(primary.snapshotState(),shotKey,'secondary drawings participate in screenshot identity');
  const secondary=workspace.panes[3],originalBars=secondary.bars;secondary.bars=[];assert.throws(()=>primary.snapshotCanvas(),/차트가 표시/);secondary.bars=originalBars;
  secondary.pending=[{t:entry,p:100}];assert.throws(()=>primary.snapshotCanvas(),/진행 중인 작도/);secondary.pending=[];
  const originalImageMethods=workspace.panes.map(p=>p.snapshotCanvas),colors=['#ff0000','#00ff00','#0000ff','#ffff00'];
  workspace.grid.getBoundingClientRect=()=>({left:0,top:0,width:800,height:600});
  for(let i=0;i<4;i++){
   const p=workspace.panes[i];p.el.getBoundingClientRect=()=>({left:(i%2)*400,top:Math.floor(i/2)*300,width:400,height:300});
   p.snapshotCanvas=function(){const result=w.document.createElement('canvas');result.width=400;result.height=300;const c=result.getContext('2d');c.fillStyle=colors[i];c.fillRect(0,0,400,300);return result};
  }
  const image=workspace.snapshotCanvas(),ctx=image.getContext('2d'),pixels=[[255,0,0],[0,255,0],[0,0,255],[255,255,0]];
  assert.equal(image.width,1200);assert.equal(image.height,900);for(let i=0;i<4;i++)same(Array.from(ctx.getImageData((i%2)*600+300,Math.floor(i/2)*450+225,1,1).data).slice(0,3),pixels[i],'composite chart '+i+' must be visible in its own quadrant');
  workspace.panes.forEach((p,i)=>p.snapshotCanvas=originalImageMethods[i]);
  workspace.maximize(3);assert.equal(workspace.visiblePanes().length,1);assert.equal(workspace.visiblePanes()[0],secondary);
  const focusedKey=primary.snapshotState();secondary.drawings[0].caption='확대한 보조 차트 변경';assert.notEqual(primary.snapshotState(),focusedKey,'maximized secondary screenshot must hash the displayed chart');
  secondary.bars=[];assert.throws(()=>primary.snapshotCanvas(),/차트가 표시/,'maximized secondary capture must not silently use hidden primary');secondary.bars=originalBars;
  workspace.maximize(null);assert.equal(workspace.visiblePanes().length,4);

  stage='updater and failed-close protection';
  secondary.pending=[{t:entry,p:100}];assert.equal(w.prepareReviewForDesktopUpdate().ok,false);secondary.pending=[];
  secondary.inlineText={composing:true};assert.equal(w.prepareReviewForDesktopUpdate().ok,false);secondary.inlineText=null;
  const dialog=secondary.q('.rv-study-settings');dialog.showModal();assert.equal(w.prepareReviewForDesktopUpdate().ok,false);dialog.close();
  secondary.savingShot=true;assert.equal(w.prepareReviewForDesktopUpdate().ok,false);assert.equal(workspace.close(),false);secondary.savingShot=false;
  assert.equal(workspace.persist(),true);const disk=w.localStorage.getItem('coinReviewLog_v1'),records=plain(api.records());primary.note='quota failure must stay open';primary.dirty=true;secondary.dirty=true;
  const setter=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(key==='coinReviewLog_v1')throw Error('quota');return setter.call(this,key,value)};
  assert.equal(workspace.persist(),false);assert.equal(workspace.close(),false);assert.equal(w.testStudio(),primary);assert.equal(workspace.el.isConnected,true);assert.equal(w.localStorage.getItem('coinReviewLog_v1'),disk);same(api.records(),records,'failed save rolls back the atomic in-memory record');assert.equal(w.prepareReviewForDesktopUpdate().ok,false);
  w.Storage.prototype.setItem=setter;assert.equal(workspace.persist(),true);assert.equal(w.prepareReviewForDesktopUpdate().ok,true);

  stage='normalization bounds and non-recursion';
  const raw={...plain(api.records()[0]),reviewStudio:{tf:'15m',src:'okx',drawings:[],multiChart:{version:99,layout:'invalid',active:100,linkTime:'yes',linkCursor:false,panels:Array.from({length:20},()=>({tf:'invalid',src:'invalid',drawings:[{type:'rect',a:{t:1,p:2},b:{t:3,p:4}},{type:'line',a:{t:NaN,p:4}}],chartIndicators:[{type:'unknown'}],view:{start:5,end:1},multiChart:{panels:[{multiChart:{panels:[]}}]}}))}}};
  const normalized=api.normalizeState({trades:[raw]}).trades[0].reviewStudio;
  assert.equal(normalized.multiChart.layout,'single');assert.equal(normalized.multiChart.active,3);assert.equal(normalized.multiChart.linkTime,false);assert.equal(normalized.multiChart.linkCursor,false);assert.equal(normalized.multiChart.panels.length,3);
  for(const p of normalized.multiChart.panels){assert(!Object.hasOwn(p,'multiChart'));assert.equal(p.drawings.length,1);assert.equal(p.view,null);assert.equal(p.chartIndicators.length,0);assert(Object.hasOwn(intervals,p.tf),'invalid saved timeframe is normalized');assert(['okx','binance'].includes(p.src),'invalid saved market is normalized')}
  assert.deepEqual(h.errors,[]);assert.equal(workspace.close(),true);
  console.log('PASS multi-chart: 1–4 layouts, independent chart state, atomic persistence/backup/reopen including hidden panes, active-only keys, time/cursor links, composite and maximized snapshots, secondary update guards, failed-save close protection, bounded non-recursive normalization');
 }catch(error){error.message='['+stage+'] '+error.message;throw error}finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
