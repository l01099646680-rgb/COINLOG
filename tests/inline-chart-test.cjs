'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://inline-chart-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];let width=2048,height=1135,requests=0,scrolls=0,fullscreen=false;
Object.defineProperty(w,'innerHeight',{get:()=>height});
Object.defineProperty(w.document,'fullscreenElement',{get:()=>fullscreen?w.document.documentElement:null});
w.addEventListener('error',e=>errors.push(e.message));w.HTMLElement.prototype.scrollIntoView=function(){scrolls++};
w.HTMLElement.prototype.getBoundingClientRect=function(){
 if(this.classList.contains('inline-chart-nav'))return {width,height:0,top:0,bottom:0};
 if(this.classList.contains('app-header'))return {width,height:80,top:0,bottom:80};
 if(this.classList.contains('chart-tools')||this.classList.contains('tf-row'))return {width,height:30,top:0,bottom:30};
 if(this.classList.contains('chart-wrap'))return {width:width-48,height:500,top:800,bottom:1300};
 return {width,height:100,top:500,bottom:600};
};
w.fetch=async raw=>{requests++;if(String(raw).startsWith('/okx/'))return {ok:true,json:async()=>({connected:false})};const end=Date.parse('2026-11-18T12:00:00Z');return {ok:true,json:async()=>({code:'0',data:Array.from({length:100},(_,i)=>{const t=end-i*900000,base=.23+Math.sin(i*.12)*.025;return [t,base,base+.003,base-.003,base+.001,100+i]})})}};
w.localStorage.setItem('coinReviewLog_v1',JSON.stringify([{id:'preview',symbol:'TEST',dir:'long',entry:.2743,exit:.2664,stop:.2844,pnl:2,date:'2026-11-18T08:00:00Z',exitDate:'2026-11-18T08:30:00Z',tf:'15m',setup:[],emo:[],mistake:[],thesis:'기존 기록 보존'}]));
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+`idbGet=async()=>null;idbSet=async()=>true;scheduleAutoSync=()=>{};`);
const q=s=>w.document.querySelector(s),flush=()=>new Promise(resolve=>setImmediate(resolve)),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const dimensions=()=>q('#wrap-preview svg').getAttribute('viewBox').split(' ').map(Number).slice(2);
(async()=>{
 q('.tab[data-view=list]').click();const original=w.localStorage.getItem('coinReviewLog_v1');w.toggleChart('preview');await flush();await flush();
 let [W,H]=dimensions();assert.equal(W,1982);assert.equal(H,460);assert(q('#wrap-preview svg').getAttribute('style').includes('height:460px'));assert(scrolls>0,'opening a chart below the viewport should align it beneath the fixed header');
 const rsi=[...q('#wrap-preview').querySelectorAll('text')].find(t=>t.textContent.startsWith('RSI 14'));assert(rsi);assert(+rsi.getAttribute('y')<H);assert.equal(rsi.getAttribute('font-size'),'11');
 assert(q('#wrap-preview').textContent.includes('진입'));assert(q('#wrap-preview').textContent.includes('청산'));assert(q('#wrap-preview').textContent.includes('손절'));
 const previousRequests=requests;for(const nextWidth of [3840,1280,2560]){width=nextWidth;w.dispatchEvent(new w.Event('resize'));await pause(120);[W,H]=dimensions();assert.equal(W,width-66);assert.equal(H,460);assert.equal([...q('#wrap-preview').querySelectorAll('text')].find(t=>t.textContent.startsWith('RSI 14')).getAttribute('font-size'),'11')}
 height=768;w.dispatchEvent(new w.Event('resize'));await pause(120);assert.equal(dimensions()[1],369);assert(dimensions()[1]+80+60+96<=height);
 w.toggleInlineChartSize('preview');assert.equal(dimensions()[1],532);assert.equal(q('[data-inline-size]').textContent,'기본 크기');w.toggleInlineChartSize('preview');assert.equal(dimensions()[1],369);assert.equal(q('[data-inline-size]').textContent,'크게 보기');
 // Fullscreen fills the available height while preserving the exact normal-window layout/preference.
 const normal=q('#wrap-preview svg').outerHTML;fullscreen=true;w.document.dispatchEvent(new w.Event('fullscreenchange'));await pause(120);assert.equal(dimensions()[1],532);assert(q('[data-inline-size]').hidden);
 height=1135;width=2560;w.dispatchEvent(new w.Event('resize'));await pause(120);assert.equal(dimensions()[1],899);assert.equal([...q('#wrap-preview').querySelectorAll('text')].find(t=>t.textContent.startsWith('RSI 14')).getAttribute('font-size'),'11');
 height=2160;w.dispatchEvent(new w.Event('resize'));await pause(120);assert.equal(dimensions()[1],1924);const rsiFull=[...q('#wrap-preview').querySelectorAll('text')].find(t=>t.textContent.startsWith('RSI 14'));assert(dimensions()[1]-Number(rsiFull.getAttribute('y'))<=180);
 fullscreen=false;height=768;w.document.dispatchEvent(new w.Event('fullscreenchange'));await pause(120);assert.equal(dimensions()[1],369);assert.equal(q('#wrap-preview svg').outerHTML,normal);assert(!q('[data-inline-size]').hidden);assert.equal(q('[data-inline-size]').textContent,'크게 보기');
 w.toggleInlineChartSize('preview');const largeHeight=dimensions()[1];fullscreen=true;w.document.dispatchEvent(new w.Event('fullscreenchange'));await pause(120);fullscreen=false;w.document.dispatchEvent(new w.Event('fullscreenchange'));await pause(120);assert.equal(dimensions()[1],largeHeight);assert.equal(q('[data-inline-size]').textContent,'기본 크기');w.toggleInlineChartSize('preview');
 assert.equal(requests,previousRequests,'resize and size changes must use cached candles without new requests');
 q('.tab[data-view=log]').click();width=1920;w.dispatchEvent(new w.Event('resize'));await pause(120);q('.tab[data-view=list]').click();assert.equal(dimensions()[0],1854);assert.equal(requests,previousRequests);
 w.toggleChart('preview');height=900;width=2048;w.toggleChart('preview');assert.equal(dimensions()[1],432);assert.equal(requests,previousRequests);assert.equal(w.localStorage.getItem('coinReviewLog_v1'),original);
 fs.writeFileSync('../tmp/inline-chart-033-preview.svg',q('#wrap-preview svg').outerHTML);
 assert.deepEqual(errors,[]);dom.window.close();console.log('PASS inline chart: bounded height at 1280/2048/2560/3840 widths, constant labels, visible RSI/price guides, header-safe alignment, opt-in large view, cached reflow with no refetch, tab/close/reopen and record retention');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
