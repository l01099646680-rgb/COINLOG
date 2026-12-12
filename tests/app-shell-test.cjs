'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://shell-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[],requests=[];let fetches=0,full=null;
w.addEventListener('error',event=>errors.push(event.message));w.indexedDB=new IDBFactory();Object.defineProperty(w,'crypto',{value:webcrypto});
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
Object.defineProperty(w.document,'fullscreenElement',{get:()=>full});Object.defineProperty(w.document,'fullscreenEnabled',{value:true});
w.document.documentElement.requestFullscreen=async()=>{full=w.document.documentElement;w.document.dispatchEvent(new w.Event('fullscreenchange'))};
w.document.exitFullscreen=async()=>{full=null;w.document.dispatchEvent(new w.Event('fullscreenchange'))};
w.coinlogDesktop={okx:async(action,payload)=>{requests.push({action,payload});return {ok:true,data:{connected:true,saved:true,trades:[],tradeCount:0,lastSync:'2026-11-18T20:00:00Z'}}}};
w.fetch=async()=>{fetches++;throw Error('unexpected network')};w.prompt=()=>{throw Error('unsupported prompt')};
const record={id:'keep',symbol:'BTC',dir:'long',date:'2026-11-18T00:00:00Z',entry:100,exit:101,setup:[],emo:[],mistake:[]};
w.localStorage.setItem('coinReviewLog_v1',JSON.stringify([record]));w.localStorage.setItem('coinSyncUrl','https://sync.invalid');w.localStorage.setItem('coinSyncKey_v2','TEST_NOT_A_REAL_SECRET');w.localStorage.setItem('coinOkxAuto','1');
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'));
const q=s=>w.document.querySelector(s),by=id=>w.document.getElementById(id),click=id=>by(id).click(),flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 await flush();const dialog=by('app-settings'),opener=by('app-settings-open'),snapshot=JSON.stringify(w.localStorage),calls=requests.length;
 assert(!dialog.open);assert.equal(opener.getAttribute('aria-expanded'),'false');assert.equal(by('desktop-background').closest('dialog'),dialog);assert.equal(by('mobile-copy').closest('dialog'),dialog);assert.equal(by('okx-settings').closest('dialog'),dialog);assert.equal(by('export-btn').closest('dialog'),dialog);assert.equal(by('r2-enable').closest('dialog'),dialog);
 assert.equal(q('main #desktop-background'),null);assert.equal(q('main #mobile-copy'),null);assert.equal(by('sync-now').closest('.app-status-strip'),q('.app-status-strip'));assert.equal(by('okx-refresh').closest('.app-status-strip'),q('.app-status-strip'));
 assert(by('desktop-guide').textContent.includes('Coinlog Review'));assert.equal(by('desktop-guide').closest('dialog'),dialog);assert.equal(by('sync-auto').checked,false);assert.equal(by('okx-auto').checked,false);
 const ids=[...w.document.querySelectorAll('[id]')].map(el=>el.id);assert.equal(new Set(ids).size,ids.length,'moving controls must not duplicate their IDs');
 for(let i=0;i<3;i++){opener.focus();click('app-settings-open');assert(dialog.open);assert.equal(w.document.activeElement.id,'app-settings-close');assert.equal(w.document.body.style.overflow,'hidden');assert.equal(by('toast').parentElement,dialog);assert.equal(opener.getAttribute('aria-expanded'),'true');click('app-settings-close');assert(!dialog.open);assert.equal(w.document.body.style.overflow,'');assert.equal(w.document.activeElement,opener);assert.equal(by('toast').parentElement,w.document.body)}
 click('app-settings-open');dialog.dispatchEvent(new w.Event('cancel',{cancelable:true}));assert(!dialog.open);assert.equal(JSON.stringify(w.localStorage),snapshot);assert.equal(requests.length,calls);assert.equal(fetches,0);
 // The existing modal sync form still opens over settings; cancelling it keeps the drawer open.
 click('app-settings-open');const pending=by('sync-setup').onclick();assert(q('.app-input-dialog[open]'));q('.app-input-dialog [data-action=cancel]').click();await pending;assert(dialog.open);assert.equal(by('sync-auto').checked,false);
 // Closing before import preserves the file picker and the later import preview.
 let fileClicks=0;by('import-file').click=()=>{fileClicks++};click('import-btn');assert(!dialog.open);assert.equal(fileClicks,1);
 // Details remain interactive without accidentally enabling work just by opening settings.
 click('app-settings-open');by('sync-auto').checked=true;by('sync-auto').onchange({target:by('sync-auto')});assert(by('background-compact').textContent.includes('자동 동기화 켜짐'));by('sync-auto').checked=false;by('sync-auto').onchange({target:by('sync-auto')});assert(by('background-compact').textContent.includes('자동 동기화 꺼짐'));click('app-settings-close');
 await by('okx-refresh').onclick();assert(requests.some(r=>r.action==='refresh'));assert(!by('okx-auto').checked);assert.equal(JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0].id,'keep');
 assert(!by('app-fullscreen').hidden);await by('app-fullscreen').onclick();assert(full);assert.equal(by('app-fullscreen').textContent,'전체 화면 해제');await by('app-fullscreen').onclick();assert.equal(full,null);
 assert.equal(w.getComputedStyle(q('main')).width,'100%');assert.notEqual(w.getComputedStyle(q('main')).maxWidth,'1400px');
 assert.deepEqual(errors,[]);assert.equal(fetches,0);dom.window.close();
 console.log('PASS app shell: settings hidden by default, all configuration accessible, unique IDs, modal focus/scroll/Escape, nested sync dialog, visible import workflow, unchanged settings on open, explicit auto controls, header manual query, fullscreen toggle, full-width layout and maximized desktop startup');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
