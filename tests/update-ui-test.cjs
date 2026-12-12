'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),createHarness=require('./review-inline-harness.cjs');
(async()=>{
 const h=await createHarness(),{w,q,click,flush,open,pointer,api,until}=h;
 try{
  let onStatus,onPrepare,answers=[],requests=[],timer,installed=0;
  const ready={supported:true,automatic:true,autoInstallAllowed:true,currentVersion:'0.7.0',latestVersion:'0.7.1',phase:'ready',percent:100,message:'새 버전 설치 준비가 끝났어요.'};
  w.coinlogUpdates={request:async(action,payload)=>{requests.push({action,payload});if(action==='install')installed++;return {ok:true,data:{...ready,phase:action==='install'?'preparing':'idle'}}},onStatus:fn=>{onStatus=fn},onPrepare:fn=>{onPrepare=fn},prepared:async answer=>{answers.push(answer)}};
  const interval=w.setInterval,clear=w.clearInterval;w.setInterval=(fn,ms)=>{assert.equal(ms,1000);timer=fn;return 777};w.clearInterval=id=>{if(id===777)timer=null;else clear(id)};
  w.eval(fs.readFileSync('desktop-update.js','utf8'));await flush();assert(!q('#desktop-update-panel').hidden);assert(!q('#desktop-update-badge').hidden);assert.equal(w.getComputedStyle(q('#desktop-update-progress')).display,'none');
  onStatus({...ready,phase:'downloading',percent:35});assert.equal(q('#desktop-update-progress').value,35);assert(q('#desktop-update-check').disabled);assert(q('#desktop-update-install').hidden);
  onStatus(ready);assert(!q('#desktop-update-notice').hidden);assert(timer);for(let i=0;i<5;i++)timer();await flush();assert.equal(installed,1,'startup automatically installs after a visible countdown');
  // A failed save does not acknowledge readiness or leave the UI inert.
  const setItem=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(){throw Error('quota')};
  await onPrepare({requestId:'quota'});assert.equal(answers.at(-1).ok,false);assert(!w.document.body.inert);w.Storage.prototype.setItem=setItem;
  onStatus({...ready,phase:'error',message:'다시 확인하세요.'});assert(!q('#desktop-update-check').disabled);assert(q('#desktop-update-install').hidden);
  // Pending IME input is retained and prevents an update.
  const field=q('#f-thesis');field.value='작성 중인 한글';field.dispatchEvent(new w.CompositionEvent('compositionstart',{bubbles:true}));await onPrepare({requestId:'ime'});assert.equal(answers.at(-1).ok,false);assert.equal(field.value,'작성 중인 한글');field.dispatchEvent(new w.CompositionEvent('compositionend',{bubbles:true}));
  // An unsaved practice-creation form must survive installer preparation.
  w.openPracticeDialog();const practiceTitle=q('.practice-dialog [name=title]');practiceTitle.value='작성 중인 연습 계획';await onPrepare({requestId:'practice-form'});assert.equal(answers.at(-1).ok,false);assert.match(answers.at(-1).reason,/연습 복기/);assert.equal(practiceTitle.value,'작성 중인 연습 계획');assert(!w.document.body.inert);click('.practice-dialog [data-cancel]');
  // The real review workspace persists drawings and notes without capturing another screenshot.
  await open('one');click('.rv-annotation-tools [data-tool=text]');pointer('pointerdown',180,150);pointer('pointerup',180,150);const text=q('.rv-inline-text-editor textarea');text.value='업데이트 후에도 유지할 작도';text.dispatchEvent(new w.Event('input',{bubbles:true}));
  const before=(await api.getShotRecords('one')).length;await onPrepare({requestId:'save'});assert.equal(answers.at(-1).ok,true);assert.equal(answers.at(-1).requestId,'save');assert(w.document.body.inert);assert(api.records()[0].reviewStudio.drawings.some(d=>d.text==='업데이트 후에도 유지할 작도'));assert.equal((await api.getShotRecords('one')).length,before);assert(w.localStorage.getItem('coinReviewLog_v1').includes('업데이트 후에도 유지할 작도'));
  onStatus(ready);assert(!w.document.body.inert);assert(q('#desktop-update-notice').hidden,'a user who has started work is never automatically restarted');
  // UI uses fixed actions and never sends chosen URLs, filesystem paths or API credentials.
  assert(requests.every(r=>['status','install','check','setAutomatic'].includes(r.action)));assert.deepEqual(h.errors,[]);w.setInterval=interval;w.clearInterval=clear;
  console.log('PASS update UI: progress/countdown, automatic startup install, quota/IME protection, draft and review persistence, no extra screenshots, unlocked failures and deferred restart after user activity');
 }finally{h.dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
