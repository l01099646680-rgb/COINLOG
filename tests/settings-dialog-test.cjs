'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const html=fs.readFileSync('coinlog.html','utf8');
const dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://coinlog-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];let prompts=0,network=0,syncs=0;
w.addEventListener('error',event=>errors.push(event.message));
w.prompt=()=>{prompts++;throw Error('prompt() is not supported')};
w.indexedDB=new IDBFactory();Object.defineProperty(w,'crypto',{value:webcrypto});
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
w.coinlogDesktop={okx:async()=>({ok:true,data:{connected:false,saved:false,trades:[]}})};
w.fetch=async()=>{network++;throw Error('unexpected network')};
const record={id:'keep',symbol:'BTC',dir:'long',date:'2026-11-18T00:00:00Z',entry:100,exit:101,setup:[],emo:[],mistake:[]};
w.localStorage.setItem('coinReviewLog_v1',JSON.stringify([record]));
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]).join('\n')+`
 window.h={config:syncCfg,sync:performSync,setRunner:fn=>{runSync=fn},automatic:()=>automaticSyncAllowed};
`);
const dialog=()=>w.document.querySelector('.app-input-dialog');
const input=name=>dialog().querySelector('[name='+name+']');
const submit=()=>dialog().querySelector('form').requestSubmit();
const open=()=>w.document.getElementById('sync-setup').onclick();
const cancel=()=>dialog().querySelector('[data-action=cancel]').click();
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 await tick();w.h.setRunner(async()=>{syncs++;return {trades:[record]}});
 await w.h.sync(true);assert.equal(syncs,0,'sync requires a saved configuration');
 let pending=open();assert(dialog().open);assert.equal(input('key').type,'password');
 submit();assert(dialog());assert(dialog().querySelector('[role=alert]').textContent.includes('서버 주소'));
 input('url').value='javascript:alert(1)';input('key').value='TEST_KEY_LONG_ENOUGH';submit();assert(dialog().querySelector('[role=alert]').textContent.includes('http'));
 input('url').value='https://sync.invalid///';input('key').value='short';submit();assert(dialog().querySelector('[role=alert]').textContent.includes('12자'));
 input('key').value='TEST_KEY_LONG_ENOUGH';submit();await pending;
 assert.equal(dialog(),null);assert.equal(w.h.config().url,'https://sync.invalid');assert.equal(w.h.config().key,'TEST_KEY_LONG_ENOUGH');
 assert.equal(w.h.automatic(),false);assert.equal(network,0,'saving setup must not turn on background network');
 await w.h.sync(true);assert.equal(syncs,1,'manual sync must become usable after setup');
 // Reopening prefills the server while keeping the stored key out of the field.
 pending=open();assert.equal(input('url').value,'https://sync.invalid');assert.equal(input('key').value,'');
 input('url').value='https://changed.invalid';submit();await pending;assert.equal(w.h.config().key,'TEST_KEY_LONG_ENOUGH');
 const saved=JSON.stringify(w.h.config()),trades=w.localStorage.getItem('coinReviewLog_v1');
 pending=open();input('url').value='';input('key').value='';cancel();await pending;assert.equal(JSON.stringify(w.h.config()),saved);
 pending=open();dialog().dispatchEvent(new w.Event('cancel',{cancelable:true}));await pending;assert.equal(JSON.stringify(w.h.config()),saved);
 // A failed key write must keep the form open and restore the matching URL/key pair.
 pending=open();input('url').value='https://another.invalid';input('key').value='NEW_TEST_KEY_LONG';
 const originalSet=w.Storage.prototype.setItem;let fail=true;
 w.Storage.prototype.setItem=function(key,value){if(key==='coinSyncKey_v2'&&fail){fail=false;throw Error('quota')}return originalSet.call(this,key,value)};
 submit();assert(dialog());assert(dialog().querySelector('[role=alert]').textContent.includes('저장하지 못했어요'));
 assert.equal(JSON.stringify(w.h.config()),saved);assert.equal(input('key').value,'NEW_TEST_KEY_LONG');
 w.Storage.prototype.setItem=originalSet;cancel();await pending;
 // Key rotation and proxy setup must also work without the unsupported prompt API.
 pending=w.document.getElementById('sync-key-change').onclick();assert(dialog().textContent.includes('비밀키 변경'));
 input('key').value='DIFFERENT_TEST_KEY';input('again').value='WRONG_TEST_KEY';submit();assert(dialog().querySelector('[role=alert]').textContent.includes('서로 달라요'));cancel();await pending;
 pending=w.setProxy('missing-panel');input('proxy').value='https://proxy.invalid/?url={url}';submit();await pending;assert.equal(w.localStorage.getItem('coinProxy'),'https://proxy.invalid/?url={url}');
 pending=open();dialog().querySelector('[data-action=clear]').click();await pending;
 assert.equal(w.h.config().url,'');assert.equal(w.h.config().key,'');assert.equal(w.localStorage.getItem('coinReviewLog_v1'),trades,'disconnect must retain trade data');
 assert.equal(prompts,0);assert.equal(network,0);assert.deepEqual(errors,[]);
 console.log('PASS settings: Electron-style prompt failure avoided, open/save/reopen, URL/key validation, stored-key retention and masking, cancel/Escape, failed-write rollback, manual sync availability, key-change/proxy forms, disconnect retains records, background stays paused');
 dom.window.close();
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
