'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://edit-focus-test.invalid',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,errors=[];let nativeFocus=0,deferredFocus;
w.indexedDB=new IDBFactory();w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});w.addEventListener('error',event=>errors.push(event.message));w.confirm=w.alert=w.prompt=()=>{throw Error('Native dialog must not block the editor')};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
w.coinlogDesktop={focusEditor:()=>{nativeFocus++;return deferredFocus?new Promise(resolve=>deferredFocus=resolve):Promise.resolve(true)},okx:async()=>({ok:true,data:{connected:false}})};
w.fetch=async()=>{throw Error('Unexpected network')};
const fixture=['delete-me','keep'].map((id,i)=>({id,symbol:i?'BTC':'DROP',dir:'long',entry:100,exit:95,stop:90,pnl:-5,date:'2026-11-19T00:00:00Z',tf:'1H',stopAutoEnabled:false,setup:['RSI'],emo:['차분'],mistake:[],thesis:'원래 진입 근거',lesson:'원래 교훈',source:'okx',okxId:'original_'+id,reviewStudio:{version:6,drawings:[{id:'keep-line',type:'horizontal',tool:'horizontal',a:{t:1795046400000,p:95},scope:'all',tf:'1H',src:'okx'}]}}));
w.localStorage.setItem('coinReviewLog_v1',JSON.stringify(fixture));
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+`window.editAPI={editTrade,delTrade,getShotRecords,idbSet,addShot,removeShot,restoreAppFocus,getTrades:()=>trades};`);
const q=s=>w.document.querySelector(s),by=id=>w.document.getElementById(id),flush=async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve))};
const cancel=()=>q('.app-input-dialog [data-action=cancel]').click(),confirm=()=>q('.app-input-dialog form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
async function main(){
 const api=w.editAPI;by('app-settings-open').focus();const before=JSON.stringify(api.getTrades());let pending=api.delTrade('delete-me');assert(q('.app-input-dialog[open]'));assert.equal(w.document.activeElement.dataset.action,'cancel');cancel();await pending;await flush();assert.equal(JSON.stringify(api.getTrades()),before);assert(!q('.app-input-dialog'));
 pending=api.delTrade('delete-me');confirm();await pending;await flush();assert(!api.getTrades().some(t=>t.id==='delete-me'));assert.equal(api.getTrades().length,1);
 const photos=[{id:'old-photo',data:'data:image/png;base64,AAAA',updatedAt:'2026-11-19T00:00:00Z'}];await api.idbSet('keep',photos);api.editTrade('keep');await flush();assert(by('view-log').classList.contains('active'));assert.equal(w.document.activeElement,by('f-symbol'));assert(nativeFocus>0);
 for(const id of ['f-symbol','f-entry','f-pnl','f-thesis','f-lesson']){assert(!by(id).disabled);assert(!by(id).readOnly);assert(!by(id).closest('[inert]'))}
 by('f-thesis').dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,button:0}));await flush();assert.equal(w.document.activeElement,by('f-thesis'));by('f-thesis').value='확인창 이후에도 수정되는 메모';by('f-thesis').dispatchEvent(new w.Event('input',{bubbles:true}));by('f-lesson').value='수정 저장 확인';by('f-lesson').dispatchEvent(new w.Event('input',{bubbles:true}));by('f-pnl').value='-21.49';by('btn-save').click();
 const kept=api.getTrades()[0];assert.equal(kept.id,'keep');assert.equal(kept.thesis,'확인창 이후에도 수정되는 메모');assert.equal(kept.lesson,'수정 저장 확인');assert.equal(kept.pnl,-21.49);assert.equal(kept.okxId,'original_keep');assert.equal(kept.reviewStudio.drawings[0].id,'keep-line');assert.deepEqual(JSON.parse(JSON.stringify(await api.getShotRecords('keep'))),photos);
 api.editTrade('keep');await flush();deferredFocus=true;by('f-thesis').dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,button:0}));await flush();assert.equal(typeof deferredFocus,'function');by('f-lesson').focus();deferredFocus(true);deferredFocus=null;await flush();assert.equal(w.document.activeElement,by('f-lesson'),'late native recovery must not steal focus from another field');
 by('f-lesson').focus();pending=api.removeShot('keep','old-photo');assert(q('.app-input-dialog[open]'));cancel();await pending;await flush();assert.equal(w.document.activeElement,by('f-lesson'));assert.equal((await api.getShotRecords('keep')).length,1);
 pending=api.removeShot('keep','old-photo');confirm();await pending;await flush();assert.equal((await api.getShotRecords('keep')).length,0);assert.equal(w.document.activeElement,by('f-lesson'));
 for(let i=0;i<3;i++){pending=api.delTrade('keep');cancel();await pending;api.editTrade('keep');await flush();assert.equal(w.document.activeElement,by('f-symbol'))}
 assert.deepEqual(errors,[]);assert(!/\b(?:confirm|alert|prompt)\s*\(/.test(html),'all confirmations should stay inside the app');
 console.log('PASS edit focus: cancel/confirm retain typing, safe initial focus, native recovery on text click, stale-request protection, repeated edit/save, OKX metadata/drawings/photos preserved and no native dialogs');
}
main().then(()=>dom.window.close()).catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
