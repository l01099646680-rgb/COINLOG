'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb'),{webcrypto}=require('node:crypto'),harness=require('./review-inline-harness.cjs');
const KEY='coinReviewRsiPreferences',RECORDS='coinReviewLog_v1',plain=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>assert.deepEqual(plain(a),plain(b));
const preset=(period,color)=>({period,color,width:2.5,dash:'dotted',showLabels:false,levels:[{value:80,enabled:true,color:'#00ffcc',width:2,dash:'solid'},{value:50,enabled:false,color:'#ffcc00',width:1.5,dash:'dashed'},{value:20,enabled:true,color:'#cc00ff',width:3,dash:'dotted'}]});
let h,h2;
async function coldStart(preference,records){
 const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://rsi-startup.invalid',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,errors=[],writes=[];
 w.addEventListener('error',e=>errors.push(e.message));w.indexedDB=new IDBFactory();w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.coinlogDesktop={okx:async()=>({ok:true,data:{connected:false,saved:false}})};w.fetch=async()=>{throw Error('Unexpected network')};w.localStorage.setItem(KEY,preference);w.localStorage.setItem(RECORDS,records);
 const set=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){writes.push(key);return set.call(this,key,value)};
 try{
  w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+'\nwindow.rsiStartupRecords=()=>trades;'+fs.readFileSync('review-geometry.js','utf8')+fs.readFileSync('review-fib.js','utf8')+fs.readFileSync('review.js','utf8'));
  for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(w.localStorage.getItem(RECORDS),records);assert.equal(w.localStorage.getItem(KEY),preference);assert.equal(w.rsiStartupRecords().length,JSON.parse(records).length);assert(!writes.includes(KEY));assert(!writes.includes(RECORDS));assert.deepEqual(errors,[]);
 }finally{dom.window.close()}
}
(async()=>{
 h=await harness();const {w,api}=h,legacyA=preset(9,'#113355'),legacyB=preset(21,'#335577'),first=preset(7,'#ee9911'),second=preset(18,'#11aaee'),third=preset(33,'#aa11ee');
 const rows=plain(api.records());rows[0].reviewStudio={rsiSettings:legacyA,note:'keep review A',drawings:[]};rows[1].reviewStudio={rsiSettings:legacyB,note:'keep review B',drawings:[]};api.replace(rows);
 const rawBeforeOpen=w.localStorage.getItem(RECORDS);await h.open('one');let s=w.testStudio();same(s.rsiSettings,legacyA);assert.equal(w.localStorage.getItem(KEY),null);assert.equal(w.localStorage.getItem(RECORDS),rawBeforeOpen);assert(s.close());
 await h.open('two');s=w.testStudio();same(s.rsiSettings,legacyB);assert.equal(w.localStorage.getItem(RECORDS),rawBeforeOpen,'opening legacy reviews does not rewrite records');
 const untouched=JSON.stringify(api.records()[0]);s.openRsiSettings();s.fillRsiSettings(first);assert(s.saveRsiSettings());same(JSON.parse(w.localStorage.getItem(KEY)),{version:1,settings:first});assert.equal(JSON.stringify(api.records()[0]),untouched,'saving RSI never rewrites another trade');same(api.records()[1].reviewStudio.rsiSettings,first);assert(!s.q('.rv-indicator-dialog').open);assert(s.close());
 // New and reopened reviews use the last confirmed settings before older trade defaults.
 await h.open('one');s=w.testStudio();same(s.rsiSettings,first);same(api.records()[0].reviewStudio.rsiSettings,legacyA,'preference application is a read, not a mass migration');
 const workspace=s.workspace;workspace.applyLayout('columns-2');same(workspace.panes[1].rsiSettings,first);const sibling=workspace.panes[1];sibling.openRsiSettings();sibling.fillRsiSettings(second);assert(sibling.saveRsiSettings());same(s.rsiSettings,first,'already open sibling charts remain independent');same(sibling.rsiSettings,second);
 workspace.applyLayout('grid-4');same(workspace.panes[2].rsiSettings,second);same(workspace.panes[3].rsiSettings,second);assert(s.persist());assert(s.close());
 await h.open('one');s=w.testStudio();assert.equal(s.workspace.panes.length,4);for(const pane of s.workspace.panes)same(pane.rsiSettings,second,'reopening applies the current preference over older per-pane settings');
 // Cancel, Escape-equivalent close and a defaults preview never change the confirmed preference.
 const remembered=w.localStorage.getItem(KEY),beforeCancel=w.localStorage.getItem(RECORDS);s.openRsiSettings();s.fillRsiSettings(third);s.closeRsiSettings();same(s.rsiSettings,second);assert.equal(w.localStorage.getItem(KEY),remembered);assert.equal(w.localStorage.getItem(RECORDS),beforeCancel);
 s.openRsiSettings();s.action('rsi-defaults');s.closeRsiSettings();same(s.rsiSettings,second);assert.equal(w.localStorage.getItem(KEY),remembered);
 // Confirming an unchanged setting still makes it the last explicitly chosen preference.
 w.localStorage.removeItem(KEY);s.openRsiSettings();assert(s.saveRsiSettings());assert.equal(w.localStorage.getItem(KEY),remembered);
 // A failed record write must not commit the global preference or leak the attempted setting.
 const set=w.Storage.prototype.setItem,rawBeforeFailure=w.localStorage.getItem(RECORDS);s.openRsiSettings();s.fillRsiSettings(third);
 w.Storage.prototype.setItem=function(key,value){if(key===RECORDS)throw new w.DOMException('Full','QuotaExceededError');return set.call(this,key,value)};
 assert.equal(s.saveRsiSettings(),false);same(s.rsiSettings,second);assert.equal(w.localStorage.getItem(KEY),remembered);assert.equal(w.localStorage.getItem(RECORDS),rawBeforeFailure);assert(s.q('.rv-indicator-dialog').open);assert(s.q('[data-rsi-error]').textContent.includes('최근 RSI 설정도 바꾸지'));w.Storage.prototype.setItem=set;s.closeRsiSettings();
 // Preference-only quota failure is reported separately from the successful current-review save.
 s.openRsiSettings();s.fillRsiSettings(third);w.Storage.prototype.setItem=function(key,value){if(key===KEY)throw new w.DOMException('Full','QuotaExceededError');return set.call(this,key,value)};
 assert.equal(s.saveRsiSettings(),false);same(s.rsiSettings,third);same(api.records()[0].reviewStudio.rsiSettings,third);assert.equal(w.localStorage.getItem(KEY),remembered);assert(s.q('[data-rsi-error]').textContent.includes('현재 복기의 RSI는 저장했지만'));assert(s.q('.rv-indicator-dialog').open);w.Storage.prototype.setItem=set;
 assert(s.saveRsiSettings(),'retry stores the common setting without silently losing it');same(JSON.parse(w.localStorage.getItem(KEY)).settings,third);
 // An existing storage recovery guard blocks confirmation before any writes, even if unchanged.
 const guardPref=w.localStorage.getItem(KEY),guardRecords=w.localStorage.getItem(RECORDS),guard=w.assertStorageReady;s.openRsiSettings();w.assertStorageReady=()=>{throw Error('RSI recovery guard fixture')};assert.equal(s.saveRsiSettings(),false);assert.equal(w.localStorage.getItem(KEY),guardPref);assert.equal(w.localStorage.getItem(RECORDS),guardRecords);assert(s.q('[data-rsi-error]').textContent.includes('기존 기록을 불러오지'));w.assertStorageReady=guard;s.closeRsiSettings();assert(s.close());
 // Recovered settings survive a fresh window using the same persisted data.
 h2=await harness();h2.api.replace(plain(api.records()));h2.w.localStorage.setItem(KEY,guardPref);await h2.open('two');same(h2.w.testStudio().rsiSettings,third);assert.deepEqual(h2.errors,[]);h2.dom.window.close();h2=null;
 // Invalid or inaccessible preference storage falls back to each review; opening never repairs/writes records.
 for(const invalid of ['{','null','[]',JSON.stringify({version:2,settings:first}),JSON.stringify({version:1,settings:{...first,period:0}}),JSON.stringify({version:1,settings:{period:7}})]){
  w.localStorage.setItem(KEY,invalid);const recordRaw=w.localStorage.getItem(RECORDS);await h.open('two');s=w.testStudio();same(s.rsiSettings,api.records()[1].reviewStudio.rsiSettings);assert.equal(w.localStorage.getItem(KEY),invalid);assert.equal(w.localStorage.getItem(RECORDS),recordRaw);assert(s.close());
 }
 const get=w.Storage.prototype.getItem;w.Storage.prototype.getItem=function(key){if(key===KEY)throw new w.DOMException('Denied','SecurityError');return get.call(this,key)};const recordRaw=w.localStorage.getItem(RECORDS);await h.open('two');s=w.testStudio();same(s.rsiSettings,api.records()[1].reviewStudio.rsiSettings);assert.equal(w.localStorage.getItem(RECORDS),recordRaw);w.Storage.prototype.getItem=get;assert(s.close());
 assert.deepEqual(h.errors,[]);const coldRecords=w.localStorage.getItem(RECORDS);await coldStart(guardPref,coldRecords);await coldStart('{',coldRecords);h.dom.window.close();h=null;
 console.log('PASS RSI preferences: last explicit confirmation across reviews/reopens/new panes/windows, existing-pane independence, unchanged confirmation, cancel/default-preview isolation, strict malformed/read-error fallback, record-save rollback, preference-only quota feedback/retry, recovery guard and cold-start record preservation');
})().catch(error=>{h?.dom.window.close();h2?.dom.window.close();console.error(error);process.exitCode=1});
