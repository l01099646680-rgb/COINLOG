'use strict';
const assert=require('node:assert/strict'),G=require('../review-geometry.js');
const transform={x:t=>t,y:p=>p,bounds:{left:0,right:100,top:0,bottom:100},interval:10,price:n=>n.toFixed(2)};
const p=(t,p)=>({t,p}),make=(tool,points)=>G.make(tool,points,{tf:'15m',src:'okx',color:'#ffcc66'});
assert.deepEqual(G.wrapText('ABCDEFG\n한글글자',3,text=>Array.from(text).length),['ABC','DEF','G','한글글','자']);
const textBox=make('text',[p(10,20),p(60,70)]);textBox.text='상자';assert(textBox.box);assert.equal(G.geometry(textBox,transform).handles.length,8);assert(G.hit(textBox,{x:40,y:45},transform));assert(!G.hit(textBox,{x:90,y:90},transform));textBox.boxBorder=false;assert.equal(G.geometry(textBox,transform).segments.length,0);assert(G.hit(textBox,{x:40,y:45},transform));
const approx=(actual,expected)=>assert(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
const ray=make('ray',[p(20,20),p(40,40)]),extended=make('extended',[p(20,20),p(40,40)]);
assert.deepEqual(G.geometry(ray,transform).segments[0].a,{x:20,y:20});assert.deepEqual(G.geometry(ray,transform).segments[0].b,{x:100,y:100});
assert.deepEqual(G.geometry(extended,transform).segments[0].a,{x:0,y:0});
assert(G.hit(ray,{x:90,y:90},transform));assert(!G.hit(ray,{x:0,y:0},transform));
const horizontal=G.geometry(make('horizontal',[p(40,35)]),transform).segments[0];assert.equal(horizontal.a.x,0);assert.equal(horizontal.b.x,100);
const horizontalRay=G.geometry(make('horizontalRay',[p(40,35)]),transform).segments[0];assert.equal(horizontalRay.a.x,40);assert.equal(horizontalRay.b.x,100);
const vertical=G.geometry(make('vertical',[p(40,35)]),transform).segments[0];assert.equal(vertical.a.y,0);assert.equal(vertical.b.y,100);
const fib=make('fib',[p(10,100),p(50,200)]);approx(G.fibPrice(fib,0),200);approx(G.fibPrice(fib,.618),138.2);approx(G.fibPrice(fib,1),100);
fib.reverse=true;approx(G.fibPrice(fib,.618),161.8);
const down=make('fib',[p(10,200),p(50,100)]);approx(G.fibPrice(down,.618),161.8);
const extension=make('fibExtension',[p(10,100),p(50,200),p(70,150)]);approx(G.fibPrice(extension,1.618),311.8);extension.reverse=true;approx(G.fibPrice(extension,1.618),-11.8);
const channel=make('channel',[p(10,10),p(50,50),p(30,40)]);const channelShape=G.geometry(channel,transform);assert.equal(channelShape.segments.length,3);assert.equal(channelShape.segments[1].a.y,20);assert.equal(channelShape.segments[1].b.y,60);
channel.extendRight=true;assert.equal(G.geometry(channel,transform).segments[0].b.x,100);
// Extensions refer to the left/right of the chart, including right-to-left channels.
const reverseChannel=make('channel',[p(80,50),p(40,40),p(60,65)]);reverseChannel.extendLeft=true;
let reverseShape=G.geometry(reverseChannel,transform);assert.equal(Math.min(reverseShape.segments[0].a.x,reverseShape.segments[0].b.x),0);assert.equal(Math.max(reverseShape.segments[0].a.x,reverseShape.segments[0].b.x),80);
reverseChannel.extendRight=true;reverseChannel.midline=false;reverseShape=G.geometry(reverseChannel,transform);assert.equal(reverseShape.segments.length,2);assert.equal(Math.max(reverseShape.segments[0].a.x,reverseShape.segments[0].b.x),100);
for(const polygon of reverseShape.polygons)for(const point of polygon)assert(point.x>=0&&point.x<=100&&point.y>=0&&point.y<=100);
const backwardRay=make('ray',[p(80,50),p(40,40)]);assert.equal(G.geometry(backwardRay,transform).segments[0].b.x,0);
for(const tool of ['line','ray','extended','horizontal','horizontalRay','vertical','cross','channel','fib','fibExtension','rect','ellipse','brush','measure']){
 const d=make(tool,[p(10,20),p(50,60),p(70,30)]);assert(G.onMarket(d,'1H','okx'),tool);assert(!G.onMarket(d,'1H','binance'),tool);
 d.scope='timeframe';assert(!G.onMarket(d,'1H','okx'));assert(G.onMarket(d,'15m','okx'));
}
for(const tool of ['arrow','text']){const d=make(tool,[p(10,20),p(50,60)]);assert(!G.onMarket(d,'1H','okx'));assert(G.onMarket(d,'15m','okx'));d.scope='all';assert(G.onMarket(d,'1H','okx'))}
const noLabels=make('fib',[p(10,20),p(50,60)]);noLabels.showLabels=false;assert.equal(G.geometry(noLabels,transform).labels.length,0);
const rich=make('fib',[p(10,20),p(50,80)]);rich.fibSettings=G.fibDefaults();rich.fibSettings.rows=[{value:0,enabled:true,color:'#112233',opacity:.4,text:'지지선'},{value:.5,enabled:false,color:'#445566',opacity:1,text:''},{value:1,enabled:true,color:'#778899',opacity:.8,text:''}];
let richShape=G.geometry(rich,transform);assert.equal(richShape.segments.length,2);assert.equal(richShape.segments[0].color,'#112233');assert.equal(richShape.labels[0].text,'0 (80.00)');assert.equal(richShape.polygonStyles[0].color,'#778899');
rich.fibSettings.showLevels=false;assert.equal(G.geometry(rich,transform).labels[0].text,'80.00');rich.fibSettings.showPrices=false;richShape=G.geometry(rich,transform);assert.equal(richShape.labels.length,1);assert.equal(richShape.labels[0].text,'지지선');rich.fibSettings.showText=false;assert.equal(G.geometry(rich,transform).labels.length,0);
rich.fibSettings.showLevels=true;rich.fibSettings.levelFormat='percents';assert.equal(G.geometry(rich,transform).labels[0].text,'0%');assert(!G.geometry(rich,transform).segments.some(s=>s.fibLevel===.5));
const bars=[{t:100,o:10,h:12,l:9,c:11},{t:200,o:14,h:16,l:13,c:15}],snapTransform={x:t=>(t-100)*2,y:p=>p*10};
const near=G.snap(p(100.2,12.1),bars,snapTransform,'weak');assert(near.snapped);assert.equal(near.field,'h');assert.deepEqual(near.point,p(100,12));
assert(!G.snap(p(100.2,30),bars,snapTransform,'weak').snapped);assert(G.snap(p(100.2,30),bars,snapTransform,'strong').snapped);assert(!G.snap(p(100.2,12.1),bars,snapTransform,'off').snapped);
const ellipse=make('ellipse',[p(20,20),p(70,60)]);assert(G.hit(ellipse,{x:45,y:40},transform));assert(!G.hit(ellipse,{x:90,y:90},transform));
const measure=make('measure',[p(10,20),p(60,30)]);assert(G.geometry(measure,transform).labels[0].text.includes('+50.00%'));assert(G.geometry(measure,transform).labels[0].text.includes('5봉'));
assert.equal(G.geometry(make('brush',[p(1,1),p(2,5),p(8,9)]),transform).segments.length,2);
// Older clients accept these base types and preserve advanced fields via object spread.
for(const tool of ['ray','extended','vertical','cross','channel','fib','fibExtension','ellipse','horizontalRay','brush','measure']){
 const d=make(tool,[p(10,20),p(50,60),p(70,30)]),copy=JSON.parse(JSON.stringify(d));
 assert(['line','horizontal','arrow','rect','text'].includes(copy.type));assert(G.point(copy.a));if(['line','arrow','rect'].includes(copy.type))assert(G.point(copy.b));assert.equal(G.kind(copy),tool);
}
for(const line of [G.clipLine({x:50,y:50},{x:50,y:50},transform.bounds,true,true),G.clipLine({x:20,y:120},{x:40,y:120},transform.bounds,true,true)])if(line)assert(line.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.y)));
console.log('PASS drawing geometry: weak/strong/off OHLC magnets, ray/extended clipping and hit testing, support-line variants, parallel channel, ascending/descending/reversed Fibonacci, extension ratios, ellipse/brush/measurement, legacy base-type compatibility');
