'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://pager-test.invalid',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,errors=[];
w.addEventListener('error',e=>errors.push(e.message));w.HTMLElement.prototype.scrollIntoView=()=>{};w.fetch=async()=>({ok:true,json:async()=>({connected:false})});
const records=Array.from({length:1157},(_,i)=>({id:'page_'+i,symbol:i===1156?'UNIQUE':'BTC',dir:'long',date:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),entry:100,exit:101,setup:[],emo:[],mistake:[]}));w.localStorage.setItem('coinReviewLog_v1',JSON.stringify(records));
w.localStorage.setItem('coinPeriodV1',JSON.stringify({mode:'all'}));
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+'\n window.setPagerRecords=value=>{trades=value;renderList()};');
const q=s=>w.document.querySelector(s),numbers=()=>[...w.document.querySelectorAll('#list-page-numbers button')].filter(b=>/^\d+$/.test(b.textContent)).map(b=>Number(b.textContent));
try{
 q('.tab[data-view=list]').click();const saved=w.localStorage.getItem('coinReviewLog_v1');assert.deepEqual(numbers(),[1,2,3,4,5,6,7,8,9,10]);assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,50);assert(q('#list-first').disabled);
 q('[data-page="6"]').click();assert.equal(q('[aria-current=page]').textContent,'7');q('#list-last').click();assert.equal(q('[aria-current=page]').textContent,'24');assert.deepEqual(numbers(),[21,22,23,24]);assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,7);assert(q('#list-last').disabled&&q('#list-next').disabled);
 q('#list-first').click();assert.equal(q('[aria-current=page]').textContent,'1');q('[aria-label="다음 10페이지"]').click();assert.deepEqual(numbers(),[11,12,13,14,15,16,17,18,19,20]);q('[aria-label="이전 10페이지"]').click();assert.equal(q('[aria-current=page]').textContent,'10');q('#list-next').click();assert.equal(q('[aria-current=page]').textContent,'11');q('#list-prev').click();assert.equal(q('[aria-current=page]').textContent,'10');
 q('#flt-search').value='UNIQUE';q('#flt-search').dispatchEvent(new w.Event('input'));assert(q('#list-pagination').hidden);assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,1);q('#flt-search').value='';q('#flt-search').dispatchEvent(new w.Event('input'));assert.equal(q('[aria-current=page]').textContent,'1');assert.equal(w.localStorage.getItem('coinReviewLog_v1'),saved);assert.deepEqual(errors,[]);
 w.setPagerRecords(records.slice(0,80));assert.deepEqual(numbers(),[1,2]);q('#list-last').click();assert.equal(w.document.querySelectorAll('#trade-list>.trade').length,30);
 console.log('PASS pagination: 10 numbered pages, first/last, next/previous groups and pages, final partial page, two-page case, filter reset and unchanged records');
}finally{dom.window.close()}
