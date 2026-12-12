'use strict';
const assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));
const entry=Date.parse('2026-11-19T08:00:00Z'),iv=900000;
const fixture={id:'practice-workspace',recordType:'practice',title:'지지 구간 관찰',symbol:'BTC',src:'okx',tf:'15m',rangeStart:new Date(entry-20*iv).toISOString(),rangeEnd:new Date(entry+20*iv).toISOString(),dir:null,entry:null,stop:null,target:null,entryDate:null,createdAt:new Date(entry).toISOString(),updatedAt:new Date(entry).toISOString()};

(async()=>{
 const h=await createHarness(),{w,api,until,open}=h;let stage='seed';
 try{
  await w.persistState({trades:api.records(),practiceReviews:[fixture],shots:{}});
  const actualBefore=plain(api.records()),record=()=>w.findReviewRecord(fixture.id),stored=()=>JSON.parse(w.localStorage.getItem('coinReviewPractice_v1'))[0];
  let returned=0;w.renderPracticeReviews=()=>{returned++};
  const frames={'15m':iv,'1H':3600000,'4H':14400000,'1D':86400000};
  w.coinlogDesktop.fetchMarket=async raw=>{const u=new URL(raw),n=frames[u.searchParams.get('bar')]||iv,end=+u.searchParams.get('after');return {ok:true,data:{code:'0',data:Array.from({length:100},(_,i)=>{const t=Math.floor(end/n)*n-(i+1)*n;return [t,100,103,98,101,100+i]})}}};
  await open(fixture.id);let primary=w.testStudio(),workspace=primary.workspace;
  const render=()=>{for(const pane of workspace.panes){pane.cancelRender();clearTimeout(pane.pageTimer);if(!pane.el.hidden)pane.render()}};
  const settled=async()=>{await until(()=>workspace.visiblePanes().every(p=>p.bars.length&&!p.busy));render()};
  const click=(pane,x,y)=>{for(const type of ['pointerdown','pointerup'])pane.canvas.dispatchEvent(new w.MouseEvent(type,{bubbles:true,button:0,clientX:64+x,clientY:100+y}))};
  const drag=(pane,x1,x2,y)=>{for(const [type,x] of [['pointerdown',x1],['pointermove',x2],['pointerup',x2]])pane.canvas.dispatchEvent(new w.MouseEvent(type,{bubbles:true,button:0,clientX:64+x,clientY:100+y}))};
  const field=name=>workspace.practiceDialog.querySelector('[name='+name+']');
  const finishDialog=()=>workspace.practiceDialog.close();
  render();

  stage='range-only opening';
  assert.equal(primary.src,'okx');assert.equal(primary.tf,'15m');assert.equal(record().dir,null);assert.equal(record().entry,null);assert.equal(record().exit,undefined);assert.equal(record().pnl,undefined);
  assert.match(primary.q('.rv-header strong').textContent,/연습 복기.*지지 구간/);assert.equal(workspace.el.querySelector('[data-workspace-action=home]').textContent,'복기 구간');
  assert(!primary.q('.rv-help').textContent.includes('실제 진입가'));assert.match(primary.q('.rv-help').textContent,/이 연습 복기의 첨부 목록/);assert.match(primary.q('[data-act=snapshot]').title,/연습 복기/);
  assert(primary.view.start<Date.parse(fixture.rangeStart));assert(primary.view.end>Date.parse(fixture.rangeEnd));
  const labels=[],oldLabel=primary.label;primary.label=function(text,...rest){labels.push(text);return oldLabel.call(this,text,...rest)};primary.render();primary.label=oldLabel;
  assert(labels.includes('복기 시작'));assert(labels.includes('복기 끝'));assert(!labels.some(s=>/^(진입|청산|손절)/.test(s)),'range-only practice must not display execution markers');

  stage='nullable plan, direction validation, IME guard';
  workspace.openPracticePlan();assert(workspace.practiceDialog.open);assert.equal(workspace.prepareUpdate().ok,false);assert.equal(workspace.close(),false);
  field('title').value='계획 입력';field('dir').value='long';field('entry').value='100';field('stop').value='101';field('target').value='104';
  assert.equal(workspace.savePracticePlan(),false);assert.match(workspace.practiceDialog.querySelector('[data-practice-error]').textContent,/낮아야/);assert.equal(record().entry,null);
  field('stop').value='98';workspace.practiceDialog.dispatchEvent(new w.CompositionEvent('compositionstart',{bubbles:true}));workspace.practiceDialog.querySelector('form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.equal(record().entry,null,'IME submit cannot commit an unfinished title');workspace.practiceDialog.dispatchEvent(new w.CompositionEvent('compositionend',{bubbles:true}));
  assert.equal(workspace.savePracticePlan(),true);assert.equal(record().entry,100);assert.equal(record().target,104);assert.match(workspace.practiceBar.querySelector('[data-practice-rr]').textContent,/1 : 2\.00/);assert.strictEqual(primary.trade,record(),'normalized practice record must be rebound');
  workspace.openPracticePlan();field('dir').value='';for(const name of ['entry','stop','target','entryDate'])field(name).value='';assert.equal(workspace.savePracticePlan(),true);assert.equal(record().entry,null);assert.equal(record().dir,null);
  workspace.openPracticePlan();field('rangeEnd').value=field('rangeStart').value;assert.equal(workspace.savePracticePlan(),false);finishDialog();

  stage='two-click and drag range selection';
  render();const y=(primary.priceTop+primary.priceBottom)/2,oldRange=[record().rangeStart,record().rangeEnd];
  assert.equal(workspace.beginPracticePick('range'),true);assert.equal(workspace.prepareUpdate().ok,false);assert.equal(await primary.saveScreenshot(),false);
  click(primary,230,y);assert.equal(workspace.practicePick.stage,1);assert.deepEqual([record().rangeStart,record().rangeEnd],oldRange,'first point is a preview only');
  primary.canvas.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,clientX:64+590,clientY:100+y}));assert(workspace.practicePick.preview>workspace.practicePick.start);
  click(primary,590,y);assert.equal(workspace.practicePick,null);assert(Date.parse(record().rangeEnd)>Date.parse(record().rangeStart));assert.notDeepEqual([record().rangeStart,record().rangeEnd],oldRange);
  await settled();const beforeDrag=record().rangeStart;workspace.beginPracticePick('range');drag(primary,650,180,y);assert.equal(workspace.practicePick,null);assert.notEqual(record().rangeStart,beforeDrag);assert(Date.parse(record().rangeEnd)>Date.parse(record().rangeStart));
  await settled();const beforeCancel=plain(record());workspace.beginPracticePick('range');click(primary,220,y);w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(workspace.practicePick,null);assert.deepEqual(record().rangeStart,beforeCancel.rangeStart);assert.deepEqual(record().rangeEnd,beforeCancel.rangeEnd);
  workspace.beginPracticePick('range');click(primary,220,y);const firstClick=workspace.practicePick.start;drag(primary,400,650,y);assert.equal(Date.parse(record().rangeStart),Math.round(firstClick),'dragging the second point must retain the first selected boundary');await settled();
  workspace.beginPracticePick('entry');const touched={button:0,clientX:64+350,clientY:100+y,preventDefault(){}};workspace.practicePointer(primary,{...touched,pointerId:7,isPrimary:true},'down');workspace.practicePointer(primary,{...touched,pointerId:8,isPrimary:false},'down');assert.equal(workspace.practicePick,null,'a second finger cancels price picking instead of selecting accidentally');assert.equal(record().entry,null);
  const exactRange=[record().rangeStart,record().rangeEnd];workspace.openPracticePlan();field('title').value='구간 제목만 수정';assert.equal(workspace.savePracticePlan(),true);assert.deepEqual([record().rangeStart,record().rangeEnd],exactRange,'editing only a title preserves chart-selected millisecond boundaries');

  stage='virtual price picking and invalid-side rejection';
  render();workspace.beginPracticePick('entry');const virtualEntry=primary.point({x:350,y}).p;click(primary,350,y);assert(Math.abs(record().entry-virtualEntry)<1e-8);assert(record().entryDate);assert.equal(record().pnl,undefined);assert.equal(record().exit,undefined);
  workspace.openPracticePlan('stop');field('dir').value='long';field('stop').value=String(record().entry-1);field('target').value=String(record().entry+2);assert.equal(workspace.savePracticePlan(),true);
  render();const oldStop=record().stop;workspace.beginPracticePick('stop');click(primary,400,primary.y(record().entry+.5));assert.equal(record().stop,oldStop);assert(workspace.practicePick,'invalid-side click remains cancellable');workspace.cancelPracticePick();
  workspace.beginPracticePick('target');click(primary,400,primary.y(record().entry+1));assert.equal(workspace.practicePick,null);assert(record().target>record().entry);
  const practiceLabels=[],savedLabel=primary.label;primary.label=function(text,...rest){practiceLabels.push(text);return savedLabel.call(this,text,...rest)};primary.render();primary.label=savedLabel;assert(practiceLabels.some(s=>s.startsWith('가상 진입 ')));assert(practiceLabels.some(s=>s.startsWith('가상 손절 ')));assert(practiceLabels.some(s=>s.startsWith('가상 목표 ')));assert(!practiceLabels.includes('진입 시점'));

  stage='storage failure and stale form protection';
  workspace.persist();const beforeFailure=plain(record()),nativeSet=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(key==='coinReviewPractice_v1')throw Error('QuotaExceededError');return nativeSet.call(this,key,value)};
  assert.equal(workspace.commitPracticePlan({title:'저장 실패 제목'}),false);w.Storage.prototype.setItem=nativeSet;assert.equal(record().title,beforeFailure.title);assert.equal(stored().title,beforeFailure.title);
  w.Storage.prototype.setItem=function(key,value){if(/Tombstones/.test(key))throw Error('QuotaExceededError');return nativeSet.call(this,key,value)};assert.equal(workspace.commitPracticePlan({title:'구간 관찰'}),true,'editing a plan does not rewrite unrelated deletion metadata');w.Storage.prototype.setItem=nativeSet;assert.strictEqual(primary.trade,record());assert.equal(stored().title,record().title);
  workspace.openPracticePlan();record().title='다른 화면에서 변경';w.saveReviewRecords(record());assert.equal(workspace.savePracticePlan(),false);assert.match(workspace.practiceDialog.querySelector('[data-practice-error]').textContent,/변경/);finishDialog();workspace.refreshPractice();

  stage='four panes share plan but keep separate drawings';
  workspace.applyLayout('grid-4');await settled();workspace.linkTime=false;
  for(const [i,pane] of workspace.panes.entries()){pane.drawings=[w.CoinlogReviewGeometry.make('line',[{t:entry,p:100+i},{t:entry+iv,p:101+i}],{tf:pane.tf,src:pane.src,color:'#ffffff'})];pane.note='연습 '+i;pane.dirty=true}
  workspace.persist();const drawingState=p=>plain(p.drawings.map(d=>({...d,text:d.text||''}))),drawings=workspace.panes.map(drawingState);workspace.select(2);render();assert.equal(workspace.beginPracticePick('range'),true);assert.strictEqual(workspace.practicePick.pane,workspace.panes[2]);workspace.select(1);assert.equal(workspace.practicePick,null,'switching the active pane cancels an incomplete pick');
  assert.equal(workspace.commitPracticePlan({title:'네 차트 공통 계획'}),true);for(const [i,pane] of workspace.panes.entries()){assert.strictEqual(pane.trade,record());assert.equal(pane.trade.title,'네 차트 공통 계획');assert.deepEqual(drawingState(pane),drawings[i]);assert.match(pane.q('.rv-header strong').textContent,/연습 복기/)}
  workspace.select(2);workspace.persist();assert.equal(stored().reviewStudio.multiChart.panels.length,3);assert.deepEqual(plain(api.records()),actualBefore,'practice edits must not mutate actual records');

  stage='screenshot scope, snapshot identity, reopen';
  const key=primary.snapshotState();workspace.commitPracticePlan({target:record().target+1});assert.notEqual(primary.snapshotState(),key,'virtual plan participates in screenshot identity');
  for(const pane of workspace.panes){pane.chartIndicators=[];pane.selected=-1;pane.mouse=null;pane.pageEnds.older=true;pane.cancelRender();clearTimeout(pane.pageTimer)}
  assert.equal(await primary.saveScreenshot(),true);const shots=await api.getShotRecords(fixture.id);assert.equal(shots.length,1);assert.equal(shots[0].reviewScope,'practice');assert.equal((await api.getShotRecords('one')).length,0);assert.deepEqual(plain(api.records()),actualBefore);
  assert.equal(workspace.close(),true);assert(returned>0);await open(fixture.id);primary=w.testStudio();workspace=primary.workspace;await settled();assert.equal(workspace.layout,'grid-4');assert.equal(workspace.selectedPane.paneIndex,2);assert.equal(record().title,'네 차트 공통 계획');for(const [i,pane] of workspace.panes.entries()){assert.deepEqual(drawingState(pane),drawings[i]);assert.equal(pane.note,'연습 '+i)}
  assert.equal(workspace.close(),true);assert.deepEqual(h.errors,[]);
  console.log('PASS practice workspace: range-only opening, optional plans and validation, IME, click/drag/cancel, virtual prices, storage rollback, stale forms, shared four-pane plan, independent drawings, practice screenshots and unchanged real trades');
 }catch(error){error.message=stage+': '+error.message;throw error}finally{h.dom.window.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
