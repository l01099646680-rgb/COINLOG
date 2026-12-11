'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
 const scope='https://l01099646680-rgb.github.io/COINLOG/',handlers={},removed=[],adds=[],waits=[];
 let offline=false,claimed=false,skipped=false;
 const context={URL,Request,Response,Set,self:{registration:{scope},clients:{claim:async()=>{claimed=true}},skipWaiting:async()=>{skipped=true},addEventListener:(name,fn)=>handlers[name]=fn},caches:{open:async()=>({addAll:async rs=>adds.push(...rs),put:async()=>{}}),keys:async()=>['pwa-shell:'+scope+':v1','pwa-shell:'+scope+':2026-12-04-paint-markers-v1','other-app:records'],delete:async key=>removed.push(key),match:async key=>new Response('cached '+key)},fetch:async request=>{if(offline)throw Error('offline');return new Response('live '+request.url)}};
 vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../sw.js'),'utf8'),context);handlers.install({waitUntil:p=>waits.push(p)});await Promise.all(waits);assert(skipped);assert(adds.some(r=>r.url===scope+'review-fib.js'));assert(adds.some(r=>r.url===scope+'coinlog.html'));assert(adds.every(r=>r.cache==='reload'));
 handlers.activate({waitUntil:p=>waits.push(p)});await Promise.all(waits);assert(claimed);assert.deepEqual(removed,['pwa-shell:'+scope+':v1','pwa-shell:'+scope+':2026-12-04-paint-markers-v1']);
 let response;handlers.fetch({request:new Request(scope+'coinlog.html?update=20261127'),respondWith:p=>response=p,waitUntil(){}});assert((await(await response).text()).startsWith('live'));
 offline=true;handlers.fetch({request:new Request(scope+'coinlog.html'),respondWith:p=>response=p,waitUntil(){}});assert.equal(await(await response).text(),'cached '+scope+'coinlog.html');
 response=null;handlers.fetch({request:new Request('https://sync.invalid/data'),respondWith:p=>response=p});assert.equal(response,null);handlers.fetch({request:new Request(scope+'data',{method:'POST'}),respondWith:p=>response=p});assert.equal(response,null);
 console.log('PASS service worker: complete new shell cached with reload, obsolete same-app cache only removed, records and other apps untouched, query refresh and offline fallback, sync APIs never intercepted');
})().catch(e=>{console.error(e);process.exitCode=1});

