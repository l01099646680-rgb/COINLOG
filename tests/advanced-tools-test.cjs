const assert=require('node:assert/strict'),G=require('../review-geometry.js');
const bars=Array.from({length:100},(_,i)=>({t:i*10,o:100+i,h:102+i,l:99+i,c:101+i,v:i+1}));const T={x:t=>t,y:p=>400-p,bounds:{left:0,right:1000,top:0,bottom:500},interval:10,price:n=>n.toFixed(2),bars};
const points=Array.from({length:8},(_,i)=>({t:50+i*100,p:100+(i%2?30:-10)+i*5}));
for(const tool of Object.keys(G.catalog)){const n=Math.min(G.required(tool),8),d=G.make(tool,points.slice(0,n),{src:'okx',tf:'15m'}),s=G.geometry(d,T);assert(s.segments.length||s.labels.length,tool+' draws');for(const l of s.segments)for(const p of [l.a,l.b])assert(Number.isFinite(p.x)&&Number.isFinite(p.y),tool);assert(G.hit(d,{x:T.x(d.a.t),y:T.y(d.a.p)},T),tool+' selectable');assert.deepEqual(G.geometry(JSON.parse(JSON.stringify(d)),T),s,tool+' survives JSON');for(const n of [1,2])G.geometry(G.make(tool,points.slice(0,n)),T)}
const v=G.geometry(G.make('vwap',[{t:0,p:100}]),T),end=v.segments.at(-1).b;const expected=bars.reduce((s,b)=>s+(b.h+b.l+b.c)/3*b.v,0)/bars.reduce((s,b)=>s+b.v,0);assert(Math.abs(end.y-T.y(expected))<1e-8);
const position=G.geometry(G.make('longPosition',[{t:100,p:100},{t:200,p:90},{t:300,p:120}]),T);assert(position.labels.some(l=>l.text.includes('2.00')));
console.log('PASS '+Object.keys(G.catalog).length+' advanced tools: finite geometry, hit tests, persistence, incomplete previews, VWAP and position math');

const marker=G.make('highlighter',points.slice(0,3),{width:2});assert.equal(marker.width,2);assert.equal(G.geometry(marker,T).segments[0].width,12);
