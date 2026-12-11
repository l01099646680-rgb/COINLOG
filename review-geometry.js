/* Pure drawing geometry. Advanced tools retain a legacy base type for older clients. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CoinlogReviewGeometry=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const names={select:'선택',line:'추세선',ray:'반직선',extended:'연장선',horizontal:'수평선',horizontalRay:'수평 반직선',shortLine:'짧은 가로선',circle:'원 표시',paintRect:'사각형 표시',vertical:'수직선',cross:'십자선',channel:'평행 채널',fib:'피보나치 되돌림',fibExtension:'피보나치 확장',rect:'사각형',ellipse:'타원',arrow:'화살표',text:'텍스트',brush:'브러시',measure:'가격·기간 측정',eraser:'지우개'};
const fibDefault=[0,.236,.382,.5,.618,.786,1,1.272,1.618],extensionDefault=[0,.618,1,1.272,1.618,2,2.618];
const finite=Number.isFinite,point=p=>p&&finite(p.t)&&finite(p.p),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const legacyFibFrames=['1m','5m','15m','30m','1H','4H','1D'];
function allFibFrames(settings){return settings?.timeframesAll===true||(settings?.timeframesAll===undefined&&Array.isArray(settings?.timeframes)&&legacyFibFrames.every(tf=>settings.timeframes.includes(tf)))}
function kind(d){return names[d.tool]?d.tool:d.type}
function pane(d){return ['rsi','volume'].includes(d?.pane)?d.pane:'price'}
function shared(d){return d.scope==='all'||(d.scope!=='timeframe'&&!['arrow','text'].includes(kind(d)))}
function onMarket(d,tf,src){return d.src===src&&(d.scope==='frames'?Array.isArray(d.timeframes)&&d.timeframes.includes(tf):shared(d)||d.tf===tf)&&(!['fib','fibExtension'].includes(kind(d))||!Array.isArray(d.fibSettings?.timeframes)||allFibFrames(d.fibSettings)||d.fibSettings.timeframes.includes(tf))}
function baseType(tool){return ['horizontal','horizontalRay','shortLine'].includes(tool)?'horizontal':['rect','ellipse','circle','paintRect'].includes(tool)?'rect':['arrow','text'].includes(tool)?tool:'line'}
function required(tool){return ['horizontal','horizontalRay','shortLine','circle','paintRect','vertical','cross'].includes(tool)?1:['channel','fibExtension'].includes(tool)?3:2}
function make(tool,points,style={}){
 const d={type:baseType(tool),tool,a:{...points[0]},...style};
 if(d.type!=='horizontal'&&tool!=='text')d.b={...(points[1]||points[0])};
 if(tool==='text'&&points[1]){d.b={...points[1]};d.box=true}
 if(required(tool)===3)d.c={...points[2]};
 if(tool==='brush'){d.points=points.map(p=>({...p}));d.b={...points.at(-1)}}
 if(tool==='fib'||tool==='fibExtension')d.levels=(tool==='fib'?fibDefault:extensionDefault).slice();
 return d;
}
const photoRatios=[0,.236,.382,.5,.618,.786,1,1.618,2.618,1.382,1.5,1.272,1.13,2.272,2.13,2,3,2.382,3.414,4];
const photoEnabled=new Set([0,.382,.5,.618,1,1.618,2.618,1.382,1.13,2.13,2,3,2.382]);
function fibDefaults(tool='fib',preset='photo'){
 const ratios=preset==='photo'?photoRatios:tool==='fibExtension'?extensionDefault:fibDefault;
 return {rows:ratios.map(value=>({value,enabled:preset!=='photo'||photoEnabled.has(value),color:'#ffffff',opacity:1,text:''})),trendLine:false,trendColor:'#ffffff',trendOpacity:1,trendWidth:1,trendDash:'dashed',showPrices:true,showLevels:true,levelFormat:'values',labelH:'left',labelV:'middle',showText:true,textH:'center',textV:'middle',fontSize:12,backgroundOpacity:.12};
}
function fibSettings(d){
 const defaults=fibDefaults(kind(d)),saved=d.fibSettings;
 if(saved&&Array.isArray(saved.rows))return {...defaults,...saved,...(allFibFrames(saved)?{timeframesAll:true,timeframes:[...legacyFibFrames,'1W','1M']} : {}),rows:saved.rows.slice(0,24).filter(row=>row&&finite(row.value)&&Math.abs(row.value)<=20).map(row=>({text:'',color:d.color||'#b7a3a9',opacity:1,enabled:true,...row}))};
 return {...defaults,rows:levels(d).map(value=>({value,enabled:true,color:d.color||'#f5c76b',opacity:1,text:''})),trendLine:true,trendColor:d.color||'#f5c76b',trendWidth:d.width||2,showPrices:d.showLabels!==false,showLevels:d.showLabels!==false,levelFormat:kind(d)==='fib'?'percents':'values',labelH:'right',labelV:'top',fontSize:11,backgroundOpacity:d.fill||.08};
}
function levels(d){const input=Array.isArray(d.fibSettings?.rows)?d.fibSettings.rows.filter(row=>row&&row.enabled!==false).map(row=>row.value):Array.isArray(d.levels)?d.levels:(kind(d)==='fibExtension'?extensionDefault:fibDefault);return [...new Set(input.filter(n=>finite(n)&&Math.abs(n)<=20))].slice(0,24).sort((a,b)=>a-b)}
function fibPrice(d,ratio){if(kind(d)==='fibExtension')return d.c.p+(d.b.p-d.a.p)*ratio*(d.reverse?-1:1);return d.reverse?d.a.p+(d.b.p-d.a.p)*ratio:d.b.p+(d.a.p-d.b.p)*ratio}
function extensions(d){const tool=kind(d),backward=tool==='ray'&&d.b?.t<d.a?.t;return {left:d.extendLeft??(tool==='extended'||tool==='horizontal'||backward),right:d.extendRight??((tool==='ray'&&!backward)||['extended','horizontal','horizontalRay','fib','fibExtension'].includes(tool))}}
function clipLine(a,b,r,left=false,right=false){
 const dx=b.x-a.x,dy=b.y-a.y;let lo=left?-Infinity:0,hi=right?Infinity:1;
 for(const [v,d,min,max] of [[a.x,dx,r.left,r.right],[a.y,dy,r.top,r.bottom]]){
  if(Math.abs(d)<1e-12){if(v<min||v>max)return null;continue}
  const p=(min-v)/d,q=(max-v)/d;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));if(lo>hi)return null;
 }
 if(dx===0&&dy===0)return [a,b];
 if(!finite(lo)||!finite(hi))return null;
 return [{x:a.x+dx*lo,y:a.y+dy*lo},{x:a.x+dx*hi,y:a.y+dy*hi}];
}
function distance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,u=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy)}
function wrapText(text,width,measure){
 const lines=[];for(const paragraph of String(text).split(/\r?\n/)){let line='';for(const char of Array.from(paragraph)){if(line&&measure(line+char)>width){lines.push(line.trimEnd());line=char===' '?'':char}else line+=char}lines.push(line)}return lines;
}
function boxHandles(box){
 const {left:x,top:y,width:w,height:h}=box;
 return [['nw',x,y],['n',x+w/2,y],['ne',x+w,y],['e',x+w,y+h/2],['se',x+w,y+h],['s',x+w/2,y+h],['sw',x,y+h],['w',x,y+h/2]].map(([name,x,y])=>({name,x,y,resize:true,cursor:['nw','se'].includes(name)?'nwse-resize':['ne','sw'].includes(name)?'nesw-resize':['n','s'].includes(name)?'ns-resize':'ew-resize'}));
}
function handleAt(shape,p,tolerance=11){return shape.handles.filter(h=>Math.hypot(h.x-p.x,h.y-p.y)<=tolerance).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]||null}
function resizeBox(box,name,p,bounds,minWidth=60,minHeight=32){
 let left=box.left,right=left+box.width,top=box.top,bottom=top+box.height;
 minWidth=Math.min(minWidth,Math.max(1,right-bounds.left),Math.max(1,bounds.right-left));minHeight=Math.min(minHeight,Math.max(1,bottom-bounds.top),Math.max(1,bounds.bottom-top));
 if(name.includes('w'))left=clamp(p.x,bounds.left,right-minWidth);
 if(name.includes('e'))right=clamp(p.x,left+minWidth,bounds.right);
 if(name.includes('n'))top=clamp(p.y,bounds.top,bottom-minHeight);
 if(name.includes('s'))bottom=clamp(p.y,top+minHeight,bounds.bottom);
 return {left,top,width:right-left,height:bottom-top};
}
function clipPolygon(points,r){
 for(const [axis,edge,sign] of [['x',r.left,1],['x',r.right,-1],['y',r.top,1],['y',r.bottom,-1]]){
  const input=points;points=[];if(!input.length)break;let a=input.at(-1),insideA=(a[axis]-edge)*sign>=0;
  for(const b of input){const insideB=(b[axis]-edge)*sign>=0;if(insideA!==insideB){const u=(edge-a[axis])/(b[axis]-a[axis]);points.push({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u})}if(insideB)points.push(b);a=b;insideA=insideB}
 }
 return points;
}
function nearestBar(bars,time){let lo=0,hi=bars.length;while(lo<hi){const mid=(lo+hi)>>>1;if(bars[mid].t<time)lo=mid+1;else hi=mid}return lo}
function snap(raw,bars,transform,mode='weak',radius=14){
 if(mode==='off'||!bars.length||!point(raw))return {point:raw,snapped:false};
 const i=nearestBar(bars,raw.t),mouse={x:transform.x(raw.t),y:transform.y(raw.p)};let best=null;
 for(const index of [i-1,i]){const bar=bars[index];if(!bar)continue;for(const field of ['o','h','l','c']){if(!finite(bar[field]))continue;const p={t:bar.t,p:bar[field]},dist=Math.hypot(transform.x(p.t)-mouse.x,transform.y(p.p)-mouse.y);if(!best||dist<best.distance)best={point:p,snapped:true,field,distance:dist}}}
 return best&&(mode==='strong'||best.distance<=radius)?best:{point:raw,snapped:false};
}
function geometry(d,transform){
 const result={segments:[],polygons:[],polygonStyles:[],labels:[],handles:[]};if(!point(d.a))return result;
 const tool=kind(d),r=transform.bounds,xy=p=>({x:transform.x(p.t),y:transform.y(p.p)}),a=xy(d.a),b=point(d.b)?xy(d.b):a,c=point(d.c)?xy(d.c):null,extend=extensions(d),direction=b.x<a.x?{left:extend.right,right:extend.left}:extend;
 const segment=(p,q,extra={})=>{if(![p.x,p.y,q.x,q.y].every(finite))return;const clipped=clipLine(p,q,r,!!extra.left,!!extra.right);if(clipped)result.segments.push({a:clipped[0],b:clipped[1],...extra})};
 result.handles=[{name:'a',...a}];if(point(d.b)&&required(tool)>1)result.handles.push({name:'b',...b});if(c)result.handles.push({name:'c',...c});
 if(['line','ray','extended','arrow'].includes(tool)){
  segment(a,b,direction);
  if(tool==='arrow'){const angle=Math.atan2(b.y-a.y,b.x-a.x);for(const sign of [-1,1])segment(b,{x:b.x-12*Math.cos(angle+sign*.5),y:b.y-12*Math.sin(angle+sign*.5)})}
 }else if(tool==='shortLine'){
  const half=clamp(d.markerSize||18,6,160)/2;segment({x:a.x-half,y:a.y},{x:a.x+half,y:a.y});
 }else if(tool==='circle'){
  const rx=clamp(d.markerWidth||d.markerSize||28,6,4096)/2,ry=clamp(d.markerHeight||d.markerSize||28,6,4096)/2,count=Math.max(48,Math.min(256,Math.ceil(Math.max(rx,ry)/3))),points=Array.from({length:count},(_,i)=>({x:a.x+rx*Math.cos(i*Math.PI*2/count),y:a.y+ry*Math.sin(i*Math.PI*2/count)}));
  result.circleBox={left:a.x-rx,top:a.y-ry,width:rx*2,height:ry*2};result.handles.push(...boxHandles(result.circleBox));
  result.polygons.push(points);points.forEach((p,i)=>segment(p,points[(i+1)%points.length]));
 }else if(tool==='paintRect'){
  const width=clamp(d.markerWidth||72,6,4096),height=clamp(d.markerHeight||40,6,4096);
  const left=a.x-width/2,top=a.y-height/2,right=left+width,bottom=top+height;
  result.markerBox={left,top,width,height};
  result.handles=boxHandles(result.markerBox);
  const corners=[{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom}];
  result.polygons.push(corners);
  corners.forEach((corner,i)=>segment(corner,corners[(i+1)%corners.length]));
 }else if(tool==='horizontal'||tool==='horizontalRay')segment(a,{x:a.x+1,y:a.y},extend);
 else if(tool==='vertical')segment(a,{x:a.x,y:a.y+1},{left:true,right:true});
 else if(tool==='cross'){segment(a,{x:a.x+1,y:a.y},{left:true,right:true});segment(a,{x:a.x,y:a.y+1},{left:true,right:true})}
 else if(tool==='rect'||tool==='measure'){
  const points=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];result.polygons.push(points);points.forEach((p,i)=>segment(p,points[(i+1)%4]));
  if(tool==='rect'){result.rectBox={left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y)};result.handles=boxHandles(result.rectBox)}
  if(tool==='measure'){const dp=d.b.p-d.a.p,percent=d.a.p?dp/Math.abs(d.a.p)*100:0,bars=Math.round(Math.abs(d.b.t-d.a.t)/(transform.interval||1));result.labels.push({x:Math.min(a.x,b.x)+8,y:Math.min(a.y,b.y)+18,text:(percent>=0?'+':'')+percent.toFixed(2)+'% · '+(dp>=0?'+':'')+(transform.price||String)(dp)+' · '+bars+'봉'})}
 }else if(tool==='ellipse'){
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},rx=Math.abs(b.x-a.x)/2,ry=Math.abs(b.y-a.y)/2;
  const points=Array.from({length:48},(_,i)=>({x:center.x+rx*Math.cos(i*Math.PI/24),y:center.y+ry*Math.sin(i*Math.PI/24)}));result.polygons.push(points);points.forEach((p,i)=>segment(p,points[(i+1)%points.length]));
 }else if(tool==='brush'){
  const points=(Array.isArray(d.points)?d.points:[]).filter(point).map(xy);for(let i=1;i<points.length;i++)segment(points[i-1],points[i]);result.handles=[];
 }else if(tool==='text'){
  if(point(d.b)){
   const left=Math.min(a.x,b.x),top=Math.min(a.y,b.y),width=Math.abs(b.x-a.x),height=Math.abs(b.y-a.y),points=[{x:left,y:top},{x:left+width,y:top},{x:left+width,y:top+height},{x:left,y:top+height}];
   result.textBox={left,top,width,height};result.handles=boxHandles(result.textBox);result.polygons.push(points);if(d.boxBorder!==false)points.forEach((p,i)=>segment(p,points[(i+1)%4]));
  }else result.labels.push({...a,text:d.text||'',large:true});
 }
 else if(tool==='channel'&&c&&d.b.t!==d.a.t){
  const offset=d.c.p-(d.a.p+(d.b.p-d.a.p)*(d.c.t-d.a.t)/(d.b.t-d.a.t));
  const upperA=xy({t:d.a.t,p:d.a.p+offset}),upperB=xy({t:d.b.t,p:d.b.p+offset});
  segment(a,b,direction);segment(upperA,upperB,direction);if(d.midline!==false)segment({x:a.x,y:(a.y+upperA.y)/2},{x:b.x,y:(b.y+upperB.y)/2},{...direction,dash:[4,4]});
  const x1=Math.max(r.left,extend.left?r.left:Math.min(a.x,b.x)),x2=Math.min(r.right,extend.right?r.right:Math.max(a.x,b.x)),at=(x,p,q)=>({x,y:p.y+(q.y-p.y)*(x-p.x)/(q.x-p.x)});
  if(x1<x2){const polygon=clipPolygon([at(x1,a,b),at(x2,a,b),at(x2,upperA,upperB),at(x1,upperA,upperB)],r);if(polygon.length>2)result.polygons.push(polygon)}
 }else if(['fib','fibExtension'].includes(tool)&&point(d.b)&&(tool==='fib'||c)){
  const start=Math.min(a.x,b.x,c?.x??Infinity),end=Math.max(a.x,b.x,c?.x??-Infinity);
  if(!d.fibSettings){
   const ratios=levels(d),ys=ratios.map(ratio=>transform.y(fibPrice(d,ratio)));segment(a,b,{dash:[4,4]});if(c)segment(b,c,{dash:[4,4]});
   ratios.forEach((ratio,i)=>{const y=ys[i],x1=extend.left?r.left:start,x2=extend.right?r.right:end;segment({x:x1,y},{x:x2,y});
    if(i)result.polygons.push([{x:x1,y:ys[i-1]},{x:x2,y:ys[i-1]},{x:x2,y},{x:x1,y}]);
    if(d.showLabels!==false&&y>=r.top&&y<=r.bottom)result.labels.push({x:clamp(x2-145,r.left+4,r.right-145),y:y-5,text:(tool==='fib'?(ratio*100).toFixed(1)+'%':String(ratio))+'  '+(transform.price||String)(fibPrice(d,ratio))})
   });
  }else{
   const settings=fibSettings(d),rows=settings.rows.filter(row=>row.enabled!==false).sort((a,b)=>a.value-b.value),dashFor=style=>style==='dashed'?[8,5]:style==='dotted'?[2,4]:[];
   if(settings.trendLine){const style={color:settings.trendColor,opacity:settings.trendOpacity,width:settings.trendWidth,dash:dashFor(settings.trendDash)};segment(a,b,style);if(c)segment(b,c,style)}
   const x1=extend.left?r.left:start,x2=extend.right?r.right:end,labelLeft=Math.max(r.left,x1),labelRight=Math.min(r.right,x2);
   const addLabel=(text,y,row,h,v,isText=false)=>{if(!text||labelLeft>labelRight||!finite(y)||y<r.top||y>r.bottom)return;const x=h==='right'?labelRight-5:h==='center'?(labelLeft+labelRight)/2:labelLeft+5;result.labels.push({x,y:y+(v==='top'?-4:v==='bottom'?4:0),text,color:row.color,opacity:row.opacity,fontSize:settings.fontSize,align:h==='right'?'right':h==='center'?'center':'left',baseline:v==='top'?'bottom':v==='bottom'?'top':'middle',fibText:isText,level:row.value})};
   rows.forEach((row,i)=>{const price=fibPrice(d,row.value),y=transform.y(price),style={color:row.color,opacity:row.opacity};segment({x:x1,y},{x:x2,y},{...style,fibLevel:row.value});
    if(i){const priorY=transform.y(fibPrice(d,rows[i-1].value));result.polygons.push([{x:x1,y:priorY},{x:x2,y:priorY},{x:x2,y},{x:x1,y}]);result.polygonStyles.push(style)}
    const value=settings.showLevels?(settings.levelFormat==='percents'?String(Number((row.value*100).toFixed(8)))+'%':String(row.value)):'';
    const priceText=settings.showPrices?(transform.price||String)(price):'';
    if(d.showLabels!==false)addLabel(value+(value&&priceText?' (':'')+priceText+(value&&priceText?')':''),y,row,settings.labelH,settings.labelV);
    if(settings.showText)addLabel(String(row.text||''),y,row,settings.textH,settings.textV,true);
   });
  }
 }
 return result;
}
function hit(d,p,transform,tolerance=9){
 const shape=geometry(d,transform);if(shape.handles.some(h=>Math.hypot(p.x-h.x,p.y-h.y)<=tolerance+2))return true;
 if(shape.markerBox){
  const {left,top,width,height}=shape.markerBox;
  if(p.x>=left&&p.x<=left+width&&p.y>=top&&p.y<=top+height)return true;
 }
 if(kind(d)==='circle'){const rx=clamp(d.markerWidth||d.markerSize||28,6,4096)/2+tolerance,ry=clamp(d.markerHeight||d.markerSize||28,6,4096)/2+tolerance;if(((p.x-transform.x(d.a.t))/rx)**2+((p.y-transform.y(d.a.p))/ry)**2<=1)return true;}
 if(kind(d)==='text'){if(shape.textBox){const b=shape.textBox;return p.x>=b.left&&p.x<=b.left+b.width&&p.y>=b.top&&p.y<=b.top+b.height}const a=shape.labels[0],size=d.fontSize||14,lines=String(d.text||'').split(/\r?\n/),width=Math.max(24,...lines.map(text=>Array.from(text).length*size));return !!a&&p.x>=a.x-5&&p.x<=a.x+width&&p.y>=a.y-size-4&&p.y<=a.y+(lines.length-1)*size*1.35+6}
 if(['rect','ellipse','measure'].includes(kind(d))&&point(d.b)){
  const ax=transform.x(d.a.t),ay=transform.y(d.a.p),bx=transform.x(d.b.t),by=transform.y(d.b.p);
  if(kind(d)==='ellipse'){const rx=Math.abs(bx-ax)/2,ry=Math.abs(by-ay)/2;if(rx&&ry&&((p.x-(ax+bx)/2)/rx)**2+((p.y-(ay+by)/2)/ry)**2<=1)return true}
  else if(p.x>=Math.min(ax,bx)&&p.x<=Math.max(ax,bx)&&p.y>=Math.min(ay,by)&&p.y<=Math.max(ay,by))return true;
 }
 return shape.segments.some(line=>distance(p,line.a,line.b)<=tolerance);
}
return {names,kind,pane,shared,onMarket,baseType,required,make,levels,fibSettings,fibDefaults,fibPrice,extensions,clipLine,clipPolygon,distance,snap,geometry,hit,point,wrapText,boxHandles,handleAt,resizeBox,fibDefault,extensionDefault};
});
/* Extended drawing catalogue: all anchors remain time/price coordinates. */
(function(G){
'use strict';
const defs={
 infoLine:['정보 라인',2],trendAngle:['추세 각도',2],regression:['회귀 추세',2],flatChannel:['수평 상단/하단',3],disjointChannel:['평행하지 않은 채널',4],pitchfork:['피치포크',3],schiff:['쉬프 피치포크',3],modifiedSchiff:['수정 쉬프 피치포크',3],insidePitchfork:['피치포크 안',3],
 fibChannel:['피보나치 채널',3],fibTime:['피보나치 타임존',2],fibFan:['피보나치 스피드 저항 팬',2],fibTrendTime:['추세 기반 피보나치 시간',3],fibCircles:['피보나치 서클',2],fibSpiral:['피보나치 나선',2],fibArcs:['피보나치 스피드 저항 아크',2],fibWedge:['피보나치 웨지',3],pitchfan:['피치팬',3],gannBox:['갠 박스',2],gannSquare:['갠 스퀘어',2],gannFixed:['갠 스퀘어 고정',2],gannFan:['갠 팬',2],
 xabcd:['XABCD 패턴',5],cypher:['사이퍼 패턴',5],headShoulders:['헤드 앤 숄더',7],abcd:['ABCD 패턴',4],trianglePattern:['삼각형 패턴',5],threeDrives:['쓰리 드라이브 패턴',7],waveImpulse:['엘리엇 충격 파동 (1·2·3·4·5)',6],waveCorrection:['엘리엇 조정 파동 (A·B·C)',4],waveTriangle:['엘리엇 삼각 파동 (A·B·C·D·E)',6],waveDouble:['엘리엇 이중 콤보 파동 (W·X·Y)',4],waveTriple:['엘리엇 삼중 콤보 파동 (W·X·Y·X·Z)',6],cycleLines:['순환선',2],timeCycles:['시간 주기',2],sine:['사인 라인',2],
 longPosition:['매수 포지션',3],shortPosition:['매도 포지션',3],forecast:['포지션 예측',2],barsPattern:['봉패턴',3],ghostFeed:['고스트 피드',3],sector:['섹터',3],vwap:['고정 VWAP',1],volumeProfile:['고정 범위 볼륨 프로파일',2],anchoredProfile:['고정 거래량 프로파일',1],priceRange:['가격 범위',2],dateRange:['날짜 범위',2],
 highlighter:['형광펜',2],arrowMarker:['화살표 마커',2],arrowUp:['위쪽 화살표',1],arrowDown:['아래쪽 화살표',1],rotatedRect:['회전된 사각형',3],path:['경로',0],polyline:['폴리라인',0],triangle:['삼각형',3],arc:['호',3],curve:['곡선',3],doubleCurve:['이중 곡선',4],
 note:['노트',2],priceNote:['가격 노트',2],pin:['핀',1],table:['테이블',2],callout:['말풍선',2],comment:['코멘트',2],priceLabel:['가격 라벨',1],signpost:['이정표',1],flag:['깃발 마크',1],image:['이미지',2],post:['포스트 링크 메모',2],idea:['아이디어',2],emoji:['이모지',1],sticker:['스티커',1],symbolIcon:['아이콘',1]
};
const base={...G},keys=['a','b','c','p3','p4','p5','p6','p7'],ratios=[0,.236,.382,.5,.618,.786,1,1.618,2.618];
for(const [k,[name]] of Object.entries(defs))G.names[k]=name;
G.catalog=defs;G.anchors=keys;G.annotations=['note','priceNote','pin','table','callout','comment','priceLabel','signpost','flag','post','idea','emoji','sticker','symbolIcon'];
G.groups={trend:['line','ray','infoLine','extended','trendAngle','horizontal','horizontalRay','vertical','cross','channel','regression','flatChannel','disjointChannel','pitchfork','schiff','modifiedSchiff','insidePitchfork'],levels:['horizontal','horizontalRay','vertical','cross'],fib:['fib','fibExtension','fibChannel','fibTime','fibFan','fibTrendTime','fibCircles','fibSpiral','fibArcs','fibWedge','pitchfan','gannBox','gannFixed','gannSquare','gannFan'],patterns:['xabcd','cypher','headShoulders','abcd','trianglePattern','threeDrives','waveImpulse','waveCorrection','waveTriangle','waveDouble','waveTriple','cycleLines','timeCycles','sine'],forecast:['longPosition','shortPosition','forecast','barsPattern','ghostFeed','sector','vwap','volumeProfile','anchoredProfile','priceRange','dateRange','measure'],shapes:['brush','highlighter','arrowMarker','arrow','arrowUp','arrowDown','rect','rotatedRect','path','circle','ellipse','polyline','triangle','arc','curve','doubleCurve'],notes:['text','note','priceNote','pin','table','callout','comment','priceLabel','signpost','flag','image','post','idea'],icons:['emoji','sticker','symbolIcon']};
G.required=k=>defs[k]?defs[k][1]||1000:base.required(k);
G.make=(k,pts,style={})=>{if(!defs[k])return base.make(k,pts,style);const d={type:'line',tool:k,...style,a:{...pts[0]},b:{...(pts[1]||pts[0])}};pts.slice(0,8).forEach((p,i)=>d[keys[i]]={...p});if(['path','polyline','highlighter'].includes(k))d.points=pts.map(p=>({...p}));if(G.annotations.includes(k))d.text=k==='emoji'?'🙂':k==='sticker'?'⭐':k==='symbolIcon'?'◆':k==='priceLabel'?'':G.names[k];if(k==='highlighter'){d.opacity=.3}return d};
G.geometry=(d,T)=>{
 const k=G.kind(d);if(!defs[k])return base.geometry(d,T);
 const S={segments:[],polygons:[],polygonStyles:[],labels:[],handles:[]},R=T.bounds,xy=p=>({x:T.x(p.t),y:T.y(p.p)}),P=keys.filter(n=>G.point(d[n])).map(n=>({...xy(d[n]),name:n})),[a,b=a,c=b,z=c]=P;
 if(!a)return S;S.handles=P.map(p=>({name:p.name,x:p.x,y:p.y}));if(G.required(k)===1)S.handles=S.handles.slice(0,1);
 const seg=(p,q,style={})=>{if(!p||!q||![p.x,p.y,q.x,q.y].every(Number.isFinite))return;const v=G.clipLine(p,q,R,!!style.left,!!style.right);if(v)S.segments.push({a:v[0],b:v[1],...style})},label=(p,text,extra={})=>S.labels.push({...p,text:String(text),...extra}),poly=(p,color)=>{if(p.some(x=>!Number.isFinite(x.x)||!Number.isFinite(x.y)))return;S.polygons.push(G.clipPolygon(p,R));S.polygonStyles.push(color?{color}:{});p.forEach((x,i)=>seg(x,p[(i+1)%p.length],color?{color}:{}))},line=(p,style)=>p.forEach((v,i)=>i&&seg(p[i-1],v,style)),rect=(p,q,color)=>poly([p,{x:q.x,y:p.y},q,{x:p.x,y:q.y}],color),lerp=(p,q,f)=>({x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f}),ellipse=(center,rx,ry,start=0,end=2*Math.PI)=>Array.from({length:65},(_,i)=>({x:center.x+rx*Math.cos(start+(end-start)*i/64),y:center.y+ry*Math.sin(start+(end-start)*i/64)})),arrow=(p,q)=>{seg(p,q);const t=Math.atan2(q.y-p.y,q.x-p.x);[-.5,.5].forEach(v=>seg(q,{x:q.x-12*Math.cos(t+v),y:q.y-12*Math.sin(t+v)}))};
 const fmt=T.price||String,dt=(d.b?.t||d.a.t)-d.a.t,dp=(d.b?.p??d.a.p)-d.a.p;
 const bars=(['regression','barsPattern','ghostFeed','volumeProfile'].includes(k)?T.bars||[]:[]).filter(x=>x.t>=Math.min(d.a.t,d.b?.t??d.a.t)&&x.t<=Math.max(d.a.t,d.b?.t??d.a.t));
 if(k==='infoLine'||k==='trendAngle'||k==='priceRange'||k==='dateRange'||k==='forecast'){
  if(k==='priceRange')arrow(a,{x:a.x,y:b.y});else if(k==='dateRange')arrow(a,{x:b.x,y:a.y});else arrow(a,b);
  const text=k==='trendAngle'?(Math.atan2(a.y-b.y,b.x-a.x)*180/Math.PI).toFixed(1)+'° (화면 기준)':k==='dateRange'?Math.round(Math.abs(dt)/(T.interval||1))+'봉 · '+(Math.abs(dt)/3600000).toFixed(2)+'시간':fmt(dp)+' · '+(d.a.p?dp/Math.abs(d.a.p)*100:0).toFixed(2)+'%';label(lerp(a,b,.5),text);
 }else if(k==='regression'){
  if(bars.length<2){label(a,'회귀: 불러온 구간에 2봉 이상 필요');return S}let sx=0,sy=0,sxx=0,sxy=0;bars.forEach((v,i)=>{sx+=i;sy+=v.c;sxx+=i*i;sxy+=i*v.c});const n=bars.length,m=(n*sxy-sx*sy)/(n*sxx-sx*sx),v=(sy-m*sx)/n,sd=Math.sqrt(bars.reduce((sum,x,i)=>sum+(x.c-v-m*i)**2,0)/n);for(const f of [-2,0,2])seg(xy({t:bars[0].t,p:v+f*sd}),xy({t:bars.at(-1).t,p:v+m*(n-1)+f*sd}),f?{}:{dash:[4,4]});label(a,'선형회귀 · ±2σ · '+n+'봉');
 }else if(k==='flatChannel'){seg(a,b);seg({x:a.x,y:c.y},{x:b.x,y:c.y});poly([a,b,{x:b.x,y:c.y},{x:a.x,y:c.y}]);
 }else if(k==='disjointChannel'){seg(a,b);seg(c,z);poly([a,b,z,c]);
 }else if(['pitchfork','schiff','modifiedSchiff','insidePitchfork','pitchfan'].includes(k)){
  let origin=a;if(k==='schiff')origin={x:a.x,y:(a.y+b.y)/2};if(k==='modifiedSchiff')origin=lerp(a,b,.5);if(k==='insidePitchfork')origin=lerp(a,b,.5);const mid=lerp(b,c,.5),delta={x:mid.x-origin.x,y:mid.y-origin.y};
  if(k==='pitchfan')for(const f of ratios)seg(origin,lerp(b,c,f),{right:true});else for(const p of [origin,b,c])seg(p,{x:p.x+delta.x,y:p.y+delta.y},{right:true});seg(b,c,{dash:[4,4]});
 }else if(k==='fibChannel'){const off=c.y-(a.y+(b.y-a.y)*(c.x-a.x)/(b.x-a.x||1));for(const f of ratios){const p={x:a.x,y:a.y+off*f},q={x:b.x,y:b.y+off*f};seg(p,q,{right:true});label(p,f)}
 }else if(k==='fibTime'||k==='fibTrendTime'||k==='cycleLines'){
  const vals=k==='cycleLines'?Array.from({length:81},(_,i)=>i-40):[0,1,2,3,5,8,13,21,34,55],origin=k==='fibTrendTime'?c.x:a.x,step=b.x-a.x;if(Math.abs(step)>1)for(const f of vals){const x=origin+f*step;if(x<R.left||x>R.right)continue;seg({x,y:R.top},{x,y:R.bottom});label({x:x+3,y:R.top+16},f)}
 }else if(k==='fibFan'||k==='gannFan'){for(const f of k==='gannFan'?[.125,.25,.333,.5,1,2,3,4,8]:ratios){const p={x:b.x,y:a.y+(b.y-a.y)*f};seg(a,p,{right:true});label(p,k==='gannFan'?f+':1':f)}
 }else if(['fibCircles','fibArcs','fibSpiral','fibWedge','sector'].includes(k)){
  const rx=Math.abs(b.x-a.x),ry=Math.abs(b.y-a.y)||rx,start=Math.atan2(b.y-a.y,b.x-a.x),end=c?Math.atan2(c.y-a.y,c.x-a.x):start+Math.PI;
  if(k==='fibSpiral'){const radius=Math.hypot(b.x-a.x,b.y-a.y),p=Array.from({length:193},(_,i)=>{const t=i/192*4*Math.PI,r=radius*Math.exp((t-4*Math.PI)*Math.log(1.618)/(Math.PI/2));return{x:a.x+r*Math.cos(start+t),y:a.y+r*Math.sin(start+t)}});line(p)}
  else for(const f of ['sector'].includes(k)?[1]:ratios.filter(n=>n>0)){const p=ellipse(a,rx*f,ry*f,k==='fibCircles'?0:k==='fibArcs'?Math.PI:start,k==='fibCircles'?2*Math.PI:k==='fibArcs'?2*Math.PI:end);line(p);if(['sector','fibWedge'].includes(k)){seg(a,p[0]);seg(a,p.at(-1))}}
 }else if(['gannBox','gannSquare','gannFixed'].includes(k)){rect(a,b);for(const f of [.125,.25,.333,.5,.667,.75,.875]){seg({x:a.x+(b.x-a.x)*f,y:a.y},{x:a.x+(b.x-a.x)*f,y:b.y});seg({x:a.x,y:a.y+(b.y-a.y)*f},{x:b.x,y:a.y+(b.y-a.y)*f})}if(k!=='gannBox'){for(const f of [0,.5,1]){seg(a,{x:b.x,y:a.y+(b.y-a.y)*f});seg(a,{x:a.x+(b.x-a.x)*f,y:b.y})}}if(k==='gannFixed')line(ellipse(a,Math.abs(b.x-a.x),Math.abs(b.y-a.y),0,Math.PI/2));
 }else if(['xabcd','cypher','headShoulders','abcd','trianglePattern','threeDrives'].includes(k)||k.startsWith('wave')){
  line(P);const letters={xabcd:'X A B C D',cypher:'X A B C D',headShoulders:'시작 왼어깨 저점 머리 저점 오른어깨 종료',abcd:'A B C D',trianglePattern:'A B C D E',threeDrives:'0 1 2 3 4 5 6',waveImpulse:'0 1 2 3 4 5',waveCorrection:'0 A B C',waveTriangle:'0 A B C D E',waveDouble:'0 W X Y',waveTriple:'0 W X Y X Z'}[k].split(' ');P.forEach((p,i)=>label({x:p.x+4,y:p.y-8},letters[i]||i));
  if(['xabcd','cypher'].includes(k)&&P.length>=5){poly([P[0],P[1],P[2]]);poly([P[2],P[3],P[4]]);for(let i=2;i<P.length;i++){const prev=d[keys[i-1]].p-d[keys[i-2]].p,cur=d[keys[i]].p-d[keys[i-1]].p;label(lerp(P[i-1],P[i],.5),prev?Math.abs(cur/prev).toFixed(3):'—')}}
  if(k==='headShoulders'&&P[4])seg(P[2],P[4],{right:true,dash:[4,4]});if(k==='trianglePattern'&&P[4]){seg(P[0],P[2],{right:true});seg(P[1],P[3],{right:true})}
 }else if(k==='timeCycles'||k==='sine'){const period=Math.abs(b.x-a.x);if(period>2){const p=[];for(let x=R.left;x<=R.right;x+=Math.max(2,(R.right-R.left)/600)){const f=(x-a.x)/period;p.push({x,y:k==='sine'?(a.y+b.y)/2+Math.sin(f*2*Math.PI)*(b.y-a.y)/2:a.y-Math.abs(Math.sin(f*Math.PI))*Math.abs(b.y-a.y)})}line(p)}}
 else if(k==='longPosition'||k==='shortPosition'){const entry=d.a.p,stop=d.b.p,target=d.c?.p;if(!Number.isFinite(target))return S;const valid=k==='longPosition'?stop<entry&&target>entry:stop>entry&&target<entry;const end=Math.max(a.x+80,b.x,c.x),risk=Math.abs(entry-stop),reward=Math.abs(target-entry);rect(a,{x:end,y:b.y},'#ef5350');rect(a,{x:end,y:c.y},'#26a69a');seg(a,{x:end,y:a.y});label({x:a.x+5,y:a.y-5},valid?'손익비 '+(risk?reward/risk:0).toFixed(2)+' · 진입 '+fmt(entry):'진입 → 손절 → 목표 순서로 가격을 조정하세요');label({x:end-100,y:b.y},'손절 '+fmt(stop));label({x:end-100,y:c.y},'목표 '+fmt(target));}
 else if(k==='barsPattern'||k==='ghostFeed'){if(!d.c)return S;const chosen=bars.slice(0,300);chosen.forEach((v,i)=>{const t=d.c.t+(v.t-d.a.t),offset=d.c.p-(chosen[0]?.o||0),x=T.x(t),o=T.y(v.o+offset),close=T.y(v.c+offset),color=v.c>=v.o?'#26a69a':'#ef5350';seg({x,y:T.y(v.h+offset)},{x,y:T.y(v.l+offset)},{color,opacity:k==='ghostFeed'?.4:1});rect({x:x-3,y:o},{x:x+3,y:close},color)});label(c,'선택 구간 복사 · '+chosen.length+'봉');}
 else if(k==='vwap'||k==='volumeProfile'||k==='anchoredProfile'){
  const selected=k==='volumeProfile'?bars:(T.bars||[]).filter(v=>v.t>=d.a.t),valid=selected.filter(v=>Number.isFinite(v.v)&&v.v>0);if(!valid.length){label(a,'거래량 데이터 없음');return S}
  if(k==='vwap'){let sum=0,vol=0,prev=null;for(const v of valid){sum+=(v.h+v.l+v.c)/3*v.v;vol+=v.v;const p=xy({t:v.t,p:sum/vol});if(prev)seg(prev,p);prev=p}label(a,'고정 VWAP · HLC3 × 거래량')}
  else{const lo=Math.min(...valid.map(v=>v.l)),hi=Math.max(...valid.map(v=>v.h)),step=(hi-lo)/24||1,bins=Array(24).fill(0);for(const v of valid){const start=Math.max(0,Math.min(23,Math.floor((v.l-lo)/step))),end=Math.max(start,Math.min(23,Math.floor((v.h-lo)/step)));for(let j=start;j<=end;j++)bins[j]+=v.v/(end-start+1)}const max=Math.max(...bins),x=Math.max(R.left,Math.min(a.x,b.x)),w=Math.min(140,(R.right-R.left)*.25);bins.forEach((v,i)=>rect({x,y:T.y(lo+i*step)},{x:x+w*v/max,y:T.y(lo+(i+1)*step)},i===bins.indexOf(max)?'#e6ad42':d.color));label({x,y:R.top+18},'캔들 거래량 균등분배 추정 · 24구간');}label({x:a.x,y:R.bottom-8},'불러온 '+valid.length+'봉 기준');
 }else if(k==='highlighter'){line((d.points||[]).map(xy),{width:(d.width||1)*6,opacity:1});S.handles=[]}
 else if(k==='arrowMarker')arrow(a,b);
 else if(k==='arrowUp'||k==='arrowDown'){const s=k==='arrowUp'?-1:1;arrow({x:a.x,y:a.y-s*24},{x:a.x,y:a.y+s*12})}
 else if(k==='rotatedRect'){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy||1,f=((c.x-a.x)*-dy+(c.y-a.y)*dx)/l,off={x:-dy*f,y:dx*f};poly([a,b,{x:b.x+off.x,y:b.y+off.y},{x:a.x+off.x,y:a.y+off.y}])}
 else if(k==='path'||k==='polyline'){const p=(d.points||[]).map(xy);line(p);if(k==='polyline'&&p.length>2)seg(p.at(-1),p[0]);S.handles=(d.points||[]).map((p,i)=>({name:'point'+i,...xy(p)}));}
 else if(k==='triangle')poly([a,b,c]);
 else if(k==='arc'){
 const den=2*(a.x*(c.y-b.y)+c.x*(b.y-a.y)+b.x*(a.y-c.y));if(Math.abs(den)<1e-8){line([a,c,b])}else{const aa=a.x*a.x+a.y*a.y,bb=b.x*b.x+b.y*b.y,cc=c.x*c.x+c.y*c.y,center={x:(aa*(c.y-b.y)+cc*(b.y-a.y)+bb*(a.y-c.y))/den,y:(aa*(b.x-c.x)+cc*(a.x-b.x)+bb*(c.x-a.x))/den},rad=Math.hypot(a.x-center.x,a.y-center.y),angle=p=>Math.atan2(p.y-center.y,p.x-center.x),norm=x=>(x+Math.PI*4)%(Math.PI*2),start=angle(a),end=norm(angle(b)-start),middle=norm(angle(c)-start);line(ellipse(center,rad,rad,start,start+(middle<=end?end:end-Math.PI*2)))}
 }else if(['curve','doubleCurve'].includes(k)){const p=Array.from({length:65},(_,i)=>{const u=i/64,v=1-u;return k==='doubleCurve'?{x:v*v*v*a.x+3*v*v*u*b.x+3*v*u*u*c.x+u*u*u*z.x,y:v*v*v*a.y+3*v*v*u*b.y+3*v*u*u*c.y+u*u*u*z.y}:{x:v*v*a.x+2*v*u*c.x+u*u*b.x,y:v*v*a.y+2*v*u*c.y+u*u*b.y}});line(p)}
 else if(k==='image'){rect(a,b);S.image={left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y),data:d.imageData};if(!d.imageData)label(a,'이미지 파일 선택 필요')}
 else if(G.annotations.includes(k)){
  const text=d.text||'',size=d.fontSize||16,pointOnly=G.required(k)===1;
  if(['emoji','sticker','symbolIcon'].includes(k))label(a,text,{fontSize:Math.max(28,size)});
  else{if(!pointOnly)rect(a,b);if(['pin','priceNote','priceLabel','callout'].includes(k)){seg(a,{x:a.x+18,y:a.y-22});label({x:a.x+20,y:a.y-24},fmt(d.a.p))}if(k==='flag')poly([a,{x:a.x+30,y:a.y-12},{x:a.x,y:a.y-24}]);if(k==='table'){const rows=text.split('\n');rows.forEach((row,i)=>{const cols=row.split('|');cols.forEach((v,j)=>label({x:a.x+6+j*(b.x-a.x)/cols.length,y:a.y+20+i*24},v));seg({x:a.x,y:a.y+26+i*24},{x:b.x,y:a.y+26+i*24})})}else String(text).split('\n').slice(0,12).forEach((v,i)=>label({x:a.x+6,y:a.y+20+i*size*1.3},v,{fontSize:size}))}
 }
 return S;
};
G.hit=(d,p,T,tolerance=9)=>{if(!defs[G.kind(d)])return base.hit(d,p,T,tolerance);const s=G.geometry(d,T);return s.handles.some(h=>Math.hypot(h.x-p.x,h.y-p.y)<=tolerance+2)||s.segments.some(l=>G.distance(p,l.a,l.b)<=tolerance)||s.labels.some(l=>p.x>=l.x-5&&p.x<=l.x+Math.max(24,String(l.text).length*9)&&Math.abs(p.y-l.y)<20)};
})(typeof module==='object'&&module.exports?module.exports:globalThis.CoinlogReviewGeometry);
