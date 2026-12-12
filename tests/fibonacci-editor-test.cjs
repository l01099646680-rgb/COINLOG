'use strict';
// This suite tests editing/persistence; annotated image saving is covered in review-screenshot-test.cjs.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{createCanvas}=require('@napi-rs/canvas');
const html=fs.readFileSync('coinlog.html','utf8'),dom=new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g,''),{url:'https://drawing-test.invalid',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];w.addEventListener('error',event=>errors.push(event.message));
w.HTMLCanvasElement.prototype.getContext=function(){this._canvas=createCanvas(1166,750);return this._canvas.getContext('2d')};
w.HTMLCanvasElement.prototype.setPointerCapture=()=>{};w.HTMLElement.prototype.getBoundingClientRect=()=>({width:1166,height:750,left:64,top:100});w.matchMedia=()=>({matches:false});w.ResizeObserver=class{observe(){}disconnect(){}};
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
w.AbortSignal.timeout=()=>new w.AbortController().signal;w.AbortSignal.any=signals=>signals[0];w.localStorage.setItem('coinReviewMagnet','off');w.prompt=()=>{throw Error('unsupported prompt')};
w.fetch=async raw=>{if(String(raw).startsWith('/okx/'))return {ok:true,json:async()=>({connected:false})};const url=new URL(raw),iv=url.searchParams.get('bar')==='5m'?300000:900000,end=+url.searchParams.get('after');return {ok:true,json:async()=>({code:'0',data:Array.from({length:100},(_,i)=>{const t=Math.floor(end/iv)*iv-(i+1)*iv,base=100+Math.sin(t/iv*.2)*2;return [t,base,base+1,base-.8,base+.3,100+i]})})}};
w.eval([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n')+`
 idbGet=async()=>null;idbSet=async()=>true;scheduleAutoSync=()=>{};
 trades=[{id:'tools',symbol:'BTC',dir:'long',entry:100,exit:101,stop:98,pnl:1,date:'2026-11-18T08:00:00Z',tf:'15m',setup:[],emo:[],mistake:[],thesis:'',lesson:''}];save();window.normalizeTest=normalizeState;
`+fs.readFileSync('review-geometry.js','utf8')+fs.readFileSync('review-fib.js','utf8')+fs.readFileSync('review.js','utf8'));
const q=selector=>w.document.querySelector(selector),click=selector=>q(selector).click(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const state=()=>JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0].reviewStudio;
const persist=()=>w.dispatchEvent(new w.Event('blur'));
const event=(type,x,y,extra={})=>q('#review-studio canvas').dispatchEvent(new w.MouseEvent(type,{bubbles:true,clientX:64+x,clientY:100+y,...extra}));
function tool(name){const group={line:'trend',ray:'trend',extended:'trend',horizontal:'levels',horizontalRay:'levels',vertical:'levels',cross:'levels',fib:'fib',fibExtension:'fib',rect:'shapes',ellipse:'shapes',brush:'shapes'}[name];if(group){click('[data-menu='+group+']');assert.equal(q('.rv-tool-menu').hidden,false)}click('[data-tool='+name+']')}
function draw(name,points=[[240,180],[500,280],[600,150]]){tool(name);const count=w.CoinlogReviewGeometry.required(name);for(const [x,y] of points.slice(0,count)){event('pointerdown',x,y);event('pointerup',x,y)}persist()}
const approx=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const change=(input,value)=>{if(input.type==='checkbox')input.checked=value;else input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}));input.dispatchEvent(new w.Event('change',{bubbles:true}))};
const field=name=>q('[data-fib='+name+']'),row=i=>q('[data-fib-row="'+i+'"]');
const originalEditor=w.CoinlogFibEditor;let studio;w.CoinlogFibEditor=s=>{studio=s;originalEditor(s)};
w.HTMLElement.prototype.getBoundingClientRect=function(){
 if(this.classList.contains('rv-fib-dialog')){const left=parseFloat(this.style.left)||200,top=parseFloat(this.style.top)||20;return {left,top,width:470,height:700,right:left+470,bottom:top+700}}
 if(this.id==='review-studio')return {left:0,top:0,width:1500,height:900,right:1500,bottom:900};
 if(this.hasAttribute('data-color-open'))return {left:320,top:160,width:32,height:32,right:352,bottom:192};
 return {width:1166,height:750,left:64,top:100,right:1230,bottom:850};
};
(async()=>{
 const G=w.CoinlogReviewGeometry;w.openReview('tools');await pause(100);draw('fib');const initial=state().drawings.at(-1);assert.equal(initial.color,'#ffffff');assert.equal(initial.width,1);assert(initial.fibSettings.rows.every(r=>r.color==='#ffffff'));assert.equal(initial.fibSettings.rows.filter(r=>r.enabled).length,13);
 click('[data-act=properties]');assert(q('.rv-fib-dialog[open]'));assert(!q('.rv-fib-dialog button[type=submit]'));assert.equal(q('[data-fib-tab=style]').getAttribute('aria-selected'),'true');
 // Swatches and range sliders update the chart without a form submission.
 click('[data-color-open="fib:all"]');click('[data-swatch="#ef3354"]');persist();assert(state().drawings.at(-1).fibSettings.rows.every(r=>r.color==='#ef3354'));assert.equal(q('[data-color-palette]').parentElement,q('.rv-fib-dialog'));
 change(row(0).querySelector('[data-level-value]'),'.123');persist();assert.equal(state().drawings.at(-1).fibSettings.rows[0].value,.123);
 click('[data-fib-cancel]');assert(!q('.rv-fib-dialog'));assert.equal(q('[data-color-palette]').parentElement.id,'review-studio');assert.equal(state().drawings.at(-1).fibSettings.rows[0].value,.123,'closing retains live changes');
 click('[data-act=fib-levels]');change(row(0).querySelector('[data-level-value]'),'.382');persist();assert(q('[data-fib-error]').textContent.includes('서로 다른'));assert.equal(state().drawings.at(-1).fibSettings.rows[0].value,.123);change(row(0).querySelector('[data-level-value]'),'0');
 change(row(1).querySelector('[data-level-value]'),'.25');change(row(1).querySelector('[data-level-enabled]'),true);change(row(1).querySelector('[data-level-text]'),'<지지> 확인');
 click('[data-color-open="fib:row:1"]');change(q('[data-palette-opacity]'),'55');click('[data-swatch="#2962ff"]');persist();assert.equal(state().drawings.at(-1).fibSettings.rows[1].color,'#2962ff');assert.equal(state().drawings.at(-1).fibSettings.rows[1].opacity,.55);
 change(field('trendLine'),true);change(field('trendWidth'),'4');change(field('trendDash'),'dotted');click('[data-color-open="fib:trend"]');change(q('[data-palette-opacity]'),'60');click('[data-swatch="#ef3354"]');
 for(const [name,value] of [['width','2'],['dash','dashed'],['extend','both'],['background',true],['backgroundOpacity','19'],['reverse',true],['showPrices',false],['levelFormat','percents'],['labelH','right'],['labelV','bottom'],['textH','left'],['textV','top'],['fontSize','18']])change(field(name),value);
 const slider=field('backgroundOpacity'),beforeDrag=studio.history.length;for(let i=0;i<240;i++){slider.value=String(i%40);slider.dispatchEvent(new w.Event('input',{bubbles:true}))}assert(studio.history.length-beforeDrag<=1,'one range gesture must not create hundreds of undo snapshots');change(slider,'19');
 click('[data-fib-text-toggle]');assert(q('[data-fib-rows]').classList.contains('with-text'));assert(!q('.rv-fib-dialog script'));
 const header=q('[data-fib-drag]');header.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,clientX:230,clientY:35}));w.document.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,cancelable:true,clientX:130,clientY:60}));w.document.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true,clientX:130,clientY:60}));assert.equal(parseFloat(q('.rv-fib-dialog').style.left),100);assert.equal(Number(row(1).querySelector('[data-level-value]').value),.25);
 click('[data-fib-tab=coordinates]');assert(q('[data-fib-panel=style]').hidden);const exactTime=initial.a.t;change(q('[data-fib-anchor-price=a]'),'98.25');persist();assert.equal(state().drawings.at(-1).a.p,98.25);assert.equal(state().drawings.at(-1).a.t,exactTime);
 click('[data-fib-tab=visibility]');change(q('[data-fib-frame="5m"]'),false);assert.equal(q('[data-fib-all-frames]').checked,false);persist();const edited=state().drawings.at(-1);assert(!G.onMarket(edited,'5m','okx'));assert(G.onMarket(edited,'1H','okx'));assert(!G.onMarket(edited,'1H','binance'));
 const originalSet=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(key==='coinReviewFibTemplate')throw Error('quota');return originalSet.call(this,key,value)};change(q('[data-fib-template]'),'save');assert(q('[data-fib-error]').textContent.includes('저장 공간'));assert.equal(w.localStorage.getItem('coinReviewFibTemplate'),null);w.Storage.prototype.setItem=originalSet;change(q('[data-fib-template]'),'save');assert(w.localStorage.getItem('coinReviewFibTemplate'));assert(q('[data-fib-error]').textContent.includes('저장했어요'));
 assert(edited.reverse&&edited.extendLeft&&edited.extendRight);assert.equal(edited.fill,.19);assert.equal(edited.width,2);assert.equal(edited.fibSettings.fontSize,18);assert.equal(edited.fibSettings.rows[1].text,'<지지> 확인');
 const transform={x:t=>(t-edited.a.t)/(edited.b.t-edited.a.t)*600+100,y:p=>350-(p-98)*60,bounds:{left:0,right:900,top:0,bottom:600},interval:900000,price:String};
 const shape=G.geometry(edited,transform),label=shape.labels.find(l=>l.level===.25&&!l.fibText),text=shape.labels.find(l=>l.fibText),blue=shape.segments.find(l=>l.color==='#2962ff');assert.equal(label.text,'25%');assert.equal(label.align,'right');assert.equal(label.baseline,'top');assert.equal(label.fontSize,18);assert.equal(text.text,'<지지> 확인');assert.equal(text.align,'left');assert.equal(text.baseline,'bottom');assert.equal(blue.opacity,.55);assert.equal(blue.a.x,0);assert.equal(blue.b.x,900);assert(shape.segments.some(s=>s.width===4&&s.color==='#ef3354'&&s.opacity===.6&&s.dash[0]===2));
 const clean=w.normalizeTest({trades:[JSON.parse(w.localStorage.getItem('coinReviewLog_v1'))[0]]}).trades[0].reviewStudio;assert.deepEqual(JSON.parse(JSON.stringify(clean.drawings.at(-1).fibSettings)),edited.fibSettings);
 click('[data-fib-cancel]');click('[data-act=undo]');persist();assert(G.onMarket(state().drawings.at(-1),'5m','okx'));click('[data-act=redo]');persist();assert.deepEqual(state().drawings.at(-1),edited);
 draw('fib',[[330,360],[640,180]]);assert.deepEqual(state().drawings.at(-1).fibSettings,edited.fibSettings);assert.notDeepEqual(state().drawings.at(-1).a,edited.a);
 click('[data-act=fib-levels]');change(q('[data-fib-template]'),'photo');assert.equal(field('fontSize').value,'12');persist();assert.equal(state().drawings.at(-1).color,'#ffffff');change(q('[data-fib-template]'),'saved');assert.equal(field('fontSize').value,'18');
 for(let i=20;i<24;i++)click('[data-fib-add]');assert(q('[data-fib-add]').disabled);persist();assert.equal(state().drawings.at(-1).fibSettings.rows.length,24);click('[data-level-remove]');q('.rv-fib-dialog').dispatchEvent(new w.Event('cancel',{cancelable:true}));persist();assert.equal(state().drawings.at(-1).fibSettings.rows.length,23,'Escape retains valid live edits');
 const saved=state().drawings;click('[data-act=close-only]');w.openReview('tools');await pause(100);assert.deepEqual(state().drawings,saved);const legacy=G.make('fib',[{t:10,p:20},{t:30,p:80}],{src:'okx',tf:'15m',color:'#aabbcc',fill:.08});assert.equal(G.geometry(legacy,{x:t=>t,y:p=>p,bounds:{left:0,right:100,top:0,bottom:100}}).labels[0].text,'0.0%  80');assert.equal(G.fibSettings(legacy).trendLine,true);
 assert.deepEqual(errors,[]);click('[data-act=close-only]');dom.window.close();console.log('PASS live Fibonacci: white 1px defaults, immediate swatches/opacity/levels/text/styles/coordinates/visibility, invalid-value protection, input retention, bounded undo during sliders, draggable dialog, close/Escape retention, immediate templates with quota failure, undo/redo and saved compatibility');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
