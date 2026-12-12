/* Coinlog Review Studio: time/price based Canvas workspace; no external renderer. */
(()=>{
'use strict';
const G=window.CoinlogReviewGeometry;
if(!G)throw new Error('작도 모듈을 불러오지 못했어요. 프로그램을 다시 실행해 주세요.');
function compactAxisTime(time,tf){
 const date=new Date(time+9*3600000),pad=n=>String(n).padStart(2,'0'),day=pad(date.getUTCMonth()+1)+'/'+pad(date.getUTCDate());
 return tf==='1M'?date.getUTCFullYear()+'/'+pad(date.getUTCMonth()+1):['1D','1W'].includes(tf)?String(date.getUTCFullYear()).slice(-2)+'/'+day:day+' '+pad(date.getUTCHours())+':'+pad(date.getUTCMinutes());
}
const hoverTimeFormat=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
const priceFormats=[2,4,8].map(d=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}));
function icon(name){const paths={select:'M12 2v20M2 12h20M12 8v8M8 12h8',line:'M4 20L20 4M3 18h3v3H3zM18 3h3v3h-3z',ray:'M4 19L22 1M3 17h3v3H3zM15 5h3v3h-3z',extended:'M1 23L23 1M6 16h3v3H6zM16 6h3v3h-3z',arrow:'M4 20L20 4M12 4h8v8',paintRect:'M3 5h18v14H3z',pen:'M4 17l-1 4 4-1L19 8l-3-3zM14 7l3 3',settings:'M12 8a4 4 0 1 0 .1 0M10 2h4l.6 3 2 .9 2.6-1.4 2 3.4-2.1 2v2.3l2.1 2-2 3.4-2.6-1.4-2 .9-.6 3h-4l-.6-3-2-.9-2.6 1.4-2-3.4 2.1-2v-2.3l-2.1-2 2-3.4 2.6 1.4 2-.9z',unlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0',shortLine:'M6 12h12M12 9v6',circle:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0',horizontal:'M2 12h20M10 10h4v4h-4z',horizontalRay:'M5 12h18M3 10h4v4H3z',vertical:'M12 2v20M10 10h4v4h-4z',cross:'M12 2v20M2 12h20M10 10h4v4h-4z',channel:'M2 13L20 3M4 22L22 12M3 18L21 8',fib:'M3 5h18M3 9h18M3 13h18M3 18h18M4 21L20 2',fibExtension:'M3 7h18M3 12h18M3 18h18M3 20L10 8L15 13L21 3',rect:'M3 5h18v14H3z',ellipse:'M21 12a9 7 0 1 1-18 0a9 7 0 1 1 18 0',brush:'M3 18C4 2 18 3 12 13S21 22 21 7',text:'M4 4h16M12 4v17M8 21h8',measure:'M3 18L18 3L22 7L7 22zM7 14l3 3M11 10l3 3M15 6l3 3',eraser:'M3 15L13 3L22 11L12 22H8zM7 11l9 8M12 22h10',magnet:'M5 4v9a7 7 0 0 0 14 0V4h-5v9a2 2 0 0 1-4 0V4zM5 8h5M14 8h5',keep:'M3 17L15 5L19 9L7 21H3zM15 3l6 6M16 16h6M19 13v6',eye:'M2 12C7 3 17 3 22 12C17 21 7 21 2 12zM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',lock:'M6 10h12v12H6zM8 10V6a4 4 0 0 1 8 0v4M12 14v4',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'};return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]||paths[(G.groups.patterns||[]).includes(name)?'channel':(G.groups.notes||[]).includes(name)?'text':(G.groups.fib||[]).includes(name)?'fib':(G.groups.icons||[]).includes(name)?'circle':(G.groups.forecast||[]).includes(name)?'measure':'line']}"/></svg>`}
const frames=INT_MS;
const MAX_BARS=6000,MAX_AUTO_PAGES=32,FRAME_MS=1000/30,MAX_CANVAS_PIXELS=4000000;
const copy=x=>JSON.parse(JSON.stringify(x));
function snapshotJSON(value){if(Array.isArray(value))return '['+value.map(snapshotJSON).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).filter(key=>value[key]!==undefined).sort().map(key=>JSON.stringify(key)+':'+snapshotJSON(value[key])).join(',')+'}';return JSON.stringify(value)}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=n=>Number.isFinite(n);
const FONT_SIZES=[10,12,14,16,18,20,24,28,32,40,48];
const DRAW_TOOLS=['line','ray','extended','horizontal','horizontalRay','shortLine','circle','paintRect','vertical','cross','channel','fib','fibExtension','rect','ellipse','brush','arrow','text','measure',...Object.keys(G.catalog||{})];
const COMMON_STYLE_KEYS=['color','width','dash','opacity','fill','fontSize'];
const BOOL_STYLE_KEYS=['boxBorder','extendLeft','extendRight','midline','reverse','showLabels'];
function drawingStyle(raw,tool){
 const style={};if(!raw||typeof raw!=='object')return style;
 if(/^#[0-9a-f]{6}$/i.test(raw.color))style.color=raw.color;
 if([1,2,3,4].includes(raw.width))style.width=raw.width;
 if(['solid','dashed','dotted'].includes(raw.dash))style.dash=raw.dash;
 for(const [key,max] of [['opacity',1],['fill',.4]])if(finite(raw[key])&&raw[key]>=0&&raw[key]<=max)style[key]=raw[key];
 if(FONT_SIZES.includes(raw.fontSize))style.fontSize=raw.fontSize;
 if(['shortLine','circle'].includes(tool)&&finite(raw.markerSize)&&raw.markerSize>=6&&raw.markerSize<=(tool==='circle'?4096:160))style.markerSize=raw.markerSize;
 if(['circle','paintRect'].includes(tool))for(const key of ['markerWidth','markerHeight'])if(finite(raw[key])&&raw[key]>=6&&raw[key]<=4096)style[key]=raw[key];
 for(const key of BOOL_STYLE_KEYS)if(typeof raw[key]==='boolean')style[key]=raw[key];
 if(['all','timeframe','frames'].includes(raw.scope))style.scope=raw.scope;
 if(Array.isArray(raw.timeframes))style.timeframes=[...new Set(raw.timeframes.filter(tf=>Object.hasOwn(frames,tf)))];
 if(/^#[0-9a-f]{6}$/i.test(raw.labelColor))style.labelColor=raw.labelColor;
 if(typeof raw.showPriceLabel==='boolean')style.showPriceLabel=raw.showPriceLabel;
 if(['fib','fibExtension'].includes(tool)&&(Array.isArray(raw.fibSettings?.rows)||Array.isArray(raw.levels))){
  const settings=G.fibSettings({...raw,tool}),rows=settings.rows;
  if(rows.length>=2&&rows.length<=24&&rows.filter(row=>row.enabled!==false).length>=2){
   const s=G.fibDefaults(tool),color=style.color||'#ffffff';
   s.rows=rows.map(row=>({value:row.value,enabled:row.enabled!==false,color:/^#[0-9a-f]{6}$/i.test(row.color)?row.color:color,opacity:finite(row.opacity)?clamp(row.opacity,0,1):1,text:String(row.text||'').slice(0,80)}));
   for(const key of ['trendLine','showPrices','showLevels','showText'])if(typeof settings[key]==='boolean')s[key]=settings[key];
   if(/^#[0-9a-f]{6}$/i.test(settings.trendColor))s.trendColor=settings.trendColor;
   if(finite(settings.trendOpacity))s.trendOpacity=clamp(settings.trendOpacity,0,1);
   if([1,2,3,4].includes(settings.trendWidth))s.trendWidth=settings.trendWidth;
   if(['solid','dashed','dotted'].includes(settings.trendDash))s.trendDash=settings.trendDash;
   if(['values','percents'].includes(settings.levelFormat))s.levelFormat=settings.levelFormat;
   for(const key of ['labelH','textH'])if(['left','center','right'].includes(settings[key]))s[key]=settings[key];
   for(const key of ['labelV','textV'])if(['top','middle','bottom'].includes(settings[key]))s[key]=settings[key];
   if([...FONT_SIZES,11].includes(settings.fontSize))s.fontSize=settings.fontSize;
   if(finite(settings.backgroundOpacity))s.backgroundOpacity=clamp(settings.backgroundOpacity,0,.4);
   if(Array.isArray(settings.timeframes))s.timeframes=[...new Set(settings.timeframes.filter(tf=>Object.hasOwn(frames,tf)))];
   if(typeof settings.timeframesAll==='boolean')s.timeframesAll=settings.timeframesAll;
   style.fibSettings=s;style.levels=G.levels({tool,fibSettings:s});
  }
 }
 return style;
}
const paletteBases=['#ef3354','#ff9800','#ffeb3b','#4caf50','#009688','#00bcd4','#2962ff','#673ab7','#9c27b0','#e91e63'];
const blendColor=(color,amount,white)=>'#'+[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*(1-amount)+(white?255:0)*amount).toString(16).padStart(2,'0')).join('');
const PALETTE=['#ffffff','#e0e0e0','#bdbdbd','#9e9e9e','#757575','#616161','#424242','#212121','#101010','#000000',...paletteBases,...[.8,.6,.35].flatMap(n=>paletteBases.map(c=>blendColor(c,n,true))),...paletteBases.map(c=>blendColor(c,.2,false)),...paletteBases.map(c=>blendColor(c,.45,false)),...paletteBases.map(c=>blendColor(c,.65,false))];
const supportsExtend=kind=>['line','ray','extended','arrow','channel','fib','fibExtension'].includes(kind);
const supportsFill=kind=>!!G.catalog?.[kind]||['rect','ellipse','circle','paintRect','channel','fib','fibExtension','measure'].includes(kind);
const hasPriceLabel=tool=>['horizontal','horizontalRay','shortLine'].includes(tool);
const drawingTextKey=tool=>tool==='text'||G.annotations.includes(tool)?'text':'caption';
const koreaInput=t=>new Date(t+9*3600000).toISOString().slice(0,23);
const RSI_PREFERENCE_KEY='coinReviewRsiPreferences';
function lastConfirmedRsiSettings(fallback){
 try{
  const saved=JSON.parse(localStorage.getItem(RSI_PREFERENCE_KEY));
  if(saved?.version===1&&saved.settings&&typeof saved.settings==='object'&&!Array.isArray(saved.settings)){
   const settings=normalizeRsiSettings(saved.settings);
   // A damaged preference must not silently replace an existing review with defaults.
   if(snapshotJSON(settings)===snapshotJSON(saved.settings))return settings;
  }
 }catch(error){}
 return normalizeRsiSettings(fallback);
}
function rememberConfirmedRsiSettings(settings){
 assertStorageReady();
 localStorage.setItem(RSI_PREFERENCE_KEY,JSON.stringify({version:1,settings:normalizeRsiSettings(settings)}));
}
let active=null;
const practiceReview=record=>typeof isPracticeReview==='function'?isPracticeReview(record):record?.recordType==='practice';
const reviewRecord=id=>typeof findReviewRecord==='function'?findReviewRecord(id):trades.find(t=>t.id===id);
function saveStudioRecord(record){const result=typeof saveReviewRecords==='function'?saveReviewRecords(record):save();if(result===false)throw new Error('저장하지 못했어요. 저장 공간을 확인하세요.');scheduleAutoSync(practiceReview(record)?'practice-studio':'review-studio')}
function returnToReviewRecord(record,studio){if(practiceReview(record)){if(typeof practiceGoToList==='function'&&!document.getElementById('view-practice')?.classList.contains('active'))practiceGoToList();else if(typeof renderPracticeReviews==='function')renderPracticeReviews();const card=document.getElementById('practice-'+record.id);studio.recoverFocus(card?.querySelector('button')||document.querySelector('.tab.active'))}else{renderList();const card=document.getElementById('c-'+record.id)?.closest('.trade');studio.recoverFocus(card?.querySelector('button')||document.querySelector('.tab.active'))}}
const practicePlanFields=record=>Object.fromEntries(['title','rangeStart','rangeEnd','dir','entry','stop','target','entryDate'].map(key=>[key,record[key]??null]));
function practicePlanError(plan){
 const start=Date.parse(plan.rangeStart),end=Date.parse(plan.rangeEnd);if(!finite(start)||!finite(end)||end<=start)return '복기 끝 시각은 시작 시각보다 뒤여야 해요.';
 if(plan.dir!==null&&!['long','short'].includes(plan.dir))return '방향을 선택하거나 미정으로 두세요.';
 for(const [key,label] of [['entry','진입'],['stop','손절'],['target','목표']])if(plan[key]!==null&&(!finite(plan[key])||plan[key]<=0))return '가상 '+label+'가는 0보다 큰 숫자로 입력하거나 비워 두세요.';
 if(plan.entry!==null&&plan.dir){const long=plan.dir==='long';if(plan.stop!==null&&(long?plan.stop>=plan.entry:plan.stop<=plan.entry))return long?'롱의 가상 손절가는 진입가보다 낮아야 해요.':'숏의 가상 손절가는 진입가보다 높아야 해요.';if(plan.target!==null&&(long?plan.target<=plan.entry:plan.target>=plan.entry))return long?'롱의 가상 목표가는 진입가보다 높아야 해요.':'숏의 가상 목표가는 진입가보다 낮아야 해요.'}
 if(plan.entryDate!==null&&!finite(Date.parse(plan.entryDate)))return '가상 진입 시각을 확인하세요.';return '';
}
window.openReview=function(id,options={}){if(active&&!active.close())return;const trade=reviewRecord(id);if(trade){active=new Studio(trade,options);new ReviewWorkspace(active,options)}};
window.prepareReviewForDesktopUpdate=()=>{
 if(!active)return {ok:true};
 if(active.workspace)return active.workspace.prepareUpdate();
 if(active.inlineText?.composing||active.q('.rv-study-settings[open]')||active.q('.rv-indicator-dialog[open]')||active.propertyPreview||active.drag||active.pending.length||active.brushDraft||active.savingShot)return {ok:false,reason:'작성 중인 작도나 글자 입력을 마친 뒤 업데이트를 설치하세요.'};
 if(!active.finishInlineText(true,{focus:false})||!active.persist())return {ok:false,reason:'기록 저장에 실패했어요. 저장 공간을 확인한 뒤 다시 설치하세요.'};
 return {ok:true};
};
const REVIEW_LAYOUTS=[['single','1화면',1],['columns-2','2분할 · 좌우',2],['rows-2','2분할 · 상하',2],['columns-3','3분할 · 나란히',3],['left-3','3분할 · 왼쪽 크게',3],['grid-4','4분할',4]];
class ReviewWorkspace{
 constructor(primary,options){
  this.primary=primary;this.options=options;this.panes=[primary];this.selectedPane=primary;this.events=new AbortController();this.closed=false;primary.workspace=this;primary.paneIndex=0;
  const saved=normalizeReviewMultiChart(primary.trade.reviewStudio?.multiChart);this.stored=saved.panels;this.layout=saved.layout;this.linkTime=saved.linkTime;this.linkCursor=saved.linkCursor;this.savedActive=saved.active;
  this.el=document.createElement('section');this.el.className='rv-workspace';this.el.setAttribute('aria-label','분할 차트 복기 작업실');
  this.el.innerHTML=`<header class="rv-workspace-header"><strong>COINLOG <span>복기 작업실</span></strong><span class="rv-spacer"></span><span data-workspace-save role="status">로컬 저장됨</span><button type="button" data-workspace-action="layout" aria-expanded="false" aria-controls="rv-layout-menu">▦ <span data-layout-label>차트 배치</span></button><button type="button" data-workspace-action="indicator">지표</button><button type="button" data-workspace-action="home">내 매매</button><button type="button" data-workspace-action="notes">메모</button><button type="button" data-workspace-action="restore" hidden>분할로 돌아가기</button><button type="button" data-workspace-action="snapshot">화면 저장</button><button type="button" data-workspace-action="close">닫기 ✕</button></header><div class="rv-layout-menu" id="rv-layout-menu" role="dialog" aria-label="차트 배치" hidden><strong>차트 배치</strong><div class="rv-layout-options">${REVIEW_LAYOUTS.map(([key,label,count])=>`<button type="button" data-layout-choice="${key}" aria-pressed="false"><span class="rv-layout-icon" data-layout-icon="${key}">${'<i></i>'.repeat(count)}</span><span>${label}</span></button>`).join('')}</div><label><input type="checkbox" data-link="cursor"> 십자선 시간 연결</label><label><input type="checkbox" data-link="time"> 표시 시간 구간 연결</label><p>같은 매매를 다른 시간봉으로 비교합니다.<br>작도·지표는 각 차트에 따로 저장합니다.</p></div><div class="rv-workspace-grid"></div>`;
  const framesBar=document.createElement('div');framesBar.className='rv-workspace-timeframes';framesBar.setAttribute('role','group');framesBar.setAttribute('aria-label','선택한 차트 시간봉');framesBar.innerHTML=`<span data-workspace-pane-label></span>${TF_BTNS.map(([tf,label])=>`<button type="button" data-workspace-frame="${tf}" aria-pressed="false" title="선택한 차트를 ${label}으로 변경">${label}</button>`).join('')}`;this.el.querySelector('.rv-workspace-header>strong').after(framesBar);
  this.grid=this.el.querySelector('.rv-workspace-grid');document.body.append(this.el);this.attach(primary);this.applyLayout(this.layout,false);this.select(Math.min(this.savedActive,this.visibleCount()-1),false);this.refreshTimeframes();this.ready=true;this.primary.openingSnapshotState=this.primary.snapshotState();
  this.el.querySelector('[data-link=cursor]').checked=this.linkCursor;this.el.querySelector('[data-link=time]').checked=this.linkTime;
  this.el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.workspaceFrame){this.changeTimeframe(b.dataset.workspaceFrame);return}if(b.dataset.layoutChoice){this.applyLayout(b.dataset.layoutChoice);this.toggleMenu(false);return}const a=b.dataset.workspaceAction;if(!a)return;if(a==='layout')this.toggleMenu();if(a==='indicator')this.selectedPane.openStudyPicker();if(a==='home'){this.selectedPane.home();this.selectedPane.changed()}if(a==='notes')this.selectedPane.action('notes');if(a==='restore')this.maximize(null);if(a==='snapshot')this.primary.saveScreenshot();if(a==='close')this.close()},{signal:this.events.signal});
  this.el.addEventListener('change',e=>{if(!e.target.dataset.link)return;this[e.target.dataset.link==='time'?'linkTime':'linkCursor']=e.target.checked;if(this.linkTime)this.syncViewport(this.selectedPane);if(!this.linkCursor)this.clearCursor();this.changed()},{signal:this.events.signal});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.rv-layout-menu,[data-workspace-action=layout]'))this.toggleMenu(false)},{signal:this.events.signal});
  if(practiceReview(primary.trade))this.setupPractice();
 }
 setupPractice(){
  this.el.classList.add('rv-practice-workspace');this.el.setAttribute('aria-label','연습 복기 작업실');
  const bar=document.createElement('div');bar.className='rv-practice-bar';bar.innerHTML='<strong>연습 복기</strong><span data-practice-title></span><span class="rv-spacer"></span><button type="button" data-practice-action="plan">구간·매매 계획</button><button type="button" data-practice-action="range">구간 지정</button><button type="button" data-practice-action="entry">가상 진입</button><button type="button" data-practice-action="stop">가상 손절</button><button type="button" data-practice-action="target">가상 목표</button><span data-practice-rr></span><span class="rv-practice-message" data-practice-message role="status">실제 매매와 별도로 저장됩니다.</span><button type="button" data-practice-action="cancel-pick" hidden>선택 취소</button>';
  this.el.querySelector('.rv-workspace-header').after(bar);this.practiceBar=bar;
  const dialog=document.createElement('dialog');dialog.className='rv-practice-dialog';dialog.setAttribute('aria-labelledby','rv-practice-plan-title');dialog.innerHTML=`<form novalidate><header><h3 id="rv-practice-plan-title">연습 구간 · 가상 매매 계획</h3><button type="button" data-practice-dialog-cancel aria-label="계획 설정 닫기">✕</button></header><div class="rv-practice-fields"><label class="rv-practice-wide">제목<input name="title" maxlength="120" autocomplete="off"></label><label>시작 시각 (한국)<input name="rangeStart" type="datetime-local" step="1" required></label><label>끝 시각 (한국)<input name="rangeEnd" type="datetime-local" step="1" required></label><label>방향<select name="dir"><option value="">미정</option><option value="long">롱</option><option value="short">숏</option></select></label><label>가상 진입가 · 선택<input name="entry" type="number" min="0" step="any" inputmode="decimal" placeholder="비워 두어도 됩니다"></label><label>가상 손절가 · 선택<input name="stop" type="number" min="0" step="any" inputmode="decimal" placeholder="비워 두어도 됩니다"></label><label>가상 목표가 · 선택<input name="target" type="number" min="0" step="any" inputmode="decimal" placeholder="비워 두어도 됩니다"></label><label class="rv-practice-wide">가상 진입 시각 · 선택 (한국)<input name="entryDate" type="datetime-local" step="1"></label></div><p class="rv-practice-help">가격과 방향은 나중에 정해도 됩니다. 차트에서는 ‘구간 지정’으로 시작과 끝을, 가상 가격 버튼으로 가격을 선택할 수 있어요. 실제 손익이나 승률에는 포함되지 않습니다.</p><p data-practice-error role="alert"></p><footer><button type="button" data-practice-dialog-cancel>취소</button><button type="submit">계획 저장</button></footer></form>`;
  this.el.append(dialog);this.practiceDialog=dialog;
  bar.addEventListener('click',e=>{const action=e.target.closest('[data-practice-action]')?.dataset.practiceAction;if(!action)return;if(action==='plan')this.openPracticePlan();else if(action==='cancel-pick')this.cancelPracticePick();else this.beginPracticePick(action)},{signal:this.events.signal});
  dialog.addEventListener('click',e=>{if(e.target.closest('[data-practice-dialog-cancel]'))dialog.close()},{signal:this.events.signal});
  dialog.addEventListener('submit',e=>{e.preventDefault();if(e.isComposing||this.practiceComposing)return;this.savePracticePlan()},{signal:this.events.signal});
  dialog.addEventListener('compositionstart',()=>{this.practiceComposing=true},{signal:this.events.signal});dialog.addEventListener('compositionend',()=>{this.practiceComposing=false},{signal:this.events.signal});
  dialog.addEventListener('cancel',e=>{if(this.practiceComposing)e.preventDefault()},{signal:this.events.signal});
  dialog.addEventListener('close',()=>{this.practiceComposing=false;this.selectedPane.recoverFocus(this.selectedPane.canvas)},{signal:this.events.signal});
  this.refreshPractice();
 }
 refreshPractice(){
  if(!this.practiceBar)return;const record=reviewRecord(this.primary.id)||this.primary.trade;this.el.querySelector('.rv-workspace-header>strong').textContent='연습 복기 · '+record.symbol;
  this.practiceBar.querySelector('[data-practice-title]').textContent=record.title||record.symbol+' 구간 복기';this.el.querySelector('[data-workspace-action=home]').textContent='복기 구간';
  const complete=record.dir&&['entry','stop','target'].every(key=>finite(record[key])&&record[key]>0)&&!practicePlanError(practicePlanFields(record));
  this.practiceBar.querySelector('[data-practice-rr]').textContent=complete?'가상 손익비 1 : '+(Math.abs(record.target-record.entry)/Math.abs(record.entry-record.stop)).toFixed(2):'가상 손익비 미정';
  this.el.querySelector('[data-workspace-action=snapshot]').title='보이는 차트를 이 연습 복기의 스크린샷으로 저장';
  for(const pane of this.panes){
   pane.trade=record;pane.q('.rv-header strong').textContent='연습 복기 · '+(record.title||record.symbol);pane.q('[data-summary]').textContent=hoverTimeFormat.format(new Date(record.rangeStart))+' ~ '+hoverTimeFormat.format(new Date(record.rangeEnd))+' · 실제 매매 아님';pane.q('.rv-note h3').textContent='이 구간의 연습 복기';pane.el.querySelectorAll('[data-act=home]').forEach(button=>button.textContent='복기 구간');pane.q('[data-act=mark-entry]').textContent='가상 진입';pane.q('[data-act=mark-entry]').title='차트에서 가상 진입 가격 선택';pane.q('[data-act=set-stop]').textContent='가상 손절';
   pane.el.querySelectorAll('[data-act=snapshot]').forEach(button=>button.title='현재 차트를 이 연습 복기의 스크린샷에 추가');pane.el.querySelectorAll('[data-act=close]').forEach(button=>button.title='현재 차트를 이 연습 복기의 스크린샷에 저장하고 닫기');
   pane.q('.rv-note textarea').placeholder='관찰한 가격 흐름은?\n어느 구간에서 어떤 판단을 했나?\n다음에 확인할 신호는?';const help=pane.q('.rv-help');help.querySelectorAll('p').forEach(p=>{if(p.textContent.includes('이 거래의 첨부 목록'))p.textContent=p.textContent.replace('이 거래의 첨부 목록','이 연습 복기의 첨부 목록');if(p.textContent.includes('실제 진입가'))p.innerHTML=p.innerHTML.replace('‘진입가 표시’로 진입 캔들에 실제 진입가를 표시할 수 있어요.','‘가상 진입’으로 가격 차트에서 가상 진입가와 시각을 선택할 수 있어요.')});pane.request();
  }
 }
 practiceMessage(text,error=false){if(!this.practiceBar)return;const node=this.practiceBar.querySelector('[data-practice-message]');node.textContent=text;node.classList.toggle('error',error)}
 practiceBusy(){return this.panes.some(p=>p.savingShot||p.inlineText?.composing||p.drag||p.pending.length||p.brushDraft||p.textDraft||p.el.querySelector('dialog[open]'))}
 openPracticePlan(field){
  if(!this.practiceDialog||this.practiceDialog.open||this.practiceBusy())return this.practiceMessage('진행 중인 작도·글자 입력·설정을 마친 뒤 계획을 열어주세요.',true);
  if(!this.selectedPane.finishInlineText(true,{focus:false}))return;this.cancelPracticePick(false);this.toggleMenu(false);this.selectedPane.setMobileSettings(false);
  const record=reviewRecord(this.primary.id);if(!record)return;this.practiceOriginalPlan=practicePlanFields(record);
  for(const key of ['title','rangeStart','rangeEnd','dir','entry','stop','target','entryDate']){const value=record[key];this.practiceDialog.querySelector('[name='+key+']').value=['rangeStart','rangeEnd','entryDate'].includes(key)?(value&&finite(Date.parse(value))?koreaInput(Date.parse(value)).slice(0,19):''):value??''}
  this.practiceDialog.querySelector('[data-practice-error]').textContent='';this.practiceDialog.showModal();this.selectedPane.recoverFocus(this.practiceDialog.querySelector('[name='+(field||'title')+']'));
 }
 savePracticePlan(){
  const form=this.practiceDialog.querySelector('form'),value=name=>form.elements.namedItem(name),date=name=>{const entered=value(name).value,original=this.practiceOriginalPlan?.[name];if(original&&entered===koreaInput(Date.parse(original)).slice(0,19))return original;return entered?new Date(entered+'+09:00').toISOString():null};let next;
  try{if([...form.querySelectorAll('input[type=number]')].some(input=>input.validity.badInput))throw Error('가격에 올바른 숫자를 입력하세요.');next={title:value('title').value.trim().slice(0,120)||this.primary.trade.symbol+' 구간 복기',rangeStart:date('rangeStart'),rangeEnd:date('rangeEnd'),dir:value('dir').value||null,entryDate:date('entryDate')};for(const key of ['entry','stop','target'])next[key]=value(key).value===''?null:Number(value(key).value)}catch(error){this.practiceDialog.querySelector('[data-practice-error]').textContent='시각과 가격을 올바르게 입력하세요.';return false}
  const error=practicePlanError(next);if(error){this.practiceDialog.querySelector('[data-practice-error]').textContent=error;return false}
  if(!this.commitPracticePlan(next,this.practiceOriginalPlan)){this.practiceDialog.querySelector('[data-practice-error]').textContent=this.practiceBar.querySelector('[data-practice-message]').textContent;return false}
  this.practiceDialog.close();return true;
 }
 commitPracticePlan(next,expected){
  if(this.panes.some(p=>p.savingShot))return false;let record=reviewRecord(this.primary.id);if(!record||!practiceReview(record)){this.practiceMessage('연습 복기 기록을 찾지 못했어요.',true);return false}
  if(expected&&snapshotJSON(expected)!==snapshotJSON(practicePlanFields(record))){this.practiceMessage('다른 곳에서 계획이 변경됐어요. 닫고 다시 확인하세요.',true);return false}
  const plan={...practicePlanFields(record),...next},error=practicePlanError(plan);if(error){this.practiceMessage(error,true);return false}if(!this.persist()){this.practiceMessage('복기 저장에 실패했어요. 화면을 닫지 말고 저장 공간을 확인하세요.',true);return false}
  record=reviewRecord(this.primary.id);const previous={...record},rangeChanged=record.rangeStart!==plan.rangeStart||record.rangeEnd!==plan.rangeEnd;Object.assign(record,plan,{date:plan.rangeStart,updatedAt:new Date().toISOString()});
  try{saveStudioRecord(record)}catch(error){for(const key of Object.keys(record))delete record[key];Object.assign(record,previous);this.practiceMessage('계획을 저장하지 못했어요. 저장 공간을 확인하고 다시 시도하세요.',true);return false}
  for(const pane of this.panes)pane.trade=reviewRecord(this.primary.id);this.refreshPractice();if(rangeChanged){const pane=this.selectedPane;pane.home();pane.changed();if(!pane.bars.length||pane.view.end<pane.bars[0].t||pane.view.start>pane.bars.at(-1).t)pane.changeMarket(pane.tf,pane.src);else pane.maybePage()}
  this.practiceMessage('연습 구간과 가상 매매 계획을 저장했어요.');return true;
 }
 beginPracticePick(kind){
  if(!this.practiceBar||!['range','entry','stop','target'].includes(kind))return false;
  if(this.practiceDialog?.open||this.practiceBusy()){this.practiceMessage('진행 중인 작도·설정·사진 저장을 먼저 마쳐주세요.',true);return false}
  const pane=this.selectedPane;if(!pane.view||!pane.bars.length){this.practiceMessage('차트가 표시된 뒤 선택해 주세요.',true);return false}if(!pane.finishInlineText(true,{focus:false}))return false;
  this.cancelPracticePick(false);pane.cancelWheelMotion();pane.setMobileSettings(false);pane.setTool('select');pane.selected=-1;pane.syncQuickBar();this.practicePick={kind,pane,stage:0};
  this.practiceBar.querySelector('[data-practice-action=cancel-pick]').hidden=false;this.practiceBar.querySelector('[data-practice-action='+kind+']').setAttribute('aria-pressed','true');
  this.practiceMessage(kind==='range'?'가격 차트에서 시작 → 끝을 클릭하거나 드래그하세요. Esc 취소.':'가격 차트에서 가상 '+{entry:'진입',stop:'손절',target:'목표'}[kind]+' 가격을 클릭하세요. Esc 취소.');pane.canvas.style.cursor='crosshair';pane.recoverFocus(pane.canvas);return true;
 }
 cancelPracticePick(announce=true){
  const picking=this.practicePick;this.practicePick=null;if(!this.practiceBar)return;this.practiceBar.querySelector('[data-practice-action=cancel-pick]').hidden=true;this.practiceBar.querySelectorAll('[aria-pressed]').forEach(button=>button.setAttribute('aria-pressed','false'));
  if(picking){const canvas=picking.pane.canvas,id=picking.down?.pointerId;if(id!=null&&canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);picking.pane.request();if(announce)this.practiceMessage('차트 선택을 취소했어요. 기존 계획은 유지됩니다.')}
 }
 practicePointer(pane,event,phase,cancel=false){
  const pick=this.practicePick;if(!pick||pick.pane!==pane)return false;event.preventDefault();if(cancel){this.cancelPracticePick();return true}
  const p=pane.pos(event);if(phase==='move'){pane.mouse=p;if(pick.down||pick.stage===1)pick.preview=pane.point({x:clamp(p.x,10,pane.PW+10),y:p.y}).t;pane.request();return true}
  if(phase==='down'){
   if(event.isPrimary===false||pick.down&&pick.down.pointerId!==event.pointerId){this.cancelPracticePick();return true}
   if(event.button>0||pane.paneAt(p)!=='price'||p.x<10||p.x>pane.PW+10){this.practiceMessage('가격 차트 안에서 선택해 주세요.',true);return true}
   pick.down={p,time:pane.point(p).t,pointerId:event.pointerId};pick.preview=pick.down.time;pane.canvas.setPointerCapture?.(event.pointerId);return true;
  }
  if(!pick.down||pick.down.pointerId!==event.pointerId)return true;const down=pick.down;pick.down=null;
  if(pane.canvas.hasPointerCapture?.(event.pointerId))pane.canvas.releasePointerCapture(event.pointerId);
  if(pane.paneAt(p)!=='price'||p.x<10||p.x>pane.PW+10){this.practiceMessage('가격 차트 안에서 선택을 마쳐주세요.',true);return true}
  const point=pane.point(p),roundTime=t=>Math.round(t),plan=practicePlanFields(pane.trade);let patch;
  if(pick.kind==='range'){
   let from,to;if(Math.abs(p.x-down.p.x)>=6){from=pick.stage===1?pick.start:down.time;to=point.t}else if(pick.stage===0){pick.start=down.time;pick.stage=1;pick.preview=down.time;this.practiceMessage('이제 구간 끝을 클릭하세요. Esc 취소.');pane.request();return true}else{from=pick.start;to=point.t}
   if(!finite(from)||!finite(to)||Math.abs(to-from)<1000){this.practiceMessage('시작과 다른 시각을 끝으로 선택해 주세요.',true);return true}patch={rangeStart:new Date(roundTime(Math.min(from,to))).toISOString(),rangeEnd:new Date(roundTime(Math.max(from,to))).toISOString()};
  }else{const price=Number(point.p.toPrecision(12));patch={[pick.kind]:price};if(pick.kind==='entry')patch.entryDate=new Date(roundTime(point.t)).toISOString()}
  if(this.commitPracticePlan(patch,plan))this.cancelPracticePick(false);pane.request();return true;
 }
 visibleCount(){return REVIEW_LAYOUTS.find(x=>x[0]===this.layout)?.[2]||1}
 visiblePanes(){return this.panes.filter(p=>!p.el.hidden)}
 attach(pane){
  pane.workspace=this;pane.el.classList.add('rv-studio','rv-pane');this.grid.append(pane.el);
  const bar=document.createElement('div');bar.className='rv-pane-bar';bar.innerHTML=`<span class="rv-pane-title"></span><select data-pane-tf aria-label="차트 ${pane.paneIndex+1} 시간봉">${TF_BTNS.map(([tf,label])=>`<option value="${tf}">${label}</option>`).join('')}</select><span class="rv-spacer"></span><button type="button" data-pane-action="tools" aria-expanded="false">도구</button><button type="button" data-pane-action="maximize" aria-label="차트 ${pane.paneIndex+1} 크게 보기">⛶</button>`;
  bar.querySelector('.rv-pane-title').textContent=(pane.paneIndex+1)+' · '+pane.trade.symbol;bar.querySelector('select').value=pane.tf;pane.el.prepend(bar);
  bar.addEventListener('change',e=>{this.select(pane.paneIndex);pane.changeMarket(e.target.value,pane.src)},{signal:this.events.signal});
  bar.addEventListener('click',e=>{const a=e.target.closest('[data-pane-action]')?.dataset.paneAction;if(!a)return;this.select(pane.paneIndex);if(a==='maximize')this.maximize(this.maximized===pane.paneIndex?null:pane.paneIndex);if(a==='tools')pane.setMobileSettings(!pane.settingsOpen)},{signal:this.events.signal});
  pane.el.addEventListener('pointerdown',()=>this.select(pane.paneIndex),{capture:true,signal:this.events.signal});
  pane.el.addEventListener('focusin',()=>this.select(pane.paneIndex),{signal:this.events.signal});
  pane.canvas.addEventListener('wheel',()=>this.select(pane.paneIndex),{capture:true,passive:true,signal:this.events.signal});
  pane.canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')this.syncCursor(pane)},{signal:this.events.signal});
  pane.canvas.addEventListener('pointerleave',()=>this.clearCursor(),{signal:this.events.signal});
 }
 ensurePane(index){
  while(this.panes.length<=index){const i=this.panes.length,base=this.primary.serializeState(),state=this.stored[i-1]||{...base,tf:['15m','1H','4H','1D'][i],drawings:[],view:null,note:'',lastScreenshot:null};
   const pane=new Studio(this.primary.trade,{...this.options,workspace:this,paneIndex:i,state});this.panes.push(pane);this.attach(pane);
  }
 }
 select(index,save=true){
  const pane=this.panes[index];if(!pane||pane.el.hidden||pane===this.selectedPane&&pane.el.classList.contains('rv-pane-active'))return;
  const previous=this.selectedPane;if(previous!==pane&&!previous.finishInlineText(true,{focus:false}))return;if(previous!==pane)this.cancelPracticePick(false);
  this.selectedPane=pane;this.timeKey=null;for(const p of this.panes){p.el.classList.toggle('rv-pane-active',p===pane);p.el.dataset.active=String(p===pane)}
  this.refreshTimeframes();
  if(save)this.changed();
 }
 refreshTimeframes(){
  const pane=this.selectedPane;if(!pane)return;const bar=this.el.querySelector('.rv-workspace-timeframes');bar.querySelector('[data-workspace-pane-label]').textContent='차트 '+(pane.paneIndex+1);bar.setAttribute('aria-label','차트 '+(pane.paneIndex+1)+' 시간봉 바로 선택');
  bar.querySelectorAll('[data-workspace-frame]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.workspaceFrame===pane.tf)));
  const selected=bar.querySelector('[aria-pressed=true]');if(selected){const area=bar.getBoundingClientRect(),button=selected.getBoundingClientRect();if(button.left<area.left)bar.scrollLeft+=button.left-area.left;else if(button.right>area.right)bar.scrollLeft+=button.right-area.right}
 }
 changeTimeframe(tf){
  const pane=this.selectedPane;if(!pane||pane.el.hidden||!TF_BTNS.some(frame=>frame[0]===tf)||tf===pane.tf)return false;
  if(pane.savingShot||pane.inlineText?.composing||pane.el.querySelector('dialog[open]')||!pane.finishInlineText(true,{focus:false}))return false;
  pane.changeMarket(tf,pane.src);return true;
 }
 toggleMenu(on){this.el.style.setProperty('--rv-workspace-menu-top',(this.el.querySelector('.rv-workspace-header').getBoundingClientRect().height+5)+'px');const menu=this.el.querySelector('.rv-layout-menu');menu.hidden=on===undefined?!menu.hidden:!on;this.el.querySelector('[data-workspace-action=layout]').setAttribute('aria-expanded',String(!menu.hidden))}
 applyLayout(layout,save=true){
  if(!REVIEW_LAYOUTS.some(x=>x[0]===layout)||this.panes.some(p=>p.savingShot||p.inlineText?.composing))return false;
  for(const p of this.panes)if(!p.finishInlineText(true,{focus:false}))return false;
  this.cancelPracticePick(false);this.layout=layout;this.maximized=null;this.ensurePane(this.visibleCount()-1);if(layout!=='single')for(const p of this.panes){p.setNotesVisible(false);p.setMobileSettings(false)}this.refreshLayout();this.select(Math.min(this.selectedPane.paneIndex,this.visibleCount()-1),false);this.refreshPractice();if(save)this.changed();return true;
 }
 maximize(index){this.cancelPracticePick(false);this.maximized=index;this.refreshLayout();if(index!==null)this.select(index,false)}
 refreshLayout(){
  const effective=this.maximized==null?this.layout:'single';this.el.dataset.layout=effective;this.grid.dataset.layout=effective;this.el.dataset.split=String(this.layout!=='single');this.el.querySelector('[data-workspace-action=restore]').hidden=this.maximized==null;
  this.el.querySelector('[data-layout-label]').textContent=REVIEW_LAYOUTS.find(x=>x[0]===this.layout)[1];this.el.querySelectorAll('[data-layout-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layoutChoice===this.layout)));
  for(const p of this.panes){p.el.hidden=this.maximized==null?p.paneIndex>=this.visibleCount():p.paneIndex!==this.maximized;if(p.el.hidden){p.cancelWheelMotion?.();p.cancelRender();clearTimeout(p.pageTimer)}else p.request()}
 }
 changed(){this.primary.dirty=true;this.primary.changed()}
 persist(){
  if(this.closed)return true;for(const p of this.panes){p.cancelWheelMotion?.(true);p.flushToolPreferences();clearTimeout(p.saveTimer)}if(!this.panes.some(p=>p.dirty))return true;
  const t=reviewRecord(this.primary.id);if(!t){this.primary.status('원래 매매 기록이 없어 저장하지 못했어요',true);return false}
  const panels=this.stored.slice(0,3);for(let i=1;i<this.panes.length;i++)panels[i-1]=this.panes[i].serializeState();
  const state={...this.primary.serializeState(),multiChart:{version:1,layout:this.layout,active:this.selectedPane.paneIndex,linkTime:this.linkTime,linkCursor:this.linkCursor,panels}};
  const old=t.reviewStudio,oldAt=t.updatedAt;t.reviewStudio=state;t.updatedAt=new Date().toISOString();
  try{saveStudioRecord(t);for(const pane of this.panes)pane.trade=reviewRecord(this.primary.id);this.el.querySelector('[data-workspace-save]').textContent='로컬 저장됨';this.el.querySelector('[data-workspace-save]').dataset.error='false';for(const p of this.panes){p.dirty=false;p.q('[data-save]').textContent='로컬 저장됨'}return true}catch(error){t.reviewStudio=old;t.updatedAt=oldAt;this.primary.q('[data-save]').textContent='저장 실패';this.el.querySelector('[data-workspace-save]').textContent='저장 실패';this.el.querySelector('[data-workspace-save]').dataset.error='true';this.primary.status('분할 차트를 저장하지 못했어요. 화면을 닫지 말고 저장 공간을 확인하세요.',true);return false}
 }
 prepareUpdate(){
  if(this.practicePick||this.practiceDialog?.open)return {ok:false,reason:'연습 구간·매매 계획 선택을 저장하거나 취소한 뒤 업데이트하세요.'};
  for(const p of this.panes){if(p.inlineText?.composing||p.el.querySelector('dialog[open]')||p.propertyPreview||p.drag||p.pending.length||p.brushDraft||p.savingShot)return {ok:false,reason:'모든 차트의 작도·설정·사진 저장을 마친 뒤 업데이트하세요.'};if(!p.finishInlineText(true,{focus:false}))return {ok:false,reason:'차트의 글자 입력을 마친 뒤 업데이트하세요.'}}
  return this.persist()?{ok:true}:{ok:false,reason:'분할 차트 저장에 실패했어요. 저장 공간을 확인하세요.'};
 }
 close(){
  if(this.practiceDialog?.open){this.practiceMessage('계획 설정을 저장하거나 취소한 뒤 닫아주세요.',true);return false}
  if(this.panes.some(p=>p.savingShot)||this.panes.some(p=>!p.finishInlineText(true,{focus:false}))||!this.persist())return false;
  this.cancelPracticePick(false);this.closing=true;for(const p of this.panes)p.close();this.closed=true;this.events.abort();this.el.remove();document.body.style.overflow=this.primary.oldOverflow;active=null;returnToReviewRecord(this.primary.trade,this.primary);return true;
 }
 syncViewport(source){
  if(this.syncing||!this.linkTime||source!==this.selectedPane||!source.view)return;
  const key=source.view.start+':'+source.view.end;if(this.timeKey===key)return;this.timeKey=key;this.syncing=true;
  try{for(const p of this.visiblePanes())if(p!==source){p.view={...(p.view||{auto:true}),start:source.view.start,end:source.view.end};p.dirty=true;p.request()}}finally{this.syncing=false}
 }
 syncCursor(source){
  if(!this.linkCursor||!source.mouse||!source.view)return;const time=source.point(source.mouse).t;
  for(const p of this.visiblePanes()){if(p===source){p.linkedCursorTime=null;continue}p.linkedCursorTime=time;p.request()}
 }
 clearCursor(){for(const p of this.panes)if(p.linkedCursorTime!=null){p.linkedCursorTime=null;p.request()}}
 snapshotState(){this.capturing=true;try{return snapshotJSON({layout:this.maximized==null?this.layout:'single',panes:this.visiblePanes().map(p=>p.snapshotState())})}finally{this.capturing=false}}
 snapshotCanvas(){
  this.capturing=true;try{const panes=this.visiblePanes(),images=panes.map(p=>p.snapshotCanvas()),rect=this.grid.getBoundingClientRect(),output=document.createElement('canvas');const scale=Math.min(1.5,2200/Math.max(1,rect.width,rect.height));output.width=Math.max(1,Math.round(rect.width*scale));output.height=Math.max(1,Math.round(rect.height*scale));const c=output.getContext('2d');c.fillStyle='#151619';c.fillRect(0,0,output.width,output.height);panes.forEach((p,i)=>{const b=p.el.getBoundingClientRect();c.drawImage(images[i],(b.left-rect.left)*scale,(b.top-rect.top)*scale,b.width*scale,b.height*scale)});return output}finally{this.capturing=false}
 }
}
class Studio{
constructor(trade,options={}){
 this.workspace=options.workspace||null;this.paneIndex=options.paneIndex||0;
 this.reviewGroupId=practiceReview(trade)?null:options.groupId||null;this.groupTrades=this.reviewGroupId?groupMembers(this.reviewGroupId):[];this.groupName=this.groupTrades.length?groupTitle(this.groupTrades):'';
 this.lastPaint=-Infinity;this.autoPages=0;this.id=trade.id;this.trade=trade;this.closed=false;this.abort=new AbortController();this.events=new AbortController();this.bars=[];this.tool='select';this.selected=-1;this.history=[];this.future=[];this.pending=[];this.drag=null;this.mouse=null;this.busy=false;this.dirty=false;this.pageEnds={};this.gapChecks=new Map();this.snapTarget=null;this.touchPoints=new Map();this.chartFocus=false;this.toolsOpen=false;this.settingsOpen=false;this.landscapeLocked=false;this.fullscreenOwned=false;
 const state=options.state||trade.reviewStudio||{};
 this.tf=frames[state.tf]?state.tf:(frames[trade.tf]?trade.tf:'15m');this.src=state.src||(practiceReview(trade)?trade.src:null)||localStorage.getItem('coinChartSrc')||'okx';this.drawings=Array.isArray(state.drawings)?copy(state.drawings):[];this.note=state.note||'';this.rsiOn=state.rsiOn!==false;this.volOn=state.volOn!==false;this.maOn=state.maOn===true;this.split=clamp(state.split||.77,.45,.9);this.view=state.view&&finite(state.view.start)&&finite(state.view.end)&&state.view.end>state.view.start?copy(state.view):null;
 this.chartIndicators=normalizeChartIndicators(state.chartIndicators,state.maOn===true);this.maOn=this.chartIndicators.some(s=>s.type==='ma'&&s.visible);this.studySeries=new Map();this.rsiSettings=lastConfirmedRsiSettings(state.rsiSettings);Object.assign(this,normalizeIndicatorLayout(state));
 if(this.groupTrades.length&&!this.paneIndex){this.view=options.view?copy(options.view):null;if(frames[options.tf])this.tf=options.tf;if(['okx','binance'].includes(options.src))this.src=options.src;}
 this.lastScreenshot=state.lastScreenshot&&/^[a-f0-9]{64}$/.test(state.lastScreenshot.key)&&isSafeRecordId(state.lastScreenshot.id)?{key:state.lastScreenshot.key,id:state.lastScreenshot.id}:null;this.openingSnapshotState=this.snapshotState();
 this.color=/^#[0-9a-f]{6}$/i.test(state.color)?state.color:'#ffffff';this.width=[1,2,3,4].includes(state.width)?state.width:1;this.dash=state.dash||'solid';this.fill=.08;this.opacity=finite(state.opacity)?clamp(state.opacity,0,1):1;this.fontSize=FONT_SIZES.includes(state.fontSize)?state.fontSize:16;this.textLayouts=new WeakMap();this.keepDrawing=!!state.keepDrawing;this.hideDrawings=false;this.lockAll=false;
 this.toolPreferences={version:1,recent:{color:this.color,width:this.width,dash:this.dash,opacity:this.opacity,fill:this.fill,fontSize:this.fontSize},styles:{}};
 let hasToolPreferences=false;try{const saved=JSON.parse(localStorage.getItem('coinReviewToolPreferences'));if(saved&&typeof saved==='object'){hasToolPreferences=true;const recent=drawingStyle(saved.recent);for(const key of COMMON_STYLE_KEYS)if(Object.hasOwn(recent,key))this.toolPreferences.recent[key]=recent[key];for(const tool of DRAW_TOOLS)if(saved.styles?.[tool])this.toolPreferences.styles[tool]=drawingStyle(saved.styles[tool],tool)}}catch(error){}
 if(!hasToolPreferences){
  const reviews=trades.filter(t=>Array.isArray(t.reviewStudio?.drawings)&&t.reviewStudio.drawings.length).map(t=>({review:t.reviewStudio,time:Date.parse(t.reviewStudio.updatedAt||t.updatedAt||t.date)||0})).sort((a,b)=>b.time-a.time);
  for(const {review} of reviews)for(let i=review.drawings.length-1;i>=0;i--){const d=review.drawings[i],tool=G.kind(d);if(DRAW_TOOLS.includes(tool)&&!Object.hasOwn(this.toolPreferences.styles,tool)){this.toolPreferences.styles[tool]=drawingStyle(d,tool);this.preferencesDirty=true}}
 }
 Object.assign(this,this.toolPreferences.recent);
 try{const position=JSON.parse(localStorage.getItem('coinReviewPropertiesPosition'));if(position&&finite(position.x)&&finite(position.y))this.propertiesPosition={x:clamp(position.x,0,1),y:clamp(position.y,0,1)}}catch(error){}
 const magnet=localStorage.getItem('coinReviewMagnet')||state.magnet;this.magnet=['off','weak','strong'].includes(magnet)?magnet:'weak';
 this.el=document.createElement('section');this.el.id=this.paneIndex?'review-studio-pane-'+(this.paneIndex+1):'review-studio';this.el.className='rv-studio';this.el.setAttribute('role','dialog');this.el.setAttribute('aria-label','차트 복기 작업실');
 const groups=G.groups||{trend:['line','ray','extended'],levels:['horizontal','horizontalRay','vertical','cross'],fib:['fib','fibExtension'],shapes:['rect','ellipse','brush']};this.groups=groups;
 this.groupTools={};try{const saved=JSON.parse(localStorage.getItem('coinReviewGroupTools'));for(const [key,items] of Object.entries(groups))if(items.includes(saved?.[key]))this.groupTools[key]=saved[key]}catch(error){}
 try{const template=JSON.parse(localStorage.getItem('coinReviewFibTemplate'));if(Array.isArray(template?.fibSettings?.rows))this.fibTemplate=template}catch(error){}
 this.favoriteTools=[];try{const favorites=JSON.parse(localStorage.getItem('coinReviewFavoriteTools'));if(Array.isArray(favorites))this.favoriteTools=[...new Set(favorites.filter(tool=>DRAW_TOOLS.includes(tool)))];const position=JSON.parse(localStorage.getItem('coinReviewFavoritesPosition'));if(position&&finite(position.x)&&finite(position.y))this.favoritesPosition={x:clamp(position.x,0,1),y:clamp(position.y,0,1)}}catch(error){}
 const menu=(key,initial,label)=>{const tool=this.groupTools[key]||initial;return `<div class="rv-tool-split"><button type="button" data-group-tool="${key}" data-tool="${tool}" title="${G.names[tool]} · 바로 그리기" aria-label="${G.names[tool]}">${icon(tool)}</button><button type="button" class="rv-menu-trigger" data-menu="${key}" title="${label} · 종류 선택" aria-label="${label} 종류 선택" aria-expanded="false">›</button></div>`};
 const tool=(key,shortcut='',labeled=false)=>{const button=`<button type="button" data-tool="${key}" title="${G.names[key]}${shortcut}" aria-label="${G.names[key]}">${icon(key)}${labeled?'<span>'+G.names[key]+'</span>':''}</button>`;return DRAW_TOOLS.includes(key)?`<div class="rv-tool-single">${button}<button type="button" class="rv-single-star" data-favorite="${key}" aria-label="${G.names[key]} 즐겨찾기" aria-pressed="false" title="즐겨찾기에 추가">☆</button></div>`:button};
 const menuTool=key=>`<div class="rv-menu-row" role="none"><button type="button" role="menuitem" data-tool="${key}">${icon(key)}<span>${G.names[key]}</span></button><button type="button" class="rv-tool-star" role="menuitemcheckbox" data-favorite="${key}" aria-label="${G.names[key]} 즐겨찾기" aria-checked="false" title="즐겨찾기에 추가">☆</button></div>`;
 this.el.innerHTML=`<header class="rv-header"><span class="rv-brand">COINLOG / REVIEW</span><strong></strong><span class="rv-badge">복기 작업실 · 0.11.1</span><span class="rv-spacer"></span><span data-save>저장됨</span><button data-act="chart-focus" class="rv-view-button" aria-pressed="false">차트만</button><button data-act="landscape" class="rv-view-button" aria-pressed="false">가로보기</button><button data-act="notes" aria-expanded="true">복기 메모</button><button data-act="close" title="현재 차트를 스크린샷에 저장하고 닫기">스크린샷 저장 후 닫기</button><button data-act="close-only" title="작도·메모만 자동 저장하고 스크린샷 추가 없이 닫기">닫기 ✕</button></header>
 <nav class="rv-mobile-bar" aria-label="모바일 차트 조작"><select data-mobile-tf aria-label="모바일 시간봉">${TF_BTNS.map(([tf,label])=>`<option value="${tf}">${label}</option>`).join('')}</select><button data-act="out" aria-label="차트 축소">−</button><button data-act="in" aria-label="차트 확대">＋</button><button data-act="home">내 위치</button><button data-act="indicator-picker">지표</button><button data-act="mobile-tools" aria-expanded="false" aria-controls="rv-drawing-tools">작도</button><button data-act="mobile-settings" aria-expanded="false" aria-controls="rv-settings-sheet">설정</button></nav>
 <section class="rv-settings-strip" id="rv-settings-sheet" aria-label="차트와 작도 설정"><header class="rv-mobile-sheet-head"><strong>차트 · 작도 설정</strong><button data-act="mobile-settings" aria-label="차트 설정 닫기">닫기</button></header><h3 class="rv-mobile-heading">차트 · 지표</h3>
 <div class="rv-controls"><select aria-label="데이터 거래소" data-source><option value="okx">OKX 선물</option><option value="binance">Binance 현물</option></select><div class="rv-timeframes">${TF_BTNS.map(([tf,label])=>`<button data-frame="${tf}">${label}</button>`).join('')}</div><select aria-label="시간봉" data-tf>${TF_BTNS.map(([tf,label])=>`<option value="${tf}">${label}</option>`).join('')}</select><span class="rv-divider"></span><button data-act="home">내 매매 위치</button><button data-act="mark-entry" title="진입한 캔들에 실제 진입가를 짧은 가로선으로 표시">진입가 표시</button><button data-act="set-stop">손절 설정</button><button data-act="auto">가격 자동</button><button data-act="out" title="축소">−</button><button data-act="in" title="확대">＋</button><button data-act="older">이전 캔들</button><button data-act="newer">이후 캔들</button><button data-act="indicator-picker" class="rv-indicator-button">▥ 지표</button><button data-act="vol">거래량</button><button data-act="rsi">RSI</button><span class="rv-spacer"></span><button data-act="undo" title="Ctrl+Z">↶ 취소</button><button data-act="redo" title="Ctrl+Shift+Z">↷ 다시</button><button data-act="snapshot" title="현재 차트를 이 거래의 스크린샷에 추가">스크린샷 저장</button><button data-act="export">이미지 다운로드</button></div>
 <h3 class="rv-mobile-heading">작도 스타일</h3><div class="rv-drawing-options"><span data-current-tool>선택</span><button data-act="properties">⚙ 설정</button><span class="rv-divider"></span><label>색 <input aria-label="작도 색상" type="color" value="${this.color}" hidden><button type="button" class="rv-color-trigger" data-color-open="toolbar" aria-label="작도 색상표" aria-haspopup="dialog" aria-expanded="false"><i data-color-sample="toolbar"></i></button></label><label data-font-control hidden>글씨 <select data-font-size aria-label="글씨 크기">${FONT_SIZES.map(n=>`<option value="${n}">${n}px</option>`).join('')}</select></label><label>굵기 <select data-width aria-label="선 굵기">${[1,2,3,4].map(n=>`<option value="${n}">${n}px</option>`).join('')}</select></label><select data-dash aria-label="선 모양"><option value="solid">실선</option><option value="dashed">긴 점선</option><option value="dotted">점선</option></select><button data-act="extend-left" title="선택한 선·채널·피보를 왼쪽으로 연장">← 연장</button><button data-act="extend-right" title="선택한 선·채널·피보를 오른쪽으로 연장">연장 →</button><button data-act="fill">영역 채우기</button><button data-act="fib-levels">피보 설정</button><button data-act="fib-reverse">피보 반전</button><div class="rv-annotation-tools" role="toolbar" aria-label="표시 도구">${tool('arrow',' · 설명용 화살표',true)}${tool('text','',true)}${tool('circle','',true)}${tool('paintRect',' · 드래그해서 그리기',true)}${tool('shortLine','',true)}</div><span class="rv-spacer"></span><button data-act="lock">선택 잠금</button><button data-act="delete">선택 삭제</button></div>
 <div class="rv-mobile-extra"><button data-act="notes">복기 메모</button><button data-act="close">스크린샷 저장 후 닫기</button></div></section>
 <div class="rv-body"><nav id="rv-drawing-tools" class="rv-tools" aria-label="작도 도구">${tool('select',' · V')}${menu('trend','line','추세선 · 반직선 · 연장선')}${menu('levels','horizontal','수평선 · 수평 반직선 · 수직선 · 십자선')}${menu('fib','fib','피보나치 되돌림 · 추세 기반 확장')}${menu('shapes','rect','사각형 · 타원 · 브러시')}${menu('patterns','xabcd','패턴 · 엘리엇 파동')}${menu('forecast','longPosition','예측 · 거래량 · 측정')}${menu('notes','text','텍스트 · 콘텐츠')}${menu('icons','emoji','이모지 · 스티커 · 아이콘')}${tool('measure')}<button type="button" data-menu="favorites" class="rv-favorites-menu rv-menu-trigger" title="도구 즐겨찾기 설정" aria-label="도구 즐겨찾기 설정" aria-expanded="false">☆</button><div class="rv-tool-separator"></div><button data-act="magnet" title="자석: 캔들의 시가·고가·저가·종가에 맞춤 · M 또는 Ctrl 임시 전환" aria-label="자석 모드">${icon('magnet')}<small data-magnet-mode></small></button><button data-act="keep" title="연속 작도" aria-label="연속 작도">${icon('keep')}</button><button data-act="hide" title="전체 작도 숨기기" aria-label="전체 작도 숨기기">${icon('eye')}</button><button data-act="lock-all" title="전체 작도 잠금" aria-label="전체 작도 잠금">${icon('lock')}</button>${tool('eraser')}<button data-act="clear" title="현재 차트의 잠기지 않은 작도 삭제 · 공통 작도 포함 · Ctrl+Z로 복구" aria-label="현재 차트 작도 삭제">${icon('trash')}</button></nav>
 <div class="rv-chart"><canvas tabindex="0" aria-label="복기 차트. 가격과 RSI 작도 및 별도 거래량 영역 사각형 작도 가능. 두 손가락 또는 휠 확대 축소, 드래그 이동, 가격축 드래그로 세로 배율 조절"></canvas><div class="rv-info"></div>
 <div class="rv-pane-header" data-pane-header="rsi" hidden><button type="button" class="rv-pane-title" data-act="rsi-settings" title="RSI 설정 · 차트 영역 더블클릭으로도 열기" aria-label="RSI 설정"><span data-pane-label="rsi"></span></button><div class="rv-pane-actions"><button type="button" data-pane-move="rsi:-1" aria-label="RSI 위로 이동" title="RSI 위로 이동">↑</button><button type="button" data-pane-move="rsi:1" aria-label="RSI 아래로 이동" title="RSI 아래로 이동">↓</button><button type="button" data-act="rsi-settings" aria-label="RSI 상세 설정" title="RSI 설정">⚙</button></div></div>
 <div class="rv-pane-header" data-pane-header="volume" hidden><button type="button" class="rv-pane-title" data-act="volume-info" title="선택 캔들의 거래량 자세히 보기"><span data-pane-label="volume"></span></button><div class="rv-pane-actions"><button type="button" data-pane-move="volume:-1" aria-label="거래량 위로 이동" title="거래량 위로 이동">↑</button><button type="button" data-pane-move="volume:1" aria-label="거래량 아래로 이동" title="거래량 아래로 이동">↓</button><button type="button" data-act="volume-overlay" aria-label="거래량을 가격 차트에 겹치기" title="거래량을 가격 차트에 겹치기" hidden>▣</button></div></div><div class="rv-study-headers" aria-label="추가한 가격 지표" hidden></div><nav class="rv-favorites" aria-label="즐겨찾기 도구" hidden><button type="button" data-favorites-drag aria-label="즐겨찾기 바 이동" title="드래그해서 이동 · 방향키로도 이동">⠿</button><div data-favorite-items></div></nav>
 <div class="rv-quick" role="toolbar" aria-label="선택한 작도 빠른 편집" hidden>
  <button type="button" data-color-open="quick" class="rv-quick-color" aria-label="선 색상" title="선 색상" aria-haspopup="dialog" aria-expanded="false">${icon('pen')}<i data-color-sample="quick"></i></button>
  <button type="button" data-quick="text" aria-label="글자 편집" title="글자 편집">${icon('text')}</button>
  <select data-quick-width aria-label="선택한 선 굵기" title="선 굵기">${[1,2,3,4].map(n=>`<option value="${n}">${n}px</option>`).join('')}</select>
  <select data-quick-dash aria-label="선택한 선 모양" title="선 모양"><option value="solid" aria-label="실선">━━</option><option value="dashed" aria-label="긴 점선">╍ ╍</option><option value="dotted" aria-label="점선">····</option></select>
  <span class="rv-quick-separator"></span>
  <button type="button" data-quick="settings" aria-label="작도 상세 설정" title="상세 설정">${icon('settings')}</button>
  <button type="button" data-quick="lock" aria-label="작도 잠금" title="작도 잠금" aria-pressed="false">${icon('unlock')}</button>
  <button type="button" data-quick="delete" aria-label="선택한 작도 삭제" title="삭제">${icon('trash')}</button>
 </div>
 <dialog class="rv-properties rv-settings-dialog rv-object-dialog" aria-label="작도 설정" hidden><form novalidate>
 <header data-prop-drag tabindex="0" aria-label="세부 설정창 이동" title="드래그해서 이동 · 방향키로도 이동"><h3 data-prop-title>작도 세부 설정</h3><button type="button" data-act="properties-close" aria-label="세부 설정 닫기">✕</button></header>
 <nav class="rv-fib-tabs" role="tablist" aria-label="작도 설정 탭">${[["style","모양"],["text","글자"],["coordinates","좌표"],["visibility","보이는 주기"]].map(([name,label])=>`<button type="button" role="tab" data-prop-tab="${name}" id="rv-prop-tab-${name}" aria-controls="rv-prop-panel-${name}">${label}</button>`).join('')}</nav>
 <div class="rv-fib-scroll"><fieldset data-prop-fields><section data-prop-panel="style" role="tabpanel" id="rv-prop-panel-style" aria-labelledby="rv-prop-tab-style"><div class="rv-prop-grid"><label>색상<input type="color" data-prop="color" aria-label="선택 작도 색상" hidden><input type="hidden" data-prop="opacity"><button type="button" class="rv-color-trigger" data-color-open="properties" aria-label="선택 작도 색상표" aria-haspopup="dialog" aria-expanded="false"><i data-color-sample="properties"></i></button></label><label>굵기<select data-prop="width">${[1,2,3,4].map(n=>`<option value="${n}">${n}px</option>`).join('')}</select></label></div>
 <label>선 모양<select data-prop="dash"><option value="solid">실선</option><option value="dashed">긴 점선</option><option value="dotted">점선</option></select></label>
 <div data-prop-extensions class="rv-prop-checks"><label><input type="checkbox" data-prop="extendLeft">왼쪽 연장</label><label><input type="checkbox" data-prop="extendRight">오른쪽 연장</label></div>
 <label data-prop-fill-row>영역 불투명도 <span data-prop-fill-value></span><input type="range" min="0" max="40" step="1" data-prop="fill"></label>
 <label data-prop-midline-row class="rv-prop-check"><input type="checkbox" data-prop="midline">채널 중심선 표시</label>
 <div data-prop-fib-row><button type="button" data-act="fib-levels">피보나치 전체 설정…</button><label>피보나치 비율<textarea data-prop="levels" rows="3" aria-label="피보나치 비율"></textarea></label><small>쉼표로 구분 · 2~24개 · -20~20</small><div class="rv-prop-checks"><label><input type="checkbox" data-prop="reverse">피보 반전</label><label><input type="checkbox" data-prop="showLabels">비율·가격 표시</label></div></div>
 <label data-prop-marker-row hidden><span data-prop-marker-label>표시 크기</span><input type="number" min="6" max="160" step="1" data-prop="markerSize" aria-label="표시 크기 (px)"></label>
 <div class="rv-prop-grid" data-prop-circle-row hidden><label>너비 (px)<input type="number" min="6" max="160" step="1" data-prop="markerWidth"></label><label>높이 (px)<input type="number" min="6" max="160" step="1" data-prop="markerHeight"></label></div>
 <label data-prop-price-row class="rv-prop-check"><input type="checkbox" data-prop="showPriceLabel">가격 라벨</label>
 </section><section data-prop-panel="text" role="tabpanel" id="rv-prop-panel-text" aria-labelledby="rv-prop-tab-text" hidden>
 <div data-prop-text-row><label>글자<textarea data-prop="text" rows="3" maxlength="300"></textarea></label><label>글자 색상<input type="color" data-prop="labelColor"></label><label>글자 크기<select data-prop="fontSize">${FONT_SIZES.map(n=>`<option value="${n}">${n}px</option>`).join('')}</select></label><label data-prop-text-border-row class="rv-prop-check"><input type="checkbox" data-prop="boxBorder">텍스트 상자 테두리</label><button type="button" data-act="text-fit">글자에 맞추기</button><small>가운데 정렬 · 모서리와 테두리를 드래그해 크기 조절 · 여백은 글자에 맞추기로 줄일 수 있어요.</small></div>
 </section><section data-prop-panel="coordinates" role="tabpanel" id="rv-prop-panel-coordinates" aria-labelledby="rv-prop-tab-coordinates" hidden><p class="rv-fib-muted">기준점의 값과 시간을 직접 입력하세요. 시간은 한국 시간입니다.</p><section data-prop-anchors aria-label="기준점 좌표"></section></section>
 <section data-prop-panel="visibility" role="tabpanel" id="rv-prop-panel-visibility" aria-labelledby="rv-prop-tab-visibility" hidden><label>표시할 시간봉<select data-prop="scope"><option value="all">모든 시간봉</option><option value="timeframe">현재 시간봉만</option><option value="frames">시간봉 직접 선택</option></select></label>
 <div class="rv-frame-choices" data-prop-frames hidden>${TF_BTNS.map(([tf,label])=>`<label><input type="checkbox" data-prop-frame="${tf}">${label}</label>`).join('')}</div>
 </section></fieldset>
 <label class="rv-prop-check rv-object-lock"><input type="checkbox" data-prop="locked">작도 잠금</label></div><p class="rv-prop-message" data-prop-message aria-live="polite"></p>
 <footer><small data-prop-live>변경 즉시 반영 · 자동 저장</small><select data-prop-template aria-label="모양 템플릿" hidden><option value="">템플릿</option><option value="save">이 모양 저장</option><option value="load">저장한 모양 적용</option></select><button type="button" data-act="properties-close" data-prop-dismiss>닫기</button><button type="submit" data-prop-confirm hidden>확인</button></footer>
 </form></dialog></div>
 <aside class="rv-note"><button class="rv-note-close" data-act="notes" aria-label="복기 메모 닫기">닫기</button><h3>이 매매의 복기</h3><div data-summary></div><label>관찰 · 판단 · 다음 과제</label><textarea placeholder="어떤 흐름을 보고 진입했나?\n놓친 신호는?\n다음 매매에서 바꿀 행동은?"></textarea><div class="rv-help"><b>작도 사용법</b><p>‘스크린샷 저장’은 현재 차트를 이 거래의 첨부 목록에 추가합니다. ‘스크린샷 저장 후 닫기’는 이미지를 저장하고 닫습니다. ‘닫기’는 작도·메모만 자동 저장하고 스크린샷을 추가하지 않습니다. 같은 화면은 중복 추가하지 않습니다.</p><p>가격 차트와 RSI 영역 모두 같은 도구로 작도할 수 있어요. RSI의 선은 RSI 값 기준으로 저장됩니다. 별도 거래량 영역에는 사각형·사각형 표시를 그릴 수 있고, 자석의 영향을 받지 않아요.</p><p>짧은 가로선: 한 번 클릭 · 원 표시·사각형 표시: 한 모서리에서 반대 모서리까지 드래그 · 자석 무관<br>‘진입가 표시’로 진입 캔들에 실제 진입가를 표시할 수 있어요. 원·사각형의 위·아래 손잡이는 높이만, 좌·우 손잡이는 너비만 바꿉니다. 모서리는 두 방향을 함께 조절합니다. 설정에서도 너비·높이를 따로 입력할 수 있어요.</p><p>왼쪽 작도 도구 또는 위쪽 표시 도구 선택 → 차트에 점 찍기<br>평행 채널·피보 확장: 3개 점<br>다른 선·도형·피보 되돌림: 2개 점<br>브러시: 누른 채 드래그<br>텍스트: 클릭 또는 상자를 그린 뒤 바로 입력 · 가운데 정렬<br>텍스트 모서리·테두리: 크기 조절 · 글자에 맞추기: 여백 줄이기</p><p>자석 M: 끔 → 약 → 강<br>Ctrl/⌘ 누른 동안 자석 임시 전환<br>V: 선택 · Esc: 진행 중 작도 취소<br>Delete: 선택 삭제<br>Ctrl+Z / Ctrl+Shift+Z: 취소 / 다시</p><p>작도를 한 번 클릭하면 빠른 편집 도구가 뜹니다. 선택된 텍스트를 다시 한 번 클릭하면 차트 위에서 글자를 입력합니다. 더블클릭하면 모양·글자·좌표·보이는 주기를 설정할 수 있어요. 상단의 원 표시·사각형 표시는 자석과 무관하게 드래그해 그립니다. 클릭만 하면 생성되지 않습니다. 기준점을 드래그해 수정하고 선을 잡아 통째로 옮길 수 있어요.</p><p>선·채널·피보·도형은 모든 시간봉에 표시됩니다. 화살표·텍스트는 그린 시간봉에 남습니다. 세부 설정에서 각 작도의 표시 범위를 바꿀 수 있어요.</p></div></aside></div>
 <div class="rv-tool-menu" role="menu" hidden>${Object.entries({...groups,favorites:DRAW_TOOLS}).map(([key,items])=>`<div data-menu-group="${key}" hidden>${key==='favorites'?'<p class="rv-menu-heading">도구 즐겨찾기</p>':''}${items.map(menuTool).join('')}${key==='icons'?'<div class="rv-emoji-grid">'+Array.from('😀😃😄😁😆😅😂🤣😊😇🙂🙃😉😍😘😎🤓🥳🤔😐🙄😢😭😤😡🤯😱😴💪👍👎👏🙏✌🤝👀💡🔥⭐❤🎯🚀💎💰📈📉🐂🐻🐶🐱🦊🐯🦁🐸🐵🐼🐨🐷👽👻🤖🎃🌞🌙☀⚡☁❄☂☕🍎🍔⚽🏀🎾🏆🏅🎮🎲🎸🎵✈🚗🏠⚑◆●★✓✕').map(x=>'<button type="button" data-emoji="'+x+'" aria-label="'+x+'">'+x+'</button>').join('')+'</div>':''}</div>`).join('')}</div>
 <div class="rv-color-palette" data-color-palette role="dialog" aria-label="색상 선택" hidden><div class="rv-palette-head"><span>색상</span><button type="button" data-act="color-close" aria-label="색상표 닫기">✕</button></div><div class="rv-palette-grid">${PALETTE.map(color=>`<button type="button" data-swatch="${color}" title="${color}" aria-label="${color}" style="background:${color}"></button>`).join('')}</div><div class="rv-palette-custom"><input data-palette-hex aria-label="색상 코드" maxlength="7" spellcheck="false"><button type="button" data-act="color-close">닫기</button><label title="사용자 색상">＋<input type="color" data-custom-color aria-label="사용자 색상 직접 선택"></label></div><label class="rv-palette-opacity">불투명도 <span data-palette-percent>100%</span><input type="range" min="0" max="100" value="100" data-palette-opacity></label><p data-palette-message role="status"></p></div>
 <dialog class="rv-indicator-dialog" aria-labelledby="rv-indicator-title"><form novalidate>
 <header><h3 id="rv-indicator-title">RSI 설정</h3><button type="button" data-act="rsi-cancel" aria-label="RSI 설정 닫기">✕</button></header>
 <div class="rv-indicator-body"><div class="rv-indicator-fields">
 <label>기간<input type="number" data-rsi="period" min="2" max="200" step="1" required inputmode="numeric"></label>
 <label>선 색상<input type="color" data-rsi="color"></label>
 <label>선 굵기<select data-rsi="width">${[1,1.5,2,2.5,3,3.5,4].map(n=>`<option value="${n}">${n}px</option>`).join('')}</select></label>
 <label>선 모양<select data-rsi="dash"><option value="solid">실선</option><option value="dashed">파선</option><option value="dotted">점선</option></select></label></div>
 <h4>기준선 <small>0~100 · 최대 8개</small></h4><div data-rsi-levels></div>
 <div class="rv-indicator-options"><button type="button" data-act="rsi-add-level">＋ 기준선 추가</button><label><input type="checkbox" data-rsi="showLabels">축에 기준선 숫자 표시</label></div>
 <p data-rsi-error role="alert"></p><p class="rv-indicator-help">확인한 RSI 설정은 이 기기에서 다음에 여는 복기와 새 분할 차트에도 이어집니다. 이미 열려 있는 다른 차트와 그려 둔 작도는 유지됩니다.</p></div>
 <footer><button type="button" data-act="rsi-defaults">기본값</button><span class="rv-spacer"></span><button type="button" data-act="rsi-cancel">취소</button><button type="submit" class="rv-confirm">확인</button></footer>
 </form></dialog>
 <dialog class="rv-volume-dialog rv-indicator-dialog" aria-labelledby="rv-volume-title"><header><h3 id="rv-volume-title">캔들 거래량</h3><button type="button" data-act="volume-close" aria-label="거래량 창 닫기">✕</button></header><div class="rv-indicator-body"><label>거래량 표시 단위<select data-volume-unit><option value="base">코인 수량 (BTC 등)</option><option value="contracts">계약 수 (OKX 선물)</option><option value="quote">거래대금 (USDT)</option></select></label><p data-volume-time></p><p data-volume-selected></p><p data-volume-details></p><p data-volume-missing hidden>이 캔들에는 선택한 단위의 수량이 저장되어 있지 않아요. 계약 수를 코인 수량으로 바꾸어 표시하지 않습니다.</p><p class="rv-indicator-help">선택한 거래소가 제공한 값입니다. 커서를 올리거나 차트를 터치하면 해당 캔들의 거래량을 볼 수 있어요.</p></div><footer><button type="button" data-act="volume-close">닫기</button></footer></dialog>
 <dialog class="rv-study-picker rv-indicator-dialog" aria-labelledby="rv-study-picker-title">
 <header><h3 id="rv-study-picker-title">지표</h3><button type="button" data-act="study-picker-close" aria-label="지표 목록 닫기">✕</button></header>
 <div class="rv-indicator-body"><input type="search" data-study-search placeholder="지표 검색 · MA, EMA, 볼린저밴드" aria-label="지표 검색"><div data-study-catalog></div><p data-study-feedback role="status" aria-live="polite"></p><h4>차트에 추가한 지표</h4><div data-study-list></div><p class="rv-indicator-help">MA·EMA는 서로 다른 기간으로 여러 개 추가할 수 있어요. 가격 지표는 최대 12개이며, 설정은 이 거래의 복기에 저장됩니다.</p></div><footer><button type="button" data-act="study-picker-close">닫기</button></footer></dialog>
 <dialog class="rv-study-settings rv-indicator-dialog" aria-labelledby="rv-study-title"><form novalidate>
 <header><h3 id="rv-study-title">지표 설정</h3><button type="button" data-act="study-cancel" aria-label="지표 설정 닫기">✕</button></header>
 <div class="rv-indicator-body"><div class="rv-indicator-fields">
 <label>기간<input data-study="period" type="number" min="1" max="1000" step="1" required inputmode="numeric"></label>
 <label>가격 기준<select data-study="source"><option value="close">종가</option><option value="open">시가</option><option value="high">고가</option><option value="low">저가</option><option value="hl2">고가·저가 평균</option><option value="hlc3">고가·저가·종가 평균</option><option value="ohlc4">시가·고가·저가·종가 평균</option></select></label>
 <label>선 색상<input data-study="color" type="color"></label><label>선 굵기<select data-study="width">${[1,1.5,2,2.5,3,4].map(n=>`<option value="${n}">${n}px</option>`).join('')}</select></label>
 <label>선 모양<select data-study="dash"><option value="solid">실선</option><option value="dashed">파선</option><option value="dotted">점선</option></select></label>
 </div><div data-study-bands><h4>볼린저밴드</h4><div class="rv-indicator-fields">
 <label>표준편차 배수<input data-study="multiplier" type="number" min="0.1" max="10" step="0.1" required inputmode="decimal"></label><label>중심선 종류<select data-study="basis"><option value="ma">MA · 단순 이동평균</option><option value="ema">EMA · 지수 이동평균</option></select></label>
 <label>상단선 색상<input data-study="upperColor" type="color"></label><label>하단선 색상<input data-study="lowerColor" type="color"></label><label>배경색<input data-study="fillColor" type="color"></label><label>배경 불투명도 (%)<input data-study="fillOpacity" type="number" min="0" max="50" step="1" required inputmode="numeric"></label>
 </div></div><p data-study-error role="alert"></p><p class="rv-indicator-help">현재 차트의 거래소·시간봉으로 계산합니다. 기간보다 캔들이 부족하거나 데이터가 끊긴 구간은 선을 이어 그리지 않습니다.</p></div>
 <footer><button type="button" data-act="study-cancel">취소</button><button type="submit" class="rv-confirm">확인</button></footer></form></dialog>
 <dialog class="rv-stop-dialog" aria-labelledby="rv-stop-title"><form novalidate>
 <header><h3 id="rv-stop-title">손절 기준가 설정</h3><button type="button" data-act="stop-cancel" aria-label="손절 설정 닫기">✕</button></header>
 <p data-stop-summary></p><label for="rv-stop-price">손절가</label><input id="rv-stop-price" data-stop-price type="number" step="any" inputmode="decimal" placeholder="손절 기준가 입력" aria-describedby="rv-stop-error">
 <div class="rv-stop-shortcuts"><button type="button" data-act="stop-use-exit">청산가와 동일</button><button type="button" data-act="stop-pick">차트에서 선택</button><button type="button" data-act="stop-clear">손절가 비우기</button></div>
 <p id="rv-stop-error" data-stop-error role="status"></p><p class="rv-stop-help">확인하면 이 거래의 손절선과 거래 기록에 함께 저장됩니다.</p>
 <footer><button type="button" data-act="stop-cancel">취소</button><button type="submit" class="rv-stop-confirm">확인</button></footer>
 </form></dialog>
 <div class="rv-stop-pick-notice" hidden><span>차트에서 손절 가격을 선택하세요.</span><button type="button" data-act="stop-pick-cancel">취소</button></div>
 <button class="rv-focus-return" data-act="chart-focus" aria-label="차트 메뉴 다시 보기">메뉴 보기</button><p class="rv-view-message" role="status" aria-live="polite" hidden></p>
 <footer class="rv-status"><span data-status role="status" aria-live="polite">차트 불러오는 중…</span><button type="button" data-act="repair-gaps" hidden>빈 구간 다시 조회</button><span class="rv-spacer"></span><span data-hint>도구를 선택해 복기를 시작하세요</span></footer>`;
 if(this.paneIndex){const ids=new Map();this.el.querySelectorAll('[id]').forEach(n=>{const old=n.id;n.id=old+'-pane-'+this.paneIndex;ids.set(old,n.id)});this.el.querySelectorAll('[for],[aria-labelledby],[aria-describedby],[aria-controls]').forEach(n=>{for(const key of ['for','aria-labelledby','aria-describedby','aria-controls'])if(n.hasAttribute(key))n.setAttribute(key,n.getAttribute(key).split(' ').map(id=>ids.get(id)||id).join(' '))})}
 document.body.append(this.el);this.oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';this.q('strong').textContent=trade.symbol+' / '+(trade.dir==='short'?'SHORT':'LONG');this.q('[data-summary]').textContent=hoverTimeFormat.format(new Date(trade.date))+' · 진입 '+(trade.entry??'—');this.q('.rv-note textarea').value=this.note;this.q('[data-tf]').value=this.tf;this.q('[data-mobile-tf]').value=this.tf;this.q('[data-source]').value=this.src;
 if(this.groupTrades.length){
  this.q('strong').textContent=this.trade.symbol+' / '+this.groupName;
  const bar=document.createElement('div');bar.className='rv-trade-group';
  bar.innerHTML='<label>선택 거래 <select data-review-member aria-label="구간에서 복기할 거래"></select></label><span data-member-info></span><small>작도·메모·손절은 선택한 거래에 저장 · B 매수 / S 매도 · 번호는 거래 순서</small>';
  const select=bar.querySelector('select');this.groupTrades.forEach((t,i)=>{const option=document.createElement('option');option.value=t.id;option.textContent='#'+(i+1)+' '+(t.dir==='short'?'숏':'롱')+' · '+hoverTimeFormat.format(new Date(t.date))+(tradeHidden(t)?' · 숨김':'');select.append(option)});select.value=this.id;
  bar.querySelector('[data-member-info]').textContent=this.groupTrades.length+'건 · '+groupTimeLabel(this.groupTrades);
  this.q('.rv-header').after(bar);this.on(select,'change',()=>{const id=select.value,view=copy(this.view);select.value=this.id;openGroupReview(this.reviewGroupId,id,view,{tf:this.tf,src:this.src})});
  this.el.querySelectorAll('[data-act=home]').forEach(el=>el.textContent='전체 구간');
 }
 this.canvas=this.q('canvas');this.ctx=this.canvas.getContext('2d');this.box=this.q('.rv-chart');
 this.mobileQuery=window.matchMedia('(max-width: 900px), (max-height: 500px) and (pointer: coarse)');
 this.updateMobileLayout();this.on(window,'resize',()=>this.updateMobileLayout());
 if(window.visualViewport)this.on(window.visualViewport,'resize',()=>this.updateMobileLayout());
 this.on(document,'fullscreenchange',()=>{
  if(this.fullscreenOwned&&document.fullscreenElement!==this.el){this.fullscreenOwned=false;this.wantFullscreen=false;this.releaseOrientation();this.setChartFocus(false)}this.updateMobileLayout();
 });
 this.on(this.el,'click',e=>{const b=e.target.closest('button');if(!b)return;this.cancelPendingTextEdit();if(b.dataset.studyAdd){this.addStudy(b.dataset.studyAdd);return}if(b.dataset.studyEdit){this.openStudySettings(b.dataset.studyEdit);return}if(b.dataset.studyToggle){this.toggleStudy(b.dataset.studyToggle);return}if(b.dataset.studyRemove){this.removeStudy(b.dataset.studyRemove);return}if(b.dataset.paneMove){const [pane,step]=b.dataset.paneMove.split(':');this.moveIndicator(pane,Number(step));return}if(b.hasAttribute('data-rsi-remove')){b.closest('[data-rsi-level]').remove();this.q('[data-act=rsi-add-level]').disabled=false;return}if(b.dataset.quick){this.quickAction(b.dataset.quick);return}if(b.dataset.emoji){this.chosenEmoji=b.dataset.emoji;this.setTool('emoji');return}if(b.dataset.favorite){this.toggleFavorite(b.dataset.favorite);return}if(b.dataset.colorOpen)this.openColorPalette(b.dataset.colorOpen,b);if(b.dataset.swatch)this.chooseColor(b.dataset.swatch);if(b.dataset.menu)this.toggleMenu(b.dataset.menu,b);if(b.dataset.tool)this.setTool(b.dataset.tool);if(b.dataset.frame&&b.dataset.frame!==this.tf)this.changeMarket(b.dataset.frame,this.src);if(b.dataset.act){this.action(b.dataset.act);if(this.q('.rv-study-picker').open)this.renderStudyPicker()}});
 this.on(this.el,'pointerdown',e=>{this.cancelPendingTextEdit();if(this.inlineText&&!e.target.closest('.rv-inline-text-editor,[data-font-control]')&&!this.inlineText.composing)this.finishInlineText(true,{focus:false});if(!e.target.closest('.rv-tool-menu,.rv-menu-trigger'))this.hideMenu();if(!e.target.closest('[data-color-palette],[data-color-open]'))this.hideColorPalette()});
 for(const type of ['copy','cut'])this.on(this.el,type,e=>{const field=e.target.closest?.('textarea,input');if(field&&field.selectionStart!==field.selectionEnd)this.copiedText=true});
 this.on(this.q('input[type=color]'),'change',e=>this.setStyle('color',e.target.value));this.on(this.q('[data-width]'),'change',e=>this.setStyle('width',Number(e.target.value)));this.on(this.q('[data-dash]'),'change',e=>this.setStyle('dash',e.target.value));
 this.on(this.q('[data-quick-width]'),'change',e=>this.setStyle('width',Number(e.target.value)));
 this.on(this.q('[data-quick-dash]'),'change',e=>this.setStyle('dash',e.target.value));
 this.on(this.q('[data-prop-template]'),'change',e=>this.handleShapeTemplate(e.target));
 this.on(this.q('.rv-indicator-dialog form'),'submit',e=>{e.preventDefault();this.saveRsiSettings()});
 this.on(this.q('.rv-indicator-dialog'),'cancel',e=>{e.preventDefault();this.closeRsiSettings()});
 this.on(this.q('[data-study-search]'),'input',()=>this.renderStudyPicker());
 this.on(this.q('.rv-study-picker'),'cancel',e=>{e.preventDefault();this.closeStudyPicker()});
 this.on(this.q('.rv-study-settings'),'cancel',e=>{e.preventDefault();this.closeStudySettings()});
 this.on(this.q('.rv-study-settings form'),'submit',e=>{e.preventDefault();this.saveStudySettings()});
 this.on(this.q('.rv-volume-dialog'),'cancel',e=>{e.preventDefault();this.closeVolumeInfo()});
 this.on(this.q('[data-volume-unit]'),'change',e=>{try{setChartVolumeUnit(e.target.value)}catch(error){e.target.value=chartVolumeUnit(this.src);this.status('거래량 단위 설정을 저장하지 못했어요.',true)}});
 this.on(window,'coinlog-volume-unit',()=>{this.request();if(this.q('.rv-volume-dialog').open)this.updateVolumeInfo()});
 this.on(this.q('.rv-stop-dialog form'),'submit',e=>{e.preventDefault();this.saveStop()});
 this.on(this.q('.rv-stop-dialog'),'cancel',e=>{e.preventDefault();this.closeStopDialog()});
 this.on(this.q('[data-stop-price]'),'input',()=>this.validateStopInput());
 this.on(this.q('.rv-note textarea'),'input',e=>{this.note=e.target.value;this.changed()});
 this.on(this.q('.rv-properties form'),'submit',e=>{e.preventDefault();if(this.propertyPreview)this.confirmProperties();else this.applyProperties({live:true,source:'properties-submit'})});
 for(const event of ['input','change'])this.on(this.q('.rv-properties form'),event,e=>{if(e.target.matches('[data-prop],[data-anchor-price],[data-anchor-time],[data-prop-frame]'))this.applyProperties({live:true,source:e.target})});
 this.on(this.q('[data-prop=fill]'),'input',e=>{this.q('[data-prop-fill-value]').textContent=e.target.value+'%'});
 this.on(this.q('[data-font-size]'),'change',e=>this.setStyle('fontSize',Number(e.target.value)));
 for(const event of ['input','change'])this.on(this.q('[data-custom-color]'),event,e=>this.chooseColor(e.target.value,false));
 this.on(this.q('[data-palette-opacity]'),'input',e=>{this.q('[data-palette-percent]').textContent=e.target.value+'%';this.chooseOpacity(Number(e.target.value)/100)});
 this.on(this.q('[data-palette-opacity]'),'change',e=>this.chooseOpacity(Number(e.target.value)/100));
 this.on(this.q('[data-palette-hex]'),'keydown',e=>{if(e.key==='Enter'){e.preventDefault();this.chooseColor(e.target.value)}});
 this.on(this.q('[data-palette-hex]'),'input',e=>{if(/^#[0-9a-f]{6}$/i.test(e.target.value.trim()))this.chooseColor(e.target.value,false)});
 this.on(this.q('.rv-properties'),'cancel',e=>{e.preventDefault();if(!this.q('[data-color-palette]').hidden){this.hideColorPalette();this.paletteButton?.focus()}else this.closeProperties()});
 this.on(this.q('.rv-properties'),'close',()=>{if(this.propertiesVisible)this.closeProperties()});
 this.on(this.q('.rv-properties .rv-fib-tabs'),'click',e=>{const tab=e.target.closest('[data-prop-tab]');if(tab)this.propertiesTab(tab.dataset.propTab)});
 this.on(this.q('.rv-properties .rv-fib-tabs'),'keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const names=['style','text','coordinates','visibility'],index=names.indexOf(e.target.dataset.propTab),next=e.key==='Home'?0:e.key==='End'?names.length-1:(index+(e.key==='ArrowRight'?1:names.length-1))%names.length;this.propertiesTab(names[next]);this.q('[data-prop-tab='+names[next]+']').focus()});
 this.on(this.q('[data-prop-drag]'),'pointerdown',e=>this.startPropertiesDrag(e));
 this.on(document,'pointermove',e=>{this.movePropertiesDrag(e);this.moveFavoritesDrag(e)});this.on(document,'pointerup',()=>{this.endPropertiesDrag();this.endFavoritesDrag()});this.on(document,'pointercancel',()=>{this.endPropertiesDrag();this.endFavoritesDrag()});
 this.on(this.q('[data-favorites-drag]'),'pointerdown',e=>this.startFavoritesDrag(e));this.on(this.q('[data-favorites-drag]'),'keydown',e=>{const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(!delta)return;e.preventDefault();const r=this.q('.rv-favorites').getBoundingClientRect(),box=this.box.getBoundingClientRect();this.placeFavorites(r.left-box.left+delta[0],r.top-box.top+delta[1]);this.saveFavoritesPosition()});
 this.on(this.q('[data-prop-drag]'),'keydown',e=>{const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(!delta||e.target.closest('button'))return;e.preventDefault();const r=this.q('.rv-properties').getBoundingClientRect(),box={left:0,top:0};this.placeProperties(r.left+delta[0],r.top+delta[1]);this.savePropertiesPosition()});
 this.on(this.q('[data-mobile-tf]'),'change',e=>this.changeMarket(e.target.value,this.src));
 this.on(this.q('[data-tf]'),'change',e=>this.changeMarket(e.target.value,this.src));this.on(this.q('[data-source]'),'change',e=>this.changeMarket(this.tf,e.target.value));
 this.on(this.canvas,'wheel',e=>this.wheel(e),{passive:false});
 this.on(this.canvas,'pointerdown',e=>this.pointerDown(e));this.on(this.canvas,'pointermove',e=>this.pointerMove(e));this.on(this.canvas,'pointerup',e=>this.pointerUp(e));this.on(this.canvas,'pointercancel',e=>this.pointerUp(e,true));this.on(this.canvas,'lostpointercapture',e=>{if(this.touchPoints.has(e.pointerId))this.pointerUp(e,true)});this.on(this.canvas,'pointerleave',e=>{if(e.pointerType==='touch')return;if(!this.drag){this.mouse=null;this.snapTarget=null;this.request()}});
 this.on(this.canvas,'dblclick',e=>{
  if(e.button!==0||this.tool!=='select'||!this.view||this.pickingStop)return;
  const p=this.pos(e);
  const pane=this.paneNameAt(p);
  if(p.x>this.PW+10){if(pane==='rsi')this.openRsiSettings();else if(pane==='price'){this.view.auto=true;this.changed()}return}
  const index=this.hit(p);
  if(index>=0&&!this.drag&&this.lastDrawingTap?.drawing===this.drawings[index])this.openDrawingDetails(index);
  else if(index<0&&pane==='rsi')this.openRsiSettings();
  else if(index<0&&pane==='price'){const study=this.hitStudy(p);if(study)this.openStudySettings(study.id)}
 });
 this.on(document,'keydown',e=>this.key(e));this.on(window,'beforeunload',e=>{if(!this.finishInlineText(true,{focus:false})||!this.persist()){e.preventDefault();e.returnValue=''}});this.on(window,'blur',()=>{this.endPropertiesDrag();this.endFavoritesDrag();this.persist()});
 this.on(document,'visibilitychange',()=>{if(document.hidden){this.cancelWheelMotion(true);this.cancelRender()}else this.request()});
 this.resize=new ResizeObserver(()=>{this.applyPropertiesPosition();this.applyFavoritesPosition();this.hideColorPalette();this.request()});this.resize.observe(this.box);this.updateFavorites();this.setTool('select');this.load(true);
}
q(s){return this.el.querySelector(s)}
updateMobileLayout(){
 const mobile=this.mobileQuery.matches,entering=mobile&&!this.mobileLayout;this.mobileLayout=mobile;
 this.el.classList.toggle('rv-mobile',mobile);this.el.style.setProperty('--rv-height',(window.visualViewport?.height||window.innerHeight)+'px');
 if(entering){this.setNotesVisible(false);this.setMobileSettings(false);this.toolsOpen=false}
 this.el.classList.toggle('rv-tools-open',this.toolsOpen);this.q('[data-act=mobile-tools]').setAttribute('aria-expanded',String(this.toolsOpen));this.hideMenu();this.request();
}
setMobileSettings(open){
 this.settingsOpen=!!open;this.el.classList.toggle('rv-settings-open',this.settingsOpen);if(this.workspace?.layout!=='single'&&this.workspace){this.el.classList.toggle('rv-pane-tools-open',this.settingsOpen);this.q('[data-pane-action=tools]')?.setAttribute('aria-expanded',String(this.settingsOpen))}
 this.el.querySelectorAll('[data-act=mobile-settings]').forEach(b=>b.setAttribute('aria-expanded',String(this.settingsOpen)));
 if(open){this.setNotesVisible(false);this.hideMenu();this.hideColorPalette()}
 this.request();
}
setChartFocus(on){
 this.chartFocus=!!on;this.el.classList.toggle('rv-chart-focus',this.chartFocus);
 this.q('[data-act=chart-focus]').setAttribute('aria-pressed',String(this.chartFocus));
 if(on){this.setMobileSettings(false);this.setNotesVisible(false);this.hideMenu();this.hideColorPalette()}
 this.request();
}
viewMessage(text){
 const message=this.q('.rv-view-message');message.textContent=text;message.hidden=false;
 clearTimeout(this.viewMessageTimer);this.viewMessageTimer=setTimeout(()=>{message.hidden=true},7000);
}
async enterFullscreen(){
 this.wantFullscreen=true;
 if(document.fullscreenElement)return document.fullscreenElement===this.el||document.fullscreenElement.contains(this.el);
 if(!this.el.requestFullscreen)return false;
 try{await this.el.requestFullscreen({navigationUI:'hide'});if(this.closed||!this.wantFullscreen){if(document.fullscreenElement===this.el)await document.exitFullscreen();return false}this.fullscreenOwned=document.fullscreenElement===this.el;return this.fullscreenOwned}catch(error){return false}
}
releaseOrientation(){
 if(this.landscapeLocked){try{screen.orientation?.unlock?.()}catch(error){}this.landscapeLocked=false}
 const button=this.q('[data-act=landscape]');button.textContent='가로보기';button.setAttribute('aria-pressed','false');
}
leaveFullscreen(){
 this.wantFullscreen=false;this.releaseOrientation();if(this.fullscreenOwned&&document.fullscreenElement===this.el)document.exitFullscreen?.().catch(()=>{});this.fullscreenOwned=false;
}
async toggleLandscape(){
 if(this.viewBusy)return;
 if(this.landscapeLocked){this.leaveFullscreen();this.updateMobileLayout();return}
 this.viewBusy=true;const button=this.q('[data-act=landscape]');button.disabled=true;
 try{
  this.setMobileSettings(false);this.setNotesVisible(false);await this.enterFullscreen();if(this.closed)return;
  if(!screen.orientation?.lock)throw new Error('unsupported');
  await screen.orientation.lock('landscape');
  if(this.closed||!this.wantFullscreen){try{screen.orientation.unlock()}catch(error){}return}
  this.landscapeLocked=true;button.textContent='회전 해제';button.setAttribute('aria-pressed','true');this.updateMobileLayout();
 }catch(error){if(!this.closed)this.viewMessage('휴대폰의 자동 회전을 켜고 가로로 돌려주세요. 차트가 화면에 맞춰 넓어집니다.')}
 finally{this.viewBusy=false;button.disabled=false}
}
beginTouchPinch(){
 const [a,b]=[...this.touchPoints.values()];if(!a||!b||!this.view)return;
 this.touchPinching=true;this.touchNavigation=true;this.pinch={distance:Math.max(12,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,view:copy(this.view)};
 this.drag=null;this.quickTarget=null;this.lastDrawingTap=null;this.syncQuickBar();this.snapTarget=null;this.mouse=null;
}
pointerDown(e){
 if(this.workspace?.practicePointer(this,e,'down'))return;
 this.cancelWheelMotion();
 this.cancelPendingTextEdit();
 if(this.mobileLayout&&this.settingsOpen){this.setMobileSettings(false);return}
 if(e.pointerType==='touch'&&this.tool==='select'&&this.view){
  this.touchPoints.set(e.pointerId,this.pos(e));this.canvas.setPointerCapture?.(e.pointerId);
  if(this.touchPoints.size===2){this.beginTouchPinch();return}
  if(this.touchPoints.size>2){this.pinch=null;return}
 }
 return this.down(e);
}
pointerMove(e){
 if(this.workspace?.practicePointer(this,e,'move'))return;
 if(this.touchPoints.has(e.pointerId)){this.touchPoints.set(e.pointerId,this.pos(e));this.touchScaleUntil=performance.now()+220}
 if(this.touchPinching){
  if(this.touchPoints.size===2&&this.pinch&&this.PW){
   const [a,b]=[...this.touchPoints.values()],start=this.pinch,v=start.view,distance=Math.max(12,Math.hypot(a.x-b.x,a.y-b.y));
   const span=clamp((v.end-v.start)*start.distance/distance,frames[this.tf]*8,frames[this.tf]*3000),anchor=v.start+(v.end-v.start)*clamp((start.x-10)/this.PW,0,1);
   this.view.start=anchor-span*clamp(((a.x+b.x)/2-10)/this.PW,0,1);this.view.end=this.view.start+span;
   this.pinch={distance,x:(a.x+b.x)/2,view:copy(this.view)};this.changed();
  }return;
 }
 return this.move(e);
}
pointerUp(e,cancel=false){
 if(this.workspace?.practicePointer(this,e,'up',cancel))return;
 const wasTouch=this.touchPoints.has(e.pointerId);
 this.touchPoints.delete(e.pointerId);
 if(cancel&&wasTouch){this.touchPoints.clear();this.touchPinching=false;this.touchNavigation=false;this.pinch=null}
 if(!cancel&&this.touchNavigation){
  this.touchPinching=this.touchPoints.size>=2;
  if(this.touchPoints.size===2)this.beginTouchPinch();
  else if(this.touchPoints.size===1){const p=[...this.touchPoints.values()][0];this.pinch=null;this.drag={kind:'pan',p,pane:this.paneNameAt(p)||'price',view:copy(this.view),lo:this.lo,hi:this.hi}}
  else {this.touchNavigation=false;this.pinch=null;this.drag=null;this.mouse=null;this.maybePage()}
  if(this.canvas.hasPointerCapture?.(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);this.request();return;
 }
 if(cancel){this.cancelPendingTextEdit();this.lastDrawingTap=null;this.brushDraft=null;this.textDraft=null;this.markerDraft=null;this.drag=null;this.snapTarget=null;this.request();return}
 return this.up(e);
}
styleForTool(tool){
 const base={...this.toolPreferences.recent};
 if(tool==='text'){base.fill=0;base.boxBorder=true}
 if(tool==='paintRect')Object.assign(base,{markerWidth:72,markerHeight:40,fill:0,scope:'timeframe'});
 if(hasPriceLabel(tool))base.showPriceLabel=true;
 if(['shortLine','circle'].includes(tool)){base.fill=0;base.markerSize=tool==='circle'?28:18}
 if(['fib','fibExtension'].includes(tool)){
  const settings=G.fibDefaults(tool);settings.trendColor=base.color;settings.rows.forEach(row=>row.color=base.color);
  Object.assign(base,{fibSettings:settings,fill:0,reverse:false,extendLeft:false,extendRight:true},this.fibTemplate?drawingStyle(this.fibTemplate,tool):{});
 }
 return {...base,...copy(this.toolPreferences.styles[tool]||{})};
}
rememberToolStyle(d){
 const tool=G.kind(d);if(!DRAW_TOOLS.includes(tool))return;const style=drawingStyle(d,tool),old=JSON.stringify(this.toolPreferences);
 this.toolPreferences.styles[tool]=style;for(const key of COMMON_STYLE_KEYS)if(Object.hasOwn(style,key))this.toolPreferences.recent[key]=style[key];
 if(JSON.stringify(this.toolPreferences)!==old)this.scheduleToolPreferences();
}
scheduleToolPreferences(){this.preferencesDirty=true;clearTimeout(this.preferencesTimer);this.preferencesTimer=setTimeout(()=>this.flushToolPreferences(),350)}
flushToolPreferences(){
 clearTimeout(this.preferencesTimer);if(!this.preferencesDirty)return true;
 try{localStorage.setItem('coinReviewToolPreferences',JSON.stringify(this.toolPreferences));this.preferencesDirty=false;return true}catch(error){this.status('최근 도구 설정을 저장하지 못했어요. 저장 공간을 확인해 주세요.',true);return false}
}
toggleFavorite(tool){
 if(!DRAW_TOOLS.includes(tool))return;this.favoriteTools=this.favoriteTools.includes(tool)?this.favoriteTools.filter(name=>name!==tool):[...this.favoriteTools,tool];
 try{localStorage.setItem('coinReviewFavoriteTools',JSON.stringify(this.favoriteTools))}catch(error){this.status('즐겨찾기를 이 기기에 저장하지 못했어요',true)}this.updateFavorites();
}
updateFavorites(){
 this.el.querySelectorAll('[data-favorite]').forEach(button=>{const on=this.favoriteTools.includes(button.dataset.favorite);button.textContent=on?'★':'☆';button.setAttribute(button.getAttribute('role')==='menuitemcheckbox'?'aria-checked':'aria-pressed',String(on));button.title=on?'즐겨찾기에서 제거':'즐겨찾기에 추가'});
 const bar=this.q('.rv-favorites'),items=this.q('[data-favorite-items]');bar.hidden=!this.favoriteTools.length;items.innerHTML=this.favoriteTools.map(tool=>`<button type="button" data-tool="${tool}" title="${G.names[tool]}" aria-label="${G.names[tool]} 즐겨찾기">${icon(tool)}</button>`).join('');items.querySelectorAll('[data-tool]').forEach(button=>button.classList.toggle('active',button.dataset.tool===this.tool));this.applyFavoritesPosition();
}
placeFavorites(left,top){
 const bar=this.q('.rv-favorites'),box=this.box.getBoundingClientRect(),width=bar.offsetWidth||Math.min(box.width-16,25+this.favoriteTools.length*34),height=bar.offsetHeight||40,maxX=Math.max(8,box.width-width-8),maxY=Math.max(8,box.height-height-8);
 left=clamp(left,8,maxX);top=clamp(top,8,maxY);bar.style.left=left+'px';bar.style.top=top+'px';this.favoritesPosition={x:maxX>8?(left-8)/(maxX-8):0,y:maxY>8?(top-8)/(maxY-8):0};
}
applyFavoritesPosition(){const bar=this.q('.rv-favorites');if(!bar||bar.hidden)return;if(!this.favoritesPosition){bar.style.left='16px';bar.style.top='40px';return}const box=this.box.getBoundingClientRect(),width=bar.offsetWidth||Math.min(box.width-16,25+this.favoriteTools.length*34),height=bar.offsetHeight||40;this.placeFavorites(8+this.favoritesPosition.x*Math.max(0,box.width-width-16),8+this.favoritesPosition.y*Math.max(0,box.height-height-16))}
saveFavoritesPosition(){try{localStorage.setItem('coinReviewFavoritesPosition',JSON.stringify(this.favoritesPosition))}catch(error){}}
startFavoritesDrag(e){if(e.button>0)return;const r=this.q('.rv-favorites').getBoundingClientRect();this.favoritesDrag={dx:e.clientX-r.left,dy:e.clientY-r.top,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture?.(e.pointerId);e.preventDefault()}
moveFavoritesDrag(e){const drag=this.favoritesDrag;if(!drag)return;drag.x=e.clientX;drag.y=e.clientY;if(!drag.raf)drag.raf=requestAnimationFrame(()=>{drag.raf=null;if(this.favoritesDrag===drag){const box=this.box.getBoundingClientRect();this.placeFavorites(drag.x-box.left-drag.dx,drag.y-box.top-drag.dy)}});e.preventDefault()}
endFavoritesDrag(){const drag=this.favoritesDrag;if(!drag)return;cancelAnimationFrame(drag.raf);const box=this.box.getBoundingClientRect();this.placeFavorites(drag.x-box.left-drag.dx,drag.y-box.top-drag.dy);this.favoritesDrag=null;this.saveFavoritesPosition()}
releaseTextFocus(){
 const field=document.activeElement;
 if(this.el.contains(field)){
  if(field.tagName==='TEXTAREA'||(field.tagName==='INPUT'&&['text','search','url','tel','password'].includes(field.type))){try{field.setSelectionRange(field.selectionEnd,field.selectionEnd)}catch(error){}}
  field.blur?.();
 }
 const selection=window.getSelection();if(selection&&(this.el.contains(selection.anchorNode)||this.el.contains(selection.focusNode)))selection.removeAllRanges();
}
recoverFocus(target){const reset=!!this.copiedText;this.copiedText=false;void restoreAppFocus(target,{native:true,reset})}
setNotesVisible(visible){
 const note=this.q('.rv-note');if(!visible&&!note.hidden)this.releaseTextFocus();note.hidden=!visible;
 this.el.querySelectorAll('[data-act=notes]').forEach(b=>b.setAttribute('aria-expanded',String(visible)));this.request();
}
textLayout(d,width){
 const size=d.fontSize||16,inner=Math.max(1,width-12),key=[Math.round(inner*10),size,d.text||''].join('|');let cached=this.textLayouts.get(d);
 if(cached?.key===key)return cached;
 const c=this.ctx;c.save();c.font=size+'px system-ui';
 const paragraphs=String(d.text||'').split(/\r?\n/),naturalWidth=Math.max(0,...paragraphs.map(text=>c.measureText(text).width)),lines=G.wrapText(d.text||'',inner,text=>c.measureText(text).width),metrics=['한글Agjp',...lines].map(text=>c.measureText(text));
 // Use measured ink bounds so fallback Korean fonts stay inside the text box.
 const ascent=Math.ceil(Math.max(size*.8,...metrics.map(m=>m.actualBoundingBoxAscent||0)))+1,descent=Math.ceil(Math.max(size*.2,...metrics.map(m=>m.actualBoundingBoxDescent||0)))+1;
 cached={key,lines,naturalWidth,ascent,descent,lineHeight:Math.max(Math.ceil(size*1.35),ascent+descent)};this.textLayouts.set(d,cached);c.restore();return cached;
}
textBounds(pane){const b=this.transform(pane).bounds;return {left:b.left+2,right:b.right-2,top:Math.max(b.top+2,pane==='rsi'?this.rsiY(100):b.top+2),bottom:Math.min(b.bottom-2,pane==='rsi'?this.rsiY(0):b.bottom-2)}}
minimumTextHeight(d){const m=this.textLayout(d,180);return Math.max(32,m.ascent+m.descent+14)}
setTextRect(d,b){const pane=G.pane(d);d.a=this.point({x:b.left,y:b.top},pane);d.b=this.point({x:b.left+b.width,y:b.top+b.height},pane);d.box=true}
fitTextRect(d,{box,autoWidth=false,shrink=false,anchor}={}){
 const bounds=this.textBounds(G.pane(d)),shape=G.geometry(d,this.transform(G.pane(d)));box=box||shape.textBox||{left:this.x(d.a.t),top:this.transform(G.pane(d)).y(d.a.p),width:180,height:32};
 const maxWidth=Math.max(1,bounds.right-bounds.left),maxHeight=Math.max(1,bounds.bottom-bounds.top),natural=this.textLayout(d,box.width).naturalWidth;
 const width=autoWidth?clamp(Math.ceil(natural)+14,Math.min(60,maxWidth),Math.min(420,maxWidth)):Math.min(box.width,maxWidth),layout=this.textLayout(d,width),contentHeight=(layout.lines.length-1)*layout.lineHeight+layout.ascent+layout.descent+14;
 const height=Math.min(maxHeight,Math.max(Math.min(32,maxHeight),shrink?contentHeight:Math.max(box.height,contentHeight)));
 const left=clamp(anchor?anchor.left:box.left+(box.width-width)/2,bounds.left,Math.max(bounds.left,bounds.right-width)),top=clamp(anchor?anchor.top:box.top+(box.height-height)/2,bounds.top,Math.max(bounds.top,bounds.bottom-height));
 return {left,top,width,height};
}
updateInlineTextSize(){const editor=this.inlineText;if(!editor)return;const box=this.fitTextRect(editor.draft,{autoWidth:editor.autoSize,shrink:editor.autoSize,anchor:editor.autoSize?editor.anchor:G.geometry(editor.draft,this.transform(G.pane(editor.draft))).textBox});this.setTextRect(editor.draft,box);this.placeInlineText()}
fitSelectedText(){
 const d=this.drawings[this.selected];if(!d||G.kind(d)!=='text'||this.isLocked(d))return;
 const next=copy(d);this.setTextRect(next,this.fitTextRect(next,{autoWidth:true,shrink:true}));
 if(JSON.stringify(next)!==JSON.stringify(d)){this.checkpoint();Object.assign(d,next);this.changed();this.refreshOptions()}
 this.status('글자에 맞춰 텍스트 상자의 여백을 줄였어요 · Ctrl+Z 취소');
}
updatePointerCursor(){
 if(this.pickingStop||this.workspace?.practicePick?.pane===this){this.canvas.style.cursor='crosshair';return}
 if(this.drag){const kind=this.drag.kind;if(kind==='pan')this.canvas.style.cursor='grabbing';else if(['price','split'].includes(kind))this.canvas.style.cursor='ns-resize';else if(kind==='time')this.canvas.style.cursor='ew-resize';return}
 let cursor=this.tool==='eraser'?'cell':'crosshair';const p=this.mouse;
 if(this.tool==='select'&&p){
  if(p.x>this.PW+10&&this.paneNameAt(p)==='price')cursor='ns-resize';
  else if(p.y>this.H-28)cursor='ew-resize';
  else if(this.paneBoundaryAt(p))cursor='ns-resize';
  else {const index=this.hit(p),d=this.drawings[index];if(d){const grip=G.handleAt(G.geometry(d,this.transform(G.pane(d))),p);cursor=this.isLocked(d)?'not-allowed':grip?.cursor||(index===this.selected&&G.kind(d)==='text'?'text':'move')}}
 }
 this.canvas.style.cursor=cursor;
}
cancelPendingTextEdit(){clearTimeout(this.textEditTimer);this.textEditTimer=null}
scheduleTextEdit(drawing){
 this.cancelPendingTextEdit();
 // Keep the native double-click and touch double-tap window free for detailed settings.
 this.textEditTimer=setTimeout(()=>{
  this.textEditTimer=null;const index=this.drawings.indexOf(drawing);
  if(this.closed||index<0||this.selected!==index||this.tool!=='select'||this.drag||this.touchNavigation||this.inlineText||this.propertiesVisible||this.fibDialog||this.isLocked(drawing)||!this.visible(drawing)||this.el.querySelector('dialog[open]'))return;
  this.beginInlineText(copy(drawing),index);
 },500);
}
beginInlineText(draft,index=-1,{autoSize=false}={}){
 this.cancelPendingTextEdit();
 if(this.closed||!this.finishInlineText(true,{focus:false})||(index>=0&&this.isLocked(this.drawings[index])))return;
 this.setNotesVisible(false);this.closeProperties({focus:false});this.render();
 const form=document.createElement('form');form.className='rv-text-editor rv-inline-text-editor';form.setAttribute('role','group');form.setAttribute('aria-label','차트 위 텍스트 편집');form.noValidate=true;
 const text=document.createElement('textarea');text.name='text';text.maxLength=300;text.setAttribute('aria-label','차트 텍스트 입력');text.setAttribute('aria-describedby','rv-inline-text-hint');text.placeholder='여기에 바로 입력';text.value=draft.text||'';text.spellcheck=false;
 for(const handle of G.boxHandles({left:0,top:0,width:0,height:0})){const grip=document.createElement('span');grip.className='rv-text-resize-handle';grip.dataset.textResize=handle.name;grip.style.cursor=handle.cursor;grip.setAttribute('aria-hidden','true');form.append(grip)}
 const hint=document.createElement('span');hint.id='rv-inline-text-hint';hint.className='rv-inline-text-hint';hint.textContent='Enter 줄바꿈 · Ctrl+Enter 완료 · Esc 취소';form.append(text,hint);this.box.append(form);
 this.inlineText={form,text,draft,index,source:index>=0?this.drawings[index]:null,previousFontSize:this.fontSize,composing:false,autoSize,anchor:G.geometry(draft,this.transform(G.pane(draft))).textBox};this.textDraft=draft;this.fontSize=draft.fontSize||this.fontSize;this.selected=index;this.cancelTextEditor=()=>this.finishInlineText(false);
 form.onsubmit=e=>{e.preventDefault();this.finishInlineText(true)};
 text.addEventListener('compositionstart',()=>{if(this.inlineText?.text===text)this.inlineText.composing=true});text.addEventListener('compositionend',()=>{if(this.inlineText?.text===text){this.inlineText.composing=false;draft.text=text.value.slice(0,300);this.updateInlineTextSize()}});
 text.addEventListener('input',()=>{draft.text=text.value.slice(0,300);if(!this.inlineText?.composing)this.updateInlineTextSize()});
 form.addEventListener('pointerdown',e=>{const grip=e.target.closest('[data-text-resize]');if(!grip||e.button>0)return;e.preventDefault();const editor=this.inlineText;editor.autoSize=false;editor.resizing={name:grip.dataset.textResize,box:G.geometry(draft,this.transform(G.pane(draft))).textBox};grip.setPointerCapture?.(e.pointerId)});
 form.addEventListener('pointermove',e=>{const editor=this.inlineText;if(!editor?.resizing)return;e.preventDefault();const resize=editor.resizing,box=G.resizeBox(resize.box,resize.name,this.pos(e),this.textBounds(G.pane(draft)),60,this.minimumTextHeight(draft));this.setTextRect(draft,box);this.placeInlineText()});
 for(const type of ['pointerup','pointercancel'])form.addEventListener(type,e=>{if(!this.inlineText?.resizing)return;this.inlineText.resizing=null;if(e.target.hasPointerCapture?.(e.pointerId))e.target.releasePointerCapture(e.pointerId);text.focus({preventScroll:true})});
 text.addEventListener('keydown',e=>{if(e.isComposing||this.inlineText?.composing)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.finishInlineText(false)}else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.stopPropagation();this.finishInlineText(true)}});
 text.addEventListener('blur',e=>{if(this.inlineText?.text===text&&!e.relatedTarget?.closest?.('[data-font-control]'))this.finishInlineText(true,{focus:false})});
 this.refreshOptions();this.updateInlineTextSize();this.status('차트에 바로 입력하세요 · 글씨 크기는 위쪽에서 변경 · Ctrl+Enter 완료 · Esc 취소');void restoreAppFocus(text,{native:true});text.setSelectionRange(text.value.length,text.value.length);this.request();
}
placeInlineText(){
 const editor=this.inlineText;if(!editor||!this.view)return;const box=G.geometry(editor.draft,this.transform(G.pane(editor.draft))).textBox;if(!box)return;
 const bounds=this.transform(G.pane(editor.draft)).bounds,left=clamp(box.left,bounds.left,Math.max(bounds.left,bounds.right-50)),top=clamp(box.top,bounds.top,Math.max(bounds.top,bounds.bottom-32));
 Object.assign(editor.form.style,{left:left+'px',top:top+'px',width:clamp(box.width,50,Math.max(50,bounds.right-left))+'px',height:clamp(box.height,32,Math.max(32,bounds.bottom-top))+'px'});
 const size=editor.draft.fontSize||16,layout=this.textLayout(editor.draft,parseFloat(editor.form.style.width)),height=parseFloat(editor.form.style.height),contentHeight=(layout.lines.length)*layout.lineHeight;
 Object.assign(editor.text.style,{fontSize:size+'px',lineHeight:layout.lineHeight+'px',color:editor.draft.color||'#ffffff',paddingTop:Math.max(6,(height-contentHeight)/2)+'px',paddingBottom:'6px'});
}
finishInlineText(apply=true,{focus=true}={}){
 const editor=this.inlineText;if(!editor)return true;if(apply&&editor.composing)return false;
 this.inlineText=null;this.cancelTextEditor=null;this.textDraft=null;const value=editor.text.value.slice(0,300);this.releaseTextFocus();editor.form.remove();
 if(apply&&value.trim()){
  const next={...editor.draft,text:value};this.fontSize=next.fontSize||16;
  if(editor.index<0)this.commit(next);
  else if(this.drawings[editor.index]===editor.source&&JSON.stringify(next)!==JSON.stringify(editor.source)){this.checkpoint();const fontChanged=editor.source.fontSize!==next.fontSize;Object.assign(editor.source,next);if(fontChanged)this.rememberToolStyle(editor.source);this.selected=editor.index;this.changed()}
 }else this.fontSize=editor.previousFontSize;
 this.refreshOptions();this.request();if(focus&&!this.closed)this.recoverFocus(this.canvas);return true;
}
on(el,type,fn,opts={}){el.addEventListener(type,fn,{...opts,signal:this.events.signal})}
status(s,error=false){this.q('[data-status]').textContent=s;this.q('[data-status]').classList.toggle('error',error)}
colorSample(target,color){const sample=this.q('[data-color-sample='+target+']');if(sample){sample.style.backgroundColor=color;sample.parentElement.title=color}}
hideColorPalette(){const palette=this.q('[data-color-palette]');if(palette)palette.hidden=true;this.el.querySelectorAll('[data-color-open]').forEach(b=>b.setAttribute('aria-expanded','false'));this.paletteTarget=null}
openColorPalette(target,button){
 const selected=(target==='properties'&&this.propertyPreview)||this.drawings[this.selected];if(selected&&this.isLocked(selected))return;
 const palette=this.q('[data-color-palette]');if(!palette.hidden&&this.paletteTarget===target){this.hideColorPalette();return}
 this.hideMenu();this.paletteTarget=target;this.paletteButton=button;palette.hidden=false;button.setAttribute('aria-expanded','true');
 const fibColor=target.startsWith('fib:')?this.fibColorTarget?.():null;
 const color=fibColor?.color||(target==='properties'?this.q('[data-prop=color]').value:(selected?.color||this.color)),opacity=fibColor?.opacity??(target==='properties'?Number(this.q('[data-prop=opacity]').value)/100:(selected?.opacity??this.opacity));
 this.q('[data-palette-hex]').value=color;this.q('[data-custom-color]').value=color;this.q('[data-palette-opacity]').value=String(Math.round(opacity*100));this.q('[data-palette-percent]').textContent=Math.round(opacity*100)+'%';this.q('[data-palette-message]').textContent='';
 palette.querySelectorAll('[data-swatch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swatch.toLowerCase()===color.toLowerCase())));
 const modal=!!this.fibDialog||this.q('.rv-properties').open,root=modal?{left:0,top:0,width:innerWidth,height:innerHeight}:this.el.getBoundingClientRect(),r=button.getBoundingClientRect(),width=palette.offsetWidth||260,height=palette.offsetHeight||310,rootW=root.width||innerWidth,rootH=root.height||innerHeight;
 palette.style.left=clamp(r.left-root.left,8,Math.max(8,rootW-width-8))+'px';palette.style.top=clamp(r.bottom-root.top+6<=rootH-height?r.bottom-root.top+6:r.top-root.top-height-6,8,Math.max(8,rootH-height-8))+'px';
}
chooseColor(value,close=true){
 const color=String(value).trim();if(!/^#[0-9a-f]{6}$/i.test(color)){this.q('[data-palette-message]').textContent='#과 여섯 자리 색상 코드를 입력하세요.';return}
 const target=this.paletteTarget;if(!target)return;
 if(target.startsWith('fib:'))this.fibChooseColor?.(color);else if(target==='properties'){if(this.isLocked(this.propertyPreview||this.drawings[this.selected]||{}))return;this.q('[data-prop=color]').value=color;this.colorSample('properties',color);this.applyProperties({live:true,source:'properties-color'})}else this.setStyle('color',color);
 this.q('[data-palette-hex]').value=color;this.q('[data-custom-color]').value=color;this.q('[data-palette-message]').textContent='';this.q('[data-color-palette]').querySelectorAll('[data-swatch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swatch.toLowerCase()===color.toLowerCase())));
 if(close){this.hideColorPalette();this.paletteButton?.focus()}
}
chooseOpacity(value){const opacity=clamp(value,0,1);if(!finite(opacity)||!this.paletteTarget)return;if(this.paletteTarget.startsWith('fib:'))this.fibChooseOpacity?.(opacity);else if(this.paletteTarget==='properties'){this.q('[data-prop=opacity]').value=String(Math.round(opacity*100));this.applyProperties({live:true,source:'properties-opacity'})}else this.setStyle('opacity',opacity)}
placeProperties(left,top){
 const panel=this.q('.rv-properties'),width=panel.offsetWidth||Math.min(470,innerWidth-24),height=panel.offsetHeight||Math.min(660,innerHeight-32),maxX=Math.max(8,innerWidth-width-8),maxY=Math.max(8,innerHeight-height-8);
 left=clamp(left,8,maxX);top=clamp(top,8,maxY);panel.style.margin='0';panel.style.left=left+'px';panel.style.right='auto';panel.style.top=top+'px';
 this.propertiesPosition={x:maxX>8?(left-8)/(maxX-8):0,y:maxY>8?(top-8)/(maxY-8):0};
}
applyPropertiesPosition(){const panel=this.q('.rv-properties');if(!panel||!panel.open||!this.propertiesPosition)return;const width=panel.offsetWidth||Math.min(470,innerWidth-24),height=panel.offsetHeight||Math.min(660,innerHeight-32);this.placeProperties(8+this.propertiesPosition.x*Math.max(0,innerWidth-width-16),8+this.propertiesPosition.y*Math.max(0,innerHeight-height-16))}
savePropertiesPosition(){if(!this.propertiesPosition)return;try{localStorage.setItem('coinReviewPropertiesPosition',JSON.stringify(this.propertiesPosition))}catch(error){}}
startPropertiesDrag(e){
 if(e.button>0||e.target.closest('button'))return;const panel=this.q('.rv-properties'),r=panel.getBoundingClientRect();this.hideColorPalette();this.panelDrag={x:e.clientX-r.left,y:e.clientY-r.top,pointerId:e.pointerId};panel.classList.add('dragging');if(Number.isInteger(e.pointerId))e.currentTarget.setPointerCapture?.(e.pointerId);e.preventDefault();
}
movePropertiesDrag(e){if(!this.panelDrag)return;const drag=this.panelDrag;drag.next={x:e.clientX,y:e.clientY};if(!drag.raf)drag.raf=requestAnimationFrame(()=>{drag.raf=null;if(this.panelDrag!==drag)return;this.placeProperties(drag.next.x-drag.x,drag.next.y-drag.y)});e.preventDefault()}
endPropertiesDrag(){const drag=this.panelDrag;if(!drag)return;cancelAnimationFrame(drag.raf);if(drag.next){this.placeProperties(drag.next.x-drag.x,drag.next.y-drag.y)}this.panelDrag=null;this.q('.rv-properties').classList.remove('dragging');this.savePropertiesPosition()}
setTool(tool){
 if(this.workspace?.practicePick)this.workspace.cancelPracticePick(false);
 this.cancelPendingTextEdit();
 if(!G.names[tool]||!this.finishInlineText(true,{focus:false}))return;if(tool==='text')this.setNotesVisible(false);this.liveEdit=null;this.hideColorPalette();this.drag=null;this.tool=tool;this.pending=[];this.pendingPane=null;this.brushDraft=null;this.textDraft=null;this.markerDraft=null;this.snapTarget=null;this.previewPoint=null;this.quickTarget=null;this.lastDrawingTap=null;if(tool!=='select'){this.selected=-1;this.propertiesVisible=false}
 if(DRAW_TOOLS.includes(tool)){const style=this.styleForTool(tool);for(const key of COMMON_STYLE_KEYS)this[key]=style[key]}
 for(const [key,items] of Object.entries(this.groups))if(items.includes(tool)){this.groupTools[key]=tool;const button=this.q('[data-group-tool='+key+']');button.dataset.tool=tool;button.innerHTML=icon(tool);button.title=G.names[tool]+' · 바로 그리기';button.setAttribute('aria-label',G.names[tool]);try{localStorage.setItem('coinReviewGroupTools',JSON.stringify(this.groupTools))}catch(error){}}
 if(tool==='image')this.chooseDrawingImage();if(this.mobileLayout&&this.settingsOpen)this.setMobileSettings(false);this.hideMenu();this.el.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));this.canvas.style.cursor=tool==='brush'?'crosshair':tool==='eraser'?'cell':'crosshair';this.refreshOptions();this.request();
}
chooseDrawingImage(){
 const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(file.size>10*1024*1024){this.status('10MB 이하 이미지를 선택하세요',true);return}try{const bitmap=await createImageBitmap(file),scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(bitmap.width*scale));cv.height=Math.max(1,Math.round(bitmap.height*scale));cv.getContext('2d').drawImage(bitmap,0,0,cv.width,cv.height);bitmap.close();this.pendingImage=cv.toDataURL('image/webp',.8);this.status('이미지 준비 완료 · 차트에서 두 모서리를 클릭하세요')}catch{this.status('이미지를 읽지 못했습니다',true)}};input.click();
}
toggleMenu(key,button){
 const menu=this.q('.rv-tool-menu'),opening=menu.hidden||menu.dataset.open!==key;this.hideMenu();if(!opening)return;
 menu.dataset.open=key;menu.hidden=false;menu.querySelectorAll('[data-menu-group]').forEach(group=>group.hidden=group.dataset.menuGroup!==key);button.setAttribute('aria-expanded','true');
 const r=button.getBoundingClientRect(),root=this.el.getBoundingClientRect();menu.style.top=clamp(r.top-root.top,this.mobileLayout?96:80,Math.max(this.mobileLayout?96:80,(this.el.clientHeight||innerHeight)-260))+'px';
}
hideMenu(){const menu=this.q('.rv-tool-menu');if(menu)menu.hidden=true;this.el.querySelectorAll('[data-menu]').forEach(button=>button.setAttribute('aria-expanded','false'))}
isLocked(d){return this.lockAll||!!d.locked}
refreshOptions({preserveProperties=false}={}){
 this.el.querySelectorAll('[data-act=undo]').forEach(b=>b.disabled=!this.history.length);this.el.querySelectorAll('[data-act=redo]').forEach(b=>b.disabled=!this.future.length);
 const selected=this.drawings[this.selected],kind=selected?G.kind(selected):this.tool,locked=selected&&this.isLocked(selected),style=selected||this;
 this.q('[data-current-tool]').textContent=(selected?'선택: ':'도구: ')+(G.names[kind]||'선택')+(selected?({rsi:' · RSI',volume:' · 거래량'}[G.pane(selected)]||''):'');
 this.q('input[type=color]').value=style.color||this.color;this.q('[data-width]').value=String(style.width||1);this.q('[data-dash]').value=style.dash||'solid';
 this.colorSample('toolbar',style.color||this.color);this.q('[data-color-open=toolbar]').disabled=!!locked;this.q('[data-font-control]').hidden=kind!=='text'&&!this.inlineText;this.q('[data-font-size]').value=String(this.inlineText?.draft.fontSize||selected?.fontSize||this.fontSize);this.q('[data-font-size]').disabled=!!locked;
 for(const node of [this.q('input[type=color]'),this.q('[data-width]'),this.q('[data-dash]')])node.disabled=!!locked;
 const extendable=selected&&supportsExtend(kind),extension=selected?G.extensions(selected):{};
 for(const [act,on] of [['extend-left',extension.left],['extend-right',extension.right]]){const button=this.q('[data-act='+act+']');button.disabled=!extendable||!!locked;button.classList.toggle('active',!!extendable&&!!on)}
 const fib=selected&&['fib','fibExtension'].includes(kind),filled=selected&&supportsFill(kind);
 for(const act of ['fib-levels','fib-reverse'])this.q('[data-act='+act+']').disabled=!fib||!!locked;
 this.q('[data-act=fib-reverse]').classList.toggle('active',!!fib&&!!selected.reverse);
 this.q('[data-act=fill]').disabled=!filled||!!locked;this.q('[data-act=fill]').classList.toggle('active',!!filled&&(selected.fill??.08)>0);
 this.q('[data-act=lock]').disabled=!selected||this.lockAll;this.q('[data-act=lock]').classList.toggle('active',!!selected&&!!selected.locked);this.q('[data-act=delete]').disabled=!selected||!!locked;
 this.syncQuickBar();this.q('[data-act=properties]').disabled=!selected;if(!preserveProperties)this.refreshProperties();
 for(const [act,on] of [['magnet',this.magnet!=='off'],['keep',this.keepDrawing],['hide',this.hideDrawings],['lock-all',this.lockAll]]){const button=this.q('[data-act='+act+']');button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))}
 this.q('[data-magnet-mode]').textContent={off:'끔',weak:'약',strong:'강'}[this.magnet];
 this.el.querySelectorAll('[data-frame]').forEach(button=>button.classList.toggle('active',button.dataset.frame===this.tf));
 if(this.workspace?.selectedPane===this)this.workspace.refreshTimeframes();
 const count=G.required(this.tool);if(['path','polyline'].includes(this.tool)){this.q('[data-hint]').textContent='클릭으로 점 추가 · Enter로 완료 · Esc 취소';return}this.q('[data-hint]').textContent=this.tool==='select'?'클릭 빠른 편집 · 더블클릭 상세 설정':['circle','paintRect'].includes(this.tool)?G.names[this.tool]+' · 한 모서리에서 반대 모서리까지 드래그 · 자석 무관':['brush','text'].includes(this.tool)?(this.tool==='text'?'텍스트 상자 · ':'')+'누른 채 드래그 · Esc 취소':this.tool==='eraser'?'지울 작도를 클릭 · 잠긴 작도는 보호됩니다':G.names[this.tool]+' · '+(this.pending.length+1)+' / '+count+'번째 점'+(['longPosition','shortPosition'].includes(this.tool)?' · 진입 → 손절 → 목표':['barsPattern','ghostFeed'].includes(this.tool)?' · 구간 시작 → 구간 끝 → 복사 위치':this.tool==='table'?' · 내용 수정: 열은 |, 행은 줄바꿈':this.tool==='post'?' · URL과 설명을 적는 로컬 메모':this.tool==='regression'?' · 선택 구간 종가 선형회귀 ±2σ':this.tool.startsWith('gann')?' · 두 기준점의 시간·가격 비율 기준':' · Ctrl/⌘ 자석 임시 전환');
}
quickAction(action){
 const d=this.drawings[this.selected];
 if(!d||d!==this.quickTarget)return;
 if(action==='text'&&G.kind(d)==='text'&&!this.isLocked(d)){this.quickTarget=null;this.beginInlineText(copy(d),this.selected);return}
 if(action==='text'||action==='settings'){this.openDrawingDetails(this.selected,action==='text'?'text':'style');return}
 if(action==='delete'||action==='lock')this.action(action);
}
syncQuickBar(){
 const bar=this.q('.rv-quick'),d=this.drawings[this.selected];
 bar.hidden=!d||this.quickTarget!==d||this.tool!=='select'||!this.visible(d)||!!this.inlineText||!!this.propertiesVisible||!!this.fibDialog;
 if(bar.hidden)return;
 const locked=this.isLocked(d),width=this.q('[data-quick-width]'),dash=this.q('[data-quick-dash]');
 this.colorSample('quick',d.color||this.color);this.q('[data-color-open=quick]').disabled=locked;
 width.value=String(d.width||1);dash.value=d.dash||'solid';width.disabled=dash.disabled=locked;
 this.q('[data-quick=delete]').disabled=locked;
 this.q('[data-quick=text]').hidden=['fib','fibExtension'].includes(G.kind(d));
 const lock=this.q('[data-quick=lock]');lock.disabled=this.lockAll;lock.title=locked?'잠금 해제':'작도 잠금';
 lock.setAttribute('aria-label',lock.title);lock.setAttribute('aria-pressed',String(locked));lock.innerHTML=icon(locked?'lock':'unlock');
}
showQuickBar(d,p){
 this.quickTarget=d;this.syncQuickBar();
 const bar=this.q('.rv-quick'),favorites=this.q('.rv-favorites');
 let top=36;
 const overlaps=(x,y)=>x<=(bar.offsetWidth||280)+20&&y>=top-10&&y<=top+(bar.offsetHeight||38)+10;
 if(!favorites.hidden&&overlaps(favorites.offsetLeft,favorites.offsetTop))top=favorites.offsetTop+favorites.offsetHeight+8;
 if(overlaps(p.x,p.y))top=p.y+48;
 bar.style.top=clamp(top,4,Math.max(4,(this.box.clientHeight||this.H)-(bar.offsetHeight||38)-4))+'px';
}
openDrawingDetails(index,tab='style'){
 this.cancelPendingTextEdit();
 const d=this.drawings[index];if(!d||this.propertiesVisible||this.fibDialog)return;
 this.selected=index;this.lastDrawingTap=null;this.quickTarget=d;this.showProperties({staged:true,tab});
}
showProperties({staged=false,tab='style'}={}){
 const d=this.drawings[this.selected];if(!d)return;
 this.hideMenu();this.hideColorPalette();
 if(['fib','fibExtension'].includes(G.kind(d))&&!this.isLocked(d)){this.closeProperties({focus:false});this.quickTarget=null;this.syncQuickBar();this.editFibLevels();return}
 this.propertyPreview=staged?copy(d):null;this.propertiesVisible=true;this.q('.rv-properties').classList.toggle('rv-confirm-settings',staged);this.syncQuickBar();
 this.q('[data-prop-live]').hidden=staged;this.q('[data-prop-confirm]').hidden=!staged;
 this.q('[data-prop-template]').hidden=!staged;this.q('[data-prop-dismiss]').textContent=staged?'취소':'닫기';
 this.propertiesTab(tab);this.refreshProperties();
 if(staged)this.originalPropertyFields=this.propertyFields();
 this.q('[data-prop-tab='+tab+']').focus();
}
propertyFields(){
 const values={};
 for(const field of this.q('.rv-properties form').querySelectorAll('[data-prop],[data-anchor-price],[data-anchor-time],[data-prop-frame]')){
  const {prop,anchorPrice,anchorTime,propFrame}=field.dataset;
  const name=prop||(anchorPrice?'price-'+anchorPrice:anchorTime?'time-'+anchorTime:'frame-'+propFrame);
  values[name]=field.type==='checkbox'?field.checked:field.value;
 }
 return values;
}
confirmProperties(){
 const d=this.drawings[this.selected];if(!d||d!==this.propertiesTarget)return;
 const fields=this.propertyFields(),edited=Object.keys(fields).filter(key=>fields[key]!==this.originalPropertyFields[key]);
 if(!edited.length){this.closeProperties();return}
 if(!this.lockAll&&!this.applyProperties({source:'confirm'}))return;
 const next=this.propertyPreview;
 if(!this.lockAll&&JSON.stringify(next)!==JSON.stringify(d)){
  this.checkpoint();Object.assign(d,next);
  if(edited.some(key=>!['locked','text'].includes(key)&&!key.startsWith('price-')&&!key.startsWith('time-')))this.rememberToolStyle(d);
  this.changed();
 }
 this.closeProperties();this.refreshOptions();
}
handleShapeTemplate(select){
 const d=this.propertyPreview,op=select.value;select.value='';
 if(!d||!op||this.isLocked(d))return;
 const key='coinReviewShapeTemplate:'+G.kind(d),message=this.q('[data-prop-message]');
 try{
  if(op==='save'){if(!this.applyProperties())return;localStorage.setItem(key,JSON.stringify(drawingStyle(d,G.kind(d))));message.textContent='이 도구의 모양을 저장했어요.';return}
  const saved=localStorage.getItem(key);if(!saved){message.textContent='이 도구에 저장한 모양이 없어요.';return}
  Object.assign(d,drawingStyle(JSON.parse(saved),G.kind(d)));this.refreshProperties();this.request();
 }catch{message.textContent='템플릿을 읽거나 저장하지 못했어요.'}
}
propertiesTab(name){this.hideColorPalette();this.el.querySelectorAll('[data-prop-tab]').forEach(button=>{const on=button.dataset.propTab===name;button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1});this.el.querySelectorAll('[data-prop-panel]').forEach(panel=>panel.hidden=panel.dataset.propPanel!==name);this.q('.rv-properties .rv-fib-scroll').scrollTop=0}
closeProperties({focus=true}={}){this.endPropertiesDrag();this.propertiesVisible=false;this.propertyPreview=null;this.liveEdit=null;const panel=this.q('.rv-properties'),palette=this.q('[data-color-palette]');if(palette?.parentElement===panel){this.hideColorPalette();this.el.append(palette)}if(panel.open)panel.close();panel.hidden=true;this.syncQuickBar();this.request();if(focus&&!this.closed)this.canvas.focus()}

refreshProperties(){
 const panel=this.q('.rv-properties'),source=this.drawings[this.selected],d=this.propertyPreview||source;panel.hidden=!this.propertiesVisible||!source||this.hideDrawings;
 if(panel.hidden){if(panel.open)this.closeProperties({focus:false});if(!d){this.propertiesVisible=false;this.propertiesTarget=null}return}
 this.propertiesTarget=source;const kind=G.kind(d),field=name=>this.q('[data-prop='+name+']'),ext=G.extensions(d),fib=['fib','fibExtension'].includes(kind);
 this.q('[data-prop-title]').textContent=G.names[kind]+(G.pane(d)==='rsi'?' · RSI':G.pane(d)==='volume'?' · 거래량':'');this.q('[data-prop-fields]').disabled=this.isLocked(d);
 field('color').value=d.color||'#f5c76b';field('width').value=String(d.width||1);field('dash').value=d.dash||'solid';
 field('opacity').value=String(Math.round((d.opacity??1)*100));this.colorSample('properties',field('color').value);
 this.q('[data-prop-extensions]').hidden=!supportsExtend(kind);field('extendLeft').checked=ext.left;field('extendRight').checked=ext.right;
 this.q('[data-prop-fill-row]').hidden=!supportsFill(kind);field('fill').value=String(Math.round(clamp(d.fill??.08,0,.4)*100));this.q('[data-prop-fill-value]').textContent=field('fill').value+'%';
 this.q('[data-prop-midline-row]').hidden=kind!=='channel';field('midline').checked=d.midline!==false;
 this.q('[data-prop-fib-row]').hidden=true;field('levels').value=fib?G.levels(d).join(', '):'';field('reverse').checked=!!d.reverse;field('showLabels').checked=d.showLabels!==false;
 const isText=kind==='text',isBox=isText&&G.point(d.b);
 field('text').value=d[drawingTextKey(kind)]||'';field('fontSize').value=String(d.fontSize||(isText?16:14));
 field('labelColor').value=d.labelColor||d.color||'#ffffff';
 this.q('[data-prop-text-border-row]').hidden=!isBox;field('boxBorder').checked=d.boxBorder!==false;
 this.q('[data-act=text-fit]').hidden=!isBox||!!this.propertyPreview;this.q('[data-prop-text-row] small').hidden=!isBox;
 this.q('[data-prop-price-row]').hidden=!hasPriceLabel(kind);field('showPriceLabel').checked=d.showPriceLabel!==false;
 this.q('[data-prop-marker-row]').hidden=kind!=='shortLine';field('markerSize').value=String(d.markerSize||18);
 this.q('[data-prop-circle-row]').hidden=!['circle','paintRect'].includes(kind);
 for(const key of ['markerWidth','markerHeight']){
  field(key).max=4096;
  field(key).value=String(d[key]||d.markerSize||(kind==='paintRect'?(key==='markerWidth'?72:40):28));
 }
 field('scope').value=d.scope==='frames'?'frames':G.shared(d)?'all':'timeframe';
 this.q('[data-prop-frames]').hidden=field('scope').value!=='frames';
 for(const box of this.el.querySelectorAll('[data-prop-frame]'))box.checked=(d.timeframes||[this.tf]).includes(box.dataset.propFrame);
 field('locked').checked=!!d.locked;field('locked').disabled=this.lockAll;
 this.q('.rv-object-lock').hidden=!!this.propertyPreview&&!source.locked;
 const anchors=this.q('[data-prop-anchors]');anchors.replaceChildren();
 if(kind!=='brush')for(const name of (G.anchors||['a','b','c']).slice(0,G.required(kind))){
  if(!G.point(d[name]))continue;const row=document.createElement('div');row.className='rv-prop-anchor';
  row.innerHTML='<b>기준점 '+name.toUpperCase()+'</b><label>'+(G.pane(d)==='rsi'?'RSI 값 (0~100)':G.pane(d)==='volume'?'영역 높이 (%)':'가격')+'<input type="number" step="any" data-anchor-price="'+name+'"></label><label>시간 (한국)<input type="datetime-local" step="0.001" data-anchor-time="'+name+'"></label>';
  row.querySelector('[data-anchor-price]').value=String(d[name].p);row.querySelector('[data-anchor-time]').value=koreaInput(d[name].t);anchors.append(row);
 }
 this.q('[data-prop-message]').textContent=this.lockAll?'전체 작도 잠금을 해제하면 수정할 수 있어요.':d.locked?'잠금 체크를 해제하면 수정할 수 있어요.':this.propertyPreview?'':'변경 즉시 반영 · 자동 저장';
 if(!panel.open){this.q('[data-color-palette]')&&panel.append(this.q('[data-color-palette]'));try{panel.showModal()}catch(error){this.closeProperties({focus:false});this.status('설정창을 열지 못했어요',true)}}this.applyPropertiesPosition();
}
applyProperties({live=false,source='properties'}={}){
 const d=this.drawings[this.selected],message=this.q('[data-prop-message]'),field=name=>this.q('[data-prop='+name+']');
 if(!d||this.propertiesTarget!==d||this.lockAll)return false;
 if(this.propertyPreview&&d.locked&&field('locked').checked){this.propertyPreview.locked=true;this.q('[data-prop-fields]').disabled=true;return true}
 if(!this.propertyPreview&&d.locked){if(!field('locked').checked){this.checkpoint();d.locked=false;this.changed();this.refreshOptions();return true}return false}
 const next=copy(d),kind=G.kind(d),fail=text=>{message.textContent=text;return false};
 next.color=field('color').value;next.width=Number(field('width').value);next.dash=field('dash').value;
 const opacity=Number(field('opacity').value);if(!finite(opacity)||opacity<0||opacity>100)return fail('불투명도를 확인해 주세요.');next.opacity=opacity/100;
 if(!/^#[0-9a-f]{6}$/i.test(next.color)||![1,2,3,4].includes(next.width)||!['solid','dashed','dotted'].includes(next.dash))return fail('색상과 선 모양을 확인해 주세요.');
 if(supportsExtend(kind)){next.extendLeft=field('extendLeft').checked;next.extendRight=field('extendRight').checked}
 if(supportsFill(kind)){const opacity=Number(field('fill').value);if(!finite(opacity)||opacity<0||opacity>40)return fail('영역 불투명도는 0~40%로 입력하세요.');next.fill=opacity/100}
 if(kind==='channel')next.midline=field('midline').checked;
 if(['fib','fibExtension'].includes(kind)){
  const ratios=field('levels').value.split(/[,\s]+/).filter(Boolean).map(Number);
  if(ratios.length<2||ratios.length>24||ratios.some(n=>!finite(n)||Math.abs(n)>20)||new Set(ratios).size<2)return fail('피보 비율은 서로 다른 값 2~24개로 입력하세요. (-20~20)');
  next.levels=[...new Set(ratios)].sort((a,b)=>a-b);next.reverse=field('reverse').checked;next.showLabels=field('showLabels').checked;
  if(next.fibSettings&&JSON.stringify(next.levels)!==JSON.stringify(G.levels(d)))next.fibSettings.rows=next.levels.map(value=>({...d.fibSettings.rows.find(row=>row.value===value),value,enabled:true,color:d.fibSettings.rows.find(row=>row.value===value)?.color||next.color,opacity:d.fibSettings.rows.find(row=>row.value===value)?.opacity??1}));
  if(next.fibSettings&&next.color!==d.color){next.fibSettings.rows.forEach(row=>row.color=next.color);next.fibSettings.trendColor=next.color}
 }
 const text=field('text').value.slice(0,300),textKey=drawingTextKey(kind);
 if(text||textKey==='text'||d.caption)next[textKey]=text;
 next.fontSize=Number(field('fontSize').value);
 if(!FONT_SIZES.includes(next.fontSize))return fail('글자 크기를 확인해 주세요.');
 if(d.labelColor||field('labelColor').value!==(d.color||'#ffffff'))next.labelColor=field('labelColor').value;
 if(kind==='text'&&G.point(d.b))next.boxBorder=field('boxBorder').checked;
 if(hasPriceLabel(kind))next.showPriceLabel=field('showPriceLabel').checked;
 if(['circle','paintRect'].includes(kind)){
  const max=4096;
  for(const key of ['markerWidth','markerHeight']){
   next[key]=Number(field(key).value);if(!finite(next[key])||next[key]<6||next[key]>max)return fail('너비와 높이는 각각 6~'+max+'px로 입력하세요.');
  }
  if(kind==='circle')next.markerSize=Math.max(next.markerWidth,next.markerHeight);
 }
 if(kind==='shortLine'){next.markerSize=Number(field('markerSize').value);if(!finite(next.markerSize)||next.markerSize<6||next.markerSize>160)return fail('표시 크기는 6~160px로 입력하세요.')}
 const scope=field('scope').value;this.q('[data-prop-frames]').hidden=scope!=='frames';
 if(scope==='frames'){next.timeframes=Array.from(this.el.querySelectorAll('[data-prop-frame]:checked'),box=>box.dataset.propFrame);if(!next.timeframes.length)return fail('표시할 시간봉을 하나 이상 선택하세요.')}
 if(!['all','timeframe','frames'].includes(scope))return fail('표시할 시간봉을 선택하세요.');
 if(scope==='timeframe'&&(G.shared(d)||d.scope==='frames'))next.tf=this.tf;next.scope=scope;next.locked=field('locked').checked;
 for(const input of this.el.querySelectorAll('[data-anchor-price]')){
  const name=input.dataset.anchorPrice,time=this.q('[data-anchor-time='+name+']'),p=input.value.trim()?Number(input.value):NaN;
  const t=time.value===koreaInput(d[name].t)?d[name].t:Date.parse(time.value+'+09:00');
  if(!finite(p)||!finite(t))return fail('기준점의 값과 시간을 모두 입력하세요.');if(['rsi','volume'].includes(G.pane(d))&&(p<0||p>100))return fail(G.pane(d)==='volume'?'영역 높이는 0~100%로 입력하세요.':'RSI 기준점은 0~100으로 입력하세요.');next[name]={t,p};
 }
 if(kind==='channel'&&Math.abs(next.a.t-next.b.t)<1)return fail('채널의 첫째·둘째 기준점은 서로 다른 시간에 놓아 주세요.');
 if(kind==='text'&&next.b&&(Math.abs(next.a.t-next.b.t)<1||next.a.p===next.b.p))return fail('텍스트 상자의 너비와 높이를 0보다 크게 설정하세요.');
 if(['fib','fibExtension'].includes(kind)&&next.a.p===next.b.p)return fail('피보의 첫째·둘째 기준점은 서로 다른 가격에 놓아 주세요.');
 if(kind==='paintRect')next.b={...next.a};
 if(this.propertyPreview){Object.assign(this.propertyPreview,next);this.q('[data-prop-fields]').disabled=this.isLocked(next);message.textContent='';this.request();return true}
 if(live)this.commitLiveDrawing(d,next,source);else if(JSON.stringify(next)!==JSON.stringify(d)){this.checkpoint();Object.assign(d,next);this.changed()}
 this.color=d.color;this.width=d.width;this.dash=d.dash;this.opacity=d.opacity;if(kind==='text')this.fontSize=d.fontSize;
 this.q('[data-prop-fields]').disabled=this.isLocked(d);this.refreshOptions({preserveProperties:live});message.textContent=d.locked?'잠금 체크를 해제하면 수정할 수 있어요.':'변경 즉시 반영 · 자동 저장';return true;
}
commitLiveDrawing(d,next,source){
 if(this.closed||JSON.stringify({...d,...next})===JSON.stringify(d))return false;const now=performance.now();
 if(!this.liveEdit||this.liveEdit.d!==d||this.liveEdit.source!==source||now-this.liveEdit.at>700)this.checkpoint();
 const oldStyle=JSON.stringify(drawingStyle(d,G.kind(d))),annotationOnly=source?.matches?.('[data-anchor-price],[data-anchor-time],[data-fib-anchor-price],[data-fib-anchor-time],[data-prop=locked],[data-prop=text]');Object.assign(d,copy(next));if(!annotationOnly&&JSON.stringify(drawingStyle(d,G.kind(d)))!==oldStyle)this.rememberToolStyle(d);this.liveEdit={d,source,at:now};this.changed();this.refreshOptions({preserveProperties:true});return true;
}
setStyle(key,value){
 if(this.inlineText&&key==='fontSize'){this.inlineText.draft.fontSize=value;this.fontSize=value;this.updateInlineTextSize();void restoreAppFocus(this.inlineText.text,{native:true});return}
 if(!this.finishInlineText(true,{focus:false}))return;
 const d=this.drawings[this.selected];if(d&&this.isLocked(d))return;this[key]=value;
 const next=d?copy(d):{tool:this.tool,...this.styleForTool(this.tool)};next[key]=value;if(key==='color'&&next.fibSettings){next.fibSettings.rows.forEach(row=>row.color=value);next.fibSettings.trendColor=value}
 if(d)this.commitLiveDrawing(d,next,'toolbar-'+key);else {if(DRAW_TOOLS.includes(this.tool))this.rememberToolStyle(next);else {this.toolPreferences.recent[key]=value;this.scheduleToolPreferences()}this.changed()}this.refreshOptions();
}
toggleExtend(side){const d=this.drawings[this.selected];if(!d||this.isLocked(d))return;const current=G.extensions(d);this.checkpoint();d[side==='left'?'extendLeft':'extendRight']=!current[side];this.rememberToolStyle(d);this.changed();this.refreshOptions()}
layoutPanes(){
 const height=this.H-56,legacy=this.rsiOn?Math.min((this.H-28)*this.split,this.H-(this.mobileLayout?104:108))-28:height;
 const names=this.paneOrder.filter(name=>name==='price'||name==='rsi'&&this.rsiOn||name==='volume'&&this.volOn&&this.volumePane);
 const defaults={price:Math.max(1,legacy),rsi:Math.max(1,height-legacy),volume:height*.22};
 if(names.includes('volume'))defaults.price=Math.max(height*.35,defaults.price-defaults.volume);
 const weights=names.map(name=>this.paneSizes[name]||defaults[name]/height),minimum=Math.min(66,height/names.length*.65),heights=new Array(names.length).fill(0);
 let free=names.map((_,i)=>i),remaining=height;while(free.length){const sum=free.reduce((a,i)=>a+weights[i],0),small=free.filter(i=>remaining*weights[i]/sum<minimum);if(!small.length){for(const i of free)heights[i]=remaining*weights[i]/sum;break}for(const i of small){heights[i]=minimum;remaining-=minimum}free=free.filter(i=>!small.includes(i))}
 // Maintain exact legacy geometry until a pane is resized or detached. Short windows still get positive plot areas.
 const legacyLayout=!names.includes('volume')&&!Object.keys(this.paneSizes).length;
 let top=28;this.panes={};
 names.forEach((name,i)=>{const h=legacyLayout?(name==='price'?legacy:height-legacy):heights[i];this.panes[name]={top,bottom:i===names.length-1?this.H-28:top+h};top+=h});
 this.PH=this.panes.price.bottom;
 this.priceTop=this.panes.price.top+7;this.priceBottom=this.panes.price.bottom-10;
 this.visiblePanes=names;
}
paneNameAt(p){return this.visiblePanes?.find(name=>p.y>=this.panes[name].top&&p.y<=this.panes[name].bottom)||null}
paneAt(p){const name=this.paneNameAt(p);if(!name)return null;const b=this.transform(name).bounds;return p.y>=b.top&&p.y<=b.bottom?name:null}
canDrawOnPane(pane,tool=this.tool){return pane!=='volume'||['select','eraser','rect','paintRect'].includes(tool)}
volumePlot(){const pane=this.panes?.volume||{top:28,bottom:this.H-28},top=pane.top+27,bottom=Math.max(top+1,pane.bottom-5);return {top,bottom,height:bottom-top}}
// Volume annotations mark a relative panel height, independent of the displayed quantity unit.
volumeY(value){const b=this.volumePlot();return b.bottom-value/100*b.height}
clearVolumeInteraction(){
 if(this.pendingPane==='volume'||this.drag?.pane==='volume'||G.pane(this.markerDraft)==='volume'){this.pending=[];this.pendingPane=null;this.drag=null;this.previewPoint=null;this.markerDraft=null;this.snapTarget=null}
 if(G.pane(this.drawings[this.selected])==='volume'){this.selected=-1;this.quickTarget=null;this.lastDrawingTap=null;this.closeProperties({focus:false})}
 this.mouse=null;
}
paneBoundaryAt(p){if(p.x<10||p.x>this.PW+10)return null;for(let i=0;i<this.visiblePanes.length-1;i++){const before=this.visiblePanes[i],after=this.visiblePanes[i+1],y=this.panes[before].bottom;if(Math.abs(p.y-y)<7)return {before,after,y}}return null}
rsiY(value){const pane=this.panes.rsi;return pane.top+24+(100-value)/100*Math.max(1,pane.bottom-pane.top-30)}
transform(pane='price'){const box=this.panes?.[pane]||{top:28,bottom:this.H-28},volume=pane==='volume'?this.volumePlot():null;return {x:t=>this.x(t),y:p=>pane==='rsi'?this.rsiY(p):pane==='volume'?this.volumeY(p):this.y(p),bounds:{left:10,right:this.PW+10,top:volume?volume.top:box.top+(pane==='rsi'?20:0),bottom:volume?volume.bottom:box.bottom-2},interval:frames[this.tf],bars:pane==='rsi'?this.rsiBars:pane==='volume'?[]:this.bars,price:n=>pane==='volume'?Number(n.toFixed(2))+'%':pane==='rsi'?Number(n.toFixed(2)).toString():this.price(n)}}
moveIndicator(name,step){
 if(!['rsi','volume'].includes(name)||![-1,1].includes(step)||this.savingShot||!this.finishInlineText(true,{focus:false}))return;
 if(name==='volume'&&!this.volumePane){this.volumePane=true;this.paneOrder=this.paneOrder.filter(p=>p!=='volume');this.paneOrder.splice(this.paneOrder.indexOf('price')+(step>0?1:0),0,'volume');this.paneSizes={}}
 else{const visible=this.paneOrder.filter(p=>p==='price'||p==='rsi'&&this.rsiOn||p==='volume'&&this.volOn&&this.volumePane),i=visible.indexOf(name),other=visible[i+step];if(!other)return;const a=this.paneOrder.indexOf(name),b=this.paneOrder.indexOf(other);[this.paneOrder[a],this.paneOrder[b]]=[this.paneOrder[b],this.paneOrder[a]]}
 this.pending=[];this.pendingPane=null;this.drag=null;this.previewPoint=null;this.brushDraft=null;this.markerDraft=null;this.snapTarget=null;this.mouse=null;this.closeProperties({focus:false});this.changed();this.render();this.refreshOptions();
 this.status((name==='rsi'?'RSI':'거래량')+' 영역을 '+(step<0?'위':'아래')+'로 옮겼어요 · 경계선을 드래그하면 높이를 바꿀 수 있어요');
}
resizePaneBoundary(d,p){
 const combined=d.bottom-d.top,min=Math.min(66,combined*.3),height=clamp(p.y-d.top,min,combined-min),total=this.H-56;
 // Store the actual heights; layoutPanes normalizes them after a resize or orientation change.
 const sizes={...d.sizes,[d.before]:height/total,[d.after]:(combined-height)/total};
 this.paneSizes=sizes;this.split=(d.before==='price'?d.top+height:this.panes.price.bottom)/(this.H-28);
}
openRsiSettings(){
 if(!this.finishInlineText(true,{focus:false})||this.savingShot)return;
 this.closeProperties({focus:false});this.fillRsiSettings(this.rsiSettings);this.q('[data-rsi-error]').textContent='';this.q('.rv-indicator-dialog').showModal();
}
closeRsiSettings(){this.q('.rv-indicator-dialog').close();this.recoverFocus(this.canvas)}
fillRsiSettings(settings){
 const config=normalizeRsiSettings(settings);for(const key of ['period','color','width','dash'])this.q('[data-rsi='+key+']').value=config[key];this.q('[data-rsi=showLabels]').checked=config.showLabels;
 this.q('[data-rsi-levels]').replaceChildren();for(const level of config.levels)this.addRsiLevel(level);
 this.q('[data-act=rsi-add-level]').disabled=config.levels.length>=8;
}
addRsiLevel(level={value:50,enabled:true,color:'#536077',width:1,dash:'dashed'}){
 if(this.q('[data-rsi-levels]').children.length>=8)return;
 const row=document.createElement('div');row.className='rv-rsi-level';row.setAttribute('data-rsi-level','');row.innerHTML='<input type="checkbox" data-level="enabled" aria-label="기준선 표시"><input type="number" data-level="value" aria-label="기준선 값" min="0" max="100" step="any" required inputmode="decimal"><input type="color" data-level="color" aria-label="기준선 색상"><select data-level="dash" aria-label="기준선 모양"><option value="solid">실선</option><option value="dashed">파선</option><option value="dotted">점선</option></select><select data-level="width" aria-label="기준선 굵기">'+[1,1.5,2,2.5,3,3.5,4].map(v=>'<option value="'+v+'">'+v+'px</option>').join('')+'</select><button type="button" data-rsi-remove aria-label="기준선 삭제" title="기준선 삭제">✕</button>';
 for(const key of ['value','color','dash','width'])row.querySelector('[data-level='+key+']').value=level[key];row.querySelector('[data-level=enabled]').checked=level.enabled;this.q('[data-rsi-levels]').append(row);this.q('[data-act=rsi-add-level]').disabled=this.q('[data-rsi-levels]').children.length>=8;
}
saveRsiSettings(){
 const form=this.q('.rv-indicator-dialog form');if(!form.checkValidity()){this.q('[data-rsi-error]').textContent='기간은 2~200의 정수, 기준선은 0~100 사이 숫자로 입력하세요.';form.reportValidity();return false}
 try{assertStorageReady()}catch(error){this.q('[data-rsi-error]').textContent='기존 기록을 불러오지 못해 RSI 설정을 저장하지 않았어요. 기록 복구 후 다시 시도하세요.';return false}
 const read=(root,kind,key)=>root.querySelector('[data-'+kind+'='+key+']');const levels=[...this.el.querySelectorAll('[data-rsi-level]')].map(row=>({value:+read(row,'level','value').value,enabled:read(row,'level','enabled').checked,color:read(row,'level','color').value,dash:read(row,'level','dash').value,width:+read(row,'level','width').value}));
 const settings=normalizeRsiSettings({period:+this.q('[data-rsi=period]').value,color:this.q('[data-rsi=color]').value,width:+this.q('[data-rsi=width]').value,dash:this.q('[data-rsi=dash]').value,showLabels:this.q('[data-rsi=showLabels]').checked,levels});
 const previous=this.rsiSettings,wasDirty=this.dirty;
 if(JSON.stringify(settings)!==JSON.stringify(this.rsiSettings)){this.rsiSettings=settings;this.indicators();this.changed()}
 if(!this.persist()){
  this.rsiSettings=previous;this.dirty=wasDirty;this.indicators();this.request();this.q('[data-rsi-error]').textContent='복기를 저장하지 못해 최근 RSI 설정도 바꾸지 않았어요. 저장 공간을 확인하고 다시 시도하세요.';return false;
 }
 try{rememberConfirmedRsiSettings(settings)}catch(error){this.q('[data-rsi-error]').textContent='현재 복기의 RSI는 저장했지만 다음 복기에 쓸 설정을 저장하지 못했어요. 저장 공간을 확인하고 다시 확인을 눌러 주세요.';return false}
 this.closeRsiSettings();this.render();return true;
}
updateVolumeInfo(){
 const bar=this.volumeBar,info=candleVolume(bar,this.src,this.trade.symbol);this.q('[data-volume-unit]').value=chartVolumeUnit(this.src);this.q('[data-volume-unit] option[value=contracts]').disabled=this.src!=='okx';this.q('[data-volume-time]').textContent=bar?hoverTimeFormat.format(new Date(bar.t))+' · '+this.tf:'이 위치의 캔들 데이터가 없어요';this.q('[data-volume-selected]').textContent='표시: '+info.text;this.q('[data-volume-details]').textContent=info.details;this.q('[data-volume-missing]').hidden=!bar||info.value!==null;
}
openVolumeInfo(){this.updateVolumeInfo();this.q('.rv-volume-dialog').showModal()}
closeVolumeInfo(){this.q('.rv-volume-dialog').close();this.recoverFocus(this.canvas)}
studyName(s){return (s.type==='bb'?'BB':s.type.toUpperCase())+' '+s.period+(s.type==='bb'?' · '+s.multiplier:'')+' · '+s.source}
syncStudyState(){this.chartIndicators=normalizeChartIndicators(this.chartIndicators);this.maOn=this.chartIndicators.some(s=>s.type==='ma'&&s.visible);this.studyHeaderKey=null;this.indicators();this.autoPages=0;this.maybePage()}
openStudyPicker(){
 if(!this.finishInlineText(true,{focus:false})||this.savingShot)return;
 this.setMobileSettings(false);this.closeProperties({focus:false});this.q('[data-study-search]').value='';this.q('[data-study-feedback]').textContent='';this.renderStudyPicker();this.q('.rv-study-picker').showModal();
}
closeStudyPicker(focus=true){const d=this.q('.rv-study-picker');if(d.open){d.close();if(focus)this.recoverFocus(this.canvas)}}
renderStudyPicker(){
 const query=this.q('[data-study-search]').value.trim().toLowerCase(),catalog=[...Object.entries(CHART_INDICATOR_TYPES).map(([type,s])=>({type,...s})),...['ma','ema'].map(type=>({type:type+'-bundle',name:type.toUpperCase()+' 20/50/100/200 묶음',description:'네 기간의 선을 함께 추가 · 각 선의 색상·기간 설정 가능',slots:4})),{type:'rsi',name:'RSI · 상대강도지수',description:'별도 영역의 모멘텀 지표'},{type:'volume',name:'Volume · 거래량',description:'선택한 거래소의 캔들 거래량'}];
 const matches=catalog.filter(s=>(s.name+' '+s.description).toLowerCase().includes(query));
 this.q('[data-study-catalog]').innerHTML=matches.map(s=>{const active=s.type==='rsi'?this.rsiOn:s.type==='volume'?this.volOn:false,full=(s.slots||Object.hasOwn(CHART_INDICATOR_TYPES,s.type))&&this.chartIndicators.length+(s.slots||1)>12;return `<button type="button" class="rv-study-catalog-row" data-study-add="${s.type}" ${active||full?'disabled':''}><span><b>${s.name}</b><small>${s.description}</small></span><span>${active?'추가됨':full?(s.slots?'4개 공간 필요':'최대 12개'):'＋ 추가'}</span></button>`}).join('')||'<p>검색한 지표가 없어요.</p>';
 this.q('[data-study-list]').innerHTML=this.chartIndicators.map(s=>`<div class="rv-study-list-row"><button type="button" data-study-edit="${s.id}" title="지표 설정"><i style="background:${s.color}"></i>${this.studyName(s)}</button><button type="button" data-study-toggle="${s.id}" aria-label="${this.studyName(s)} 표시" aria-pressed="${s.visible}">${s.visible?'표시':'숨김'}</button><button type="button" data-study-remove="${s.id}" aria-label="${this.studyName(s)} 삭제">✕</button></div>`).join('')+[['rsi','RSI',this.rsiOn,'rsi-settings'],['vol','Volume · 거래량',this.volOn,'volume-info']].map(([act,label,on,settings])=>`<div class="rv-study-list-row"><button type="button" data-act="${settings}">${label}</button><button type="button" data-act="${act}" aria-pressed="${on}">${on?'표시':'숨김'}</button></div>`).join('');
}
addStudy(type){
 if(type==='rsi'||type==='volume'){this.action(type==='rsi'?'rsi':'vol');this.renderStudyPicker();return}
 if(type==='ma-bundle'||type==='ema-bundle'){
  if(this.chartIndicators.length+4>12){this.q('[data-study-feedback]').textContent='묶음선은 지표 4개 공간이 필요해요. 최대 12개까지 추가할 수 있어요.';return}
  const studyType=type.split('-')[0],colors=['#e2b65f','#ef6c83','#5c9dff','#b79cff'];
  const added=normalizeChartIndicators([20,50,100,200].map((period,i)=>({id:'study-'+crypto.randomUUID(),type:studyType,period,source:'close',color:colors[i]})));
  this.chartIndicators.push(...added);this.syncStudyState();this.changed();this.renderStudyPicker();this.q('[data-study-feedback]').textContent=studyType.toUpperCase()+' 20/50/100/200 묶음선을 추가했어요. 각 선은 아래 목록에서 설정·숨김·삭제할 수 있어요.';return;
 }
 if(!Object.hasOwn(CHART_INDICATOR_TYPES,type)||this.chartIndicators.length>=12)return;
 this.chartIndicators.push(normalizeChartIndicators([{id:'study-'+crypto.randomUUID(),type}])[0]);this.syncStudyState();this.changed();this.renderStudyPicker();this.q('[data-study-feedback]').textContent=CHART_INDICATOR_TYPES[type].name+'를 추가했어요. 아래 목록에서 설정할 수 있어요.';
}
toggleStudy(id){const s=this.chartIndicators.find(s=>s.id===id);if(!s)return;s.visible=!s.visible;this.syncStudyState();this.changed();if(this.q('.rv-study-picker').open)this.renderStudyPicker()}
removeStudy(id){if(!this.chartIndicators.some(s=>s.id===id))return;this.chartIndicators=this.chartIndicators.filter(s=>s.id!==id);this.syncStudyState();this.changed();if(this.q('.rv-study-picker').open)this.renderStudyPicker()}
openStudySettings(id){
 const s=this.chartIndicators.find(s=>s.id===id);if(!s||this.savingShot||!this.finishInlineText(true,{focus:false}))return;
 this.closeStudyPicker(false);this.closeProperties({focus:false});this.editingStudy=id;this.q('#rv-study-title').textContent=CHART_INDICATOR_TYPES[s.type].name+' 설정';this.q('[data-study-error]').textContent='';this.q('[data-study-bands]').hidden=s.type!=='bb';
 for(const key of ['period','source','color','width','dash','multiplier','basis','upperColor','lowerColor','fillColor','fillOpacity'])this.q('[data-study='+key+']').value=key==='fillOpacity'?Math.round(s[key]*100):s[key];
 this.q('.rv-study-settings').showModal();
}
closeStudySettings(){this.editingStudy=null;this.q('.rv-study-settings').close();this.recoverFocus(this.canvas)}
saveStudySettings(){
 const form=this.q('.rv-study-settings form');if(!form.checkValidity()){this.q('[data-study-error]').textContent='기간은 1~1000의 정수, 배수는 0.1~10, 배경은 0~50%로 입력하세요.';form.reportValidity();return false}
 const old=this.chartIndicators.find(s=>s.id===this.editingStudy);if(!old){this.closeStudySettings();return false}
 const next={...old};for(const key of ['period','source','color','width','dash','multiplier','basis','upperColor','lowerColor','fillColor','fillOpacity']){const value=this.q('[data-study='+key+']').value;next[key]=['period','width','multiplier','fillOpacity'].includes(key)?Number(value):value}next.fillOpacity/=100;
 this.chartIndicators=this.chartIndicators.map(s=>s.id===old.id?normalizeChartIndicators([next])[0]:s);this.syncStudyState();this.changed();this.closeStudySettings();this.render();return true;
}
updateStudyHeaders(index){
 const root=this.q('.rv-study-headers'),items=this.chartIndicators.filter(s=>s.visible),key=JSON.stringify(items);root.hidden=!items.length;if(!items.length)return;
 const top=this.panes.price.top+2,maxHeight=Math.max(22,Math.min(160,(this.panes.price.bottom-this.panes.price.top)*.35));root.style.top=top+'px';root.style.maxHeight=maxHeight+'px';root.style.maxWidth=Math.max(60,this.PW-8)+'px';
 if(this.studyHeaderKey!==key){root.innerHTML=items.map(s=>`<div class="rv-study-header"><button type="button" data-study-edit="${s.id}" class="rv-study-title" title="지표 설정"><span>${this.studyName(s)}</span> <strong data-study-value="${s.id}"></strong></button><button type="button" data-study-toggle="${s.id}" aria-label="${this.studyName(s)} 숨기기">◉</button><button type="button" data-study-remove="${s.id}" aria-label="${this.studyName(s)} 삭제">✕</button></div>`).join('');this.studyHeaderKey=key}
 for(const [row,s] of items.entries()){
  const series=this.studySeries.get(s.id),values=(s.type==='bb'?['mid','upper','lower']:['mid']).map(k=>finite(series?.[k][index])?this.price(series[k][index]):'—'),node=this.q('[data-study-value="'+s.id+'"]');node.textContent=values.join(' / ');node.style.color=s.color;
  if(this.capturingSnapshot&&row*22+22<=maxHeight){const c=this.ctx;c.save();c.beginPath();c.rect(13,top,this.PW-14,maxHeight);c.clip();this.label(this.studyName(s)+' '+values.join(' / '),15,top+16+row*22,s.color);c.restore()}
 }
}
drawStudies(first,last){
 const start=Math.max(0,first-1),c=this.ctx;
 for(const s of this.chartIndicators){if(!s.visible)continue;const series=this.studySeries.get(s.id);if(!series)continue;
  if(s.type==='bb'&&s.fillOpacity>0){let run=[];const paint=()=>{if(run.length<2){run=[];return}c.save();c.globalAlpha=s.fillOpacity;c.fillStyle=s.fillColor;c.beginPath();run.forEach((i,k)=>{const x=this.x(this.bars[i].t),y=this.y(series.upper[i]);if(k)c.lineTo(x,y);else c.moveTo(x,y)});for(const i of [...run].reverse())c.lineTo(this.x(this.bars[i].t),this.y(series.lower[i]));c.closePath();c.fill();c.restore();run=[]};for(let i=start;i<last;i++){if(!finite(series.upper[i])||i>start&&!this.consecutive(this.bars[i-1],this.bars[i]))paint();if(finite(series.upper[i]))run.push(i)}paint()}
  for(const [key,color] of s.type==='bb'?[['mid',s.color],['upper',s.upperColor],['lower',s.lowerColor]]:[['mid',s.color]]){let prev=null;for(let i=start;i<last;i++){if(!finite(series[key][i])){prev=null;continue}const point={x:this.x(this.bars[i].t),y:this.y(series[key][i])};if(prev&&this.consecutive(this.bars[i-1],this.bars[i]))this.line(prev,point,color,s.width,s.dash==='dashed'?[6,4]:s.dash==='dotted'?[2,4]:[]);prev=point}}
 }
}
hitStudy(p){
 const end=this.barIndex(this.point(p).t);for(const s of [...this.chartIndicators].reverse()){if(!s.visible)continue;const series=this.studySeries.get(s.id);if(!series)continue;for(const key of s.type==='bb'?['mid','upper','lower']:['mid'])for(const i of [end-1,end]){if(i<1||i>=this.bars.length||!finite(series[key][i-1])||!finite(series[key][i])||!this.consecutive(this.bars[i-1],this.bars[i]))continue;const a={x:this.x(this.bars[i-1].t),y:this.y(series[key][i-1])},b={x:this.x(this.bars[i].t),y:this.y(series[key][i])},dx=b.x-a.x,dy=b.y-a.y,f=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);if(Math.hypot(p.x-a.x-f*dx,p.y-a.y-f*dy)<=6)return s}}return null;
}
indicatorHeaders(index){
 const bar=this.bars[index];this.volumeBar=bar;const volume=candleVolume(bar,this.src,this.trade.symbol),rsi=this.rsi[index],labels={volume:'Volume '+volume.compact+' '+volume.unit,rsi:'RSI '+this.rsiSettings.period+' · '+(finite(rsi)?rsi.toFixed(2):'—')};
 const overlayHeight=Math.max(16,(this.panes.price.bottom-this.panes.price.top-12)*.2);
 for(const name of ['rsi','volume']){
  const element=this.q('[data-pane-header='+name+']');element.hidden=name==='rsi'?!this.rsiOn:!this.volOn;if(element.hidden)continue;
  const top=name==='volume'&&!this.volumePane?Math.max(this.panes.price.top+1,this.panes.price.bottom-overlayHeight-24):this.panes[name].top+1;
  element.style.top=top+'px';element.style.width=Math.max(80,this.PW-5)+'px';const label=this.q('[data-pane-label='+name+']');if(name==='volume')label.innerHTML='<span>Volume</span> <strong style="color:'+volume.color+'">'+volume.compact+' '+esc(volume.unit)+'</strong>';else label.textContent=labels[name];label.parentElement.setAttribute('aria-label',name==='volume'?volume.details:'RSI 설정');label.parentElement.title=name==='volume'?volume.details:'RSI 설정 · 영역 더블클릭';label.style.color=name==='rsi'?this.rsiSettings.color:'';
  for(const step of [-1,1]){const button=this.q('[data-pane-move="'+name+':'+step+'"]'),i=this.visiblePanes.indexOf(name);button.disabled=!(name==='volume'&&!this.volumePane)&&!this.visiblePanes[i+step]}
  const controlsWidth=name==='volume'&&!this.volumePane?58:86;
  if(this.capturingSnapshot){const c=this.ctx;c.save();c.beginPath();c.rect(13,top,Math.max(1,this.PW-controlsWidth-12),23);c.clip();c.fillStyle='#101722ee';c.fillRect(13,top,Math.min(c.measureText(labels[name]).width+8,Math.max(1,this.PW-controlsWidth-12)),23);this.label(labels[name],15,top+16,name==='rsi'?this.rsiSettings.color:volume.color);c.restore()}
 }
 this.q('[data-act=volume-overlay]').hidden=!this.volumePane;this.updateStudyHeaders(index);
}
snapped(raw,e={},pane='price'){
 if(pane==='volume'){this.snapTarget=null;return raw}
 let mode=this.magnet;if(e.ctrlKey||e.metaKey)mode=mode==='off'?'weak':'off';
 const result=G.snap(raw,pane==='rsi'?this.rsiBars:this.bars,this.transform(pane),mode);this.snapTarget=result.snapped?{...result,pane}:null;return result.point;
}
chartPoint(p,e={},pane=this.paneAt(p)||'price'){const raw=this.point(p,pane);if(['rsi','volume'].includes(pane))raw.p=clamp(raw.p,0,100);return this.snapped(raw,e,pane)}
sizePaintMarker(end){
 const {p:start,pane,tool}=this.drag,bounds=this.transform(pane).bounds;
 const dx=clamp(end.x,bounds.left,bounds.right)-start.x,dy=clamp(end.y,bounds.top,bounds.bottom)-start.y;
 const width=Math.min(Math.abs(dx),4096),height=Math.min(Math.abs(dy),4096);
 this.snapTarget=null;
 // A click or tiny movement is not a drawing. Show only the actual drag box.
 if(width<6||height<6){this.markerDraft=null;return}
 const a=this.point({x:start.x+(dx<0?-width:width)/2,y:start.y+(dy<0?-height:height)/2},pane);
 if(['rsi','volume'].includes(pane))a.p=clamp(a.p,0,100);
 if(!this.markerDraft)this.markerDraft=this.newDrawing(tool,[a],tool,pane);
 Object.assign(this.markerDraft,{a,b:{...a},markerWidth:width,markerHeight:height});
 if(tool==='circle')this.markerDraft.markerSize=Math.max(width,height);
}
textBoxPoints(start,end,pane='price'){
 const bounds={...this.transform(pane).bounds,...(pane==='rsi'?{top:this.rsiY(100),bottom:this.rsiY(0)}:{})};
 let left=Math.min(start.x,end.x),top=Math.min(start.y,end.y),width=Math.abs(end.x-start.x),height=Math.abs(end.y-start.y);
 if(width<6&&height<6){width=180;height=Math.max(32,Math.ceil(this.fontSize*1.35)+12)}else{width=Math.max(60,width);height=Math.max(32,height)}
 width=Math.min(width,Math.max(40,bounds.right-bounds.left-6));height=Math.min(height,Math.max(20,bounds.bottom-bounds.top-4));left=clamp(left,bounds.left+2,Math.max(bounds.left+2,bounds.right-2-width));top=clamp(top,bounds.top+2,Math.max(bounds.top+2,bounds.bottom-2-height));
 return [this.point({x:left,y:top},pane),this.point({x:left+width,y:top+height},pane)];
}
newDrawing(tool,points,styleTool=tool,pane=this.pendingPane||this.pointerPane||'price'){const d=G.make(tool,points,{...copy(this.styleForTool(styleTool)),tf:this.tf,src:this.src,...(pane==='rsi'?{pane}:pane==='volume'?{pane,volumeCoord:'relative'}:{})});if(tool==='image')d.imageData=this.pendingImage;if(['fib','fibExtension'].includes(tool)){d.levels=G.levels(d);if(typeof d.showLabels!=='boolean')d.showLabels=d.fibSettings.showPrices||d.fibSettings.showLevels}if(tool==='emoji'&&this.chosenEmoji)d.text=this.chosenEmoji;return d}
commit(d){
 this.checkpoint();this.drawings.push(d);this.rememberToolStyle(d);this.selected=this.drawings.length-1;this.pending=[];this.pendingPane=null;this.brushDraft=null;this.snapTarget=null;this.previewPoint=null;
 if(!this.keepDrawing)this.setTool('select');else this.refreshOptions();if(G.annotations?.includes(d.tool))this.showProperties();this.changed();
}
preview(){
 if(this.textDraft)return this.textDraft;
 if(this.markerDraft)return this.markerDraft;
 if(this.brushDraft?.length>1)return this.newDrawing(this.tool,this.brushDraft);
 if(!this.previewPoint||['select','eraser','brush','text','circle','paintRect'].includes(this.tool))return null;
 const points=[...this.pending,this.previewPoint];if(points.length<Math.min(2,G.required(this.tool)))return null;
 return this.newDrawing(G.required(this.tool)===3&&points.length<3?'line':this.tool,points,this.tool);
}
editFibLevels(){window.CoinlogFibEditor(this)}
markEntry(){
 if(practiceReview(this.trade)){this.workspace?.beginPracticePick('entry');return}
 const price=Number(this.trade.entry),time=Date.parse(this.trade.date);if(!finite(price)||price<=0||!finite(time)){this.status('기록에 진입 가격과 시간을 먼저 입력하세요.',true);return}
 const index=this.barIndex(time+1)-1,bar=this.bars[index],inBar=bar&&time>=bar.t&&time<shiftChartTime(bar.t,this.tf,1,this.src),a={t:inBar?bar.t:time,p:price};
 const existing=this.drawings.find(d=>d.entryMarker&&G.kind(d)==='shortLine'&&G.pane(d)==='price'&&d.src===this.src);
 if(existing){if(this.isLocked(existing)){this.status('기존 진입가 표시의 잠금을 먼저 해제하세요.',true);return}this.checkpoint();existing.a=a;existing.tf=this.tf;this.selected=this.drawings.indexOf(existing)}
 else {const drawing=this.newDrawing('shortLine',[a],'shortLine','price');drawing.entryMarker=true;this.commit(drawing)}
 this.home();this.changed();this.refreshOptions();this.status('진입 캔들에 '+this.price(price)+' 가격을 짧게 표시했어요.');
}
checkpoint(){this.liveEdit=null;this.history.push(copy(this.drawings));if(this.history.length>80)this.history.shift();this.future=[]}
changed(){this.dirty=true;if(this.workspace)this.workspace.el.querySelector('[data-workspace-save]').textContent='저장 중…';this.q('[data-save]').textContent='저장 중…';clearTimeout(this.saveTimer);this.saveTimer=setTimeout(()=>this.persist(),350);this.request()}
persist(){if(this.workspace)return this.workspace.persist();this.cancelWheelMotion(true);this.flushToolPreferences();clearTimeout(this.saveTimer);if(!this.dirty)return true;const t=reviewRecord(this.id);if(!t){this.status('원래 매매 기록이 없어 저장하지 못했어요',true);return false}
 const state=this.serializeState();
 const old=t.reviewStudio,oldAt=t.updatedAt;t.reviewStudio=state;t.updatedAt=new Date().toISOString();try{saveStudioRecord(t);this.trade=reviewRecord(this.id);this.dirty=false;this.q('[data-save]').textContent='로컬 저장됨';return true}catch(e){t.reviewStudio=old;t.updatedAt=oldAt;this.q('[data-save]').textContent='저장 실패';this.status('저장 공간 또는 접근 권한을 확인해 주세요. 화면을 닫지 말고 백업하세요.',true);return false}}
serializeState(){this.cancelWheelMotion(true);return {version:6,magnet:this.magnet,keepDrawing:this.keepDrawing,color:this.color,width:this.width,dash:this.dash,opacity:this.opacity,fontSize:this.fontSize,updatedAt:new Date().toISOString(),tf:this.tf,src:this.src,drawings:copy(this.drawings),note:this.note,view:this.view?copy(this.view):null,rsiOn:this.rsiOn,volOn:this.volOn,maOn:this.maOn,split:this.split,rsiSettings:copy(this.rsiSettings),chartIndicators:copy(this.chartIndicators),paneOrder:[...this.paneOrder],volumePane:this.volumePane,paneSizes:{...this.paneSizes},...(this.lastScreenshot?{lastScreenshot:{...this.lastScreenshot}}:{})}}
close(){if(this.workspace&&!this.workspace.closing)return this.workspace.close();this.cancelWheelMotion();this.cancelPendingTextEdit();if(this.savingShot||!this.finishInlineText(true,{focus:false})||!this.persist())return false;this.releaseTextFocus();this.endPropertiesDrag();this.endFavoritesDrag();this.cancelFibEditor?.();this.closeProperties({focus:false});this.closed=true;clearTimeout(this.viewMessageTimer);this.leaveFullscreen();this.touchPoints.clear();this.abort.abort();this.events.abort();this.resize.disconnect();this.cancelRender();clearTimeout(this.pageTimer);this.el.remove();if(this.workspace?.closing)return true;document.body.style.overflow=this.oldOverflow;active=null;returnToReviewRecord(this.trade,this);return true}
snapshotState(){
 if(this.workspace?.ready&&this===this.workspace.primary&&!this.workspace.capturing&&(this.workspace.visiblePanes().length>1||this.workspace.visiblePanes()[0]!==this))return this.workspace.snapshotState();
 this.cancelWheelMotion(true);
 // Compare the user's chart work, not renderer dimensions, fetched candles, selection, or memo text.
 const entry=Date.parse(this.trade.date),view=this.view||{start:shiftChartTime(entry,this.tf,-65,this.src),end:shiftChartTime(entry,this.tf,35,this.src),auto:true};
 const drawings=this.drawings.filter(d=>!d.hidden&&this.drawingPaneVisible(d)&&G.onMarket(d,this.tf,this.src)).map(d=>{const {locked,...drawing}=d;return {...drawing,text:typeof d.text==='string'?d.text:''}});
 return snapshotJSON({version:1,...(this.groupTrades.length?{group:{id:this.reviewGroupId,name:this.groupName,selected:this.id,markers:this.groupTradeMarkers()}}:{}),...(drawings.some(d=>G.kind(d)==='text'&&G.point(d.b))?{textLayout:2}:{}),tf:this.tf,src:this.src,drawings,view:{start:view.start,end:view.end,auto:view.auto!==false,...(view.auto===false?{lo:view.lo,hi:view.hi}:{})},rsi:this.rsiOn,volume:this.volOn,volumeUnit:chartVolumeUnit(this.src),ma:this.maOn,split:this.split,rsiSettings:this.rsiSettings,chartIndicators:this.chartIndicators,paneOrder:this.paneOrder,volumePane:this.volumePane,paneSizes:this.paneSizes,trade:{symbol:this.trade.symbol,dir:this.trade.dir,date:this.trade.date,entry:this.trade.entry,exit:this.trade.exit,stop:this.trade.stop,...(practiceReview(this.trade)?{recordType:'practice',...practicePlanFields(this.trade)}:{})}});
}
snapshotCanvas(){
 if(this.workspace?.ready&&this===this.workspace.primary&&!this.workspace.capturing&&(this.workspace.visiblePanes().length>1||this.workspace.visiblePanes()[0]!==this))return this.workspace.snapshotCanvas();
 this.cancelWheelMotion(true);
 for(const d of this.drawings.filter(d=>d.tool==='image'&&this.visible(d))){const img=this.imageCache?.get(d.imageData);if(!img?.complete||!img.naturalWidth)throw new Error('삽입한 이미지가 표시된 뒤 다시 저장하세요.')}

 if(!this.view||!this.bars.length)throw new Error('차트가 표시된 뒤 다시 저장하세요');
 if(!this.pageEnds.older&&this.autoPages<MAX_AUTO_PAGES&&this.chartIndicators.some(s=>s.visible&&this.barIndex(this.view.start)<s.period-1))throw new Error('지표 계산용 캔들을 불러오는 중이에요. 완료된 뒤 다시 저장하세요.');
 if(this.workspace?.practicePick||this.workspace?.practiceDialog?.open)throw new Error('연습 구간·매매 계획을 저장하거나 취소한 뒤 스크린샷을 저장하세요');
 if(this.pending.length||this.drag||this.brushDraft||this.textDraft)throw new Error('진행 중인 작도를 마치거나 Esc로 취소한 뒤 저장하세요');
 const previous={mouse:this.mouse,snapTarget:this.snapTarget,selected:this.selected,previewPoint:this.previewPoint,capturingSnapshot:this.capturingSnapshot};
 try{
  this.mouse=null;this.snapTarget=null;this.selected=-1;this.previewPoint=null;this.touchScaleUntil=0;this.capturingSnapshot=true;this.render();
  const scale=Math.min(1,2200/Math.max(this.canvas.width,this.canvas.height)),output=document.createElement('canvas');
  output.width=Math.max(1,Math.round(this.canvas.width*scale));const chartHeight=Math.max(1,Math.round(this.canvas.height*scale));output.height=chartHeight+44;
  const context=output.getContext('2d');if(!context)throw new Error('이미지 저장을 지원하지 않는 환경이에요');
  context.fillStyle='#101722';context.fillRect(0,0,output.width,output.height);context.font='14px system-ui';context.fillStyle='#e3edf7';
  const title=practiceReview(this.trade)?'연습 복기 · '+String(this.trade.title||this.trade.symbol).slice(0,70)+' · '+this.trade.symbol+' · '+(this.src==='okx'?'OKX 선물':'Binance 현물')+' · '+this.tf:(this.groupTrades.length?this.groupName+' · '+this.groupTrades.length+'건 · ':'')+String(this.trade.symbol).slice(0,30)+' / '+(this.trade.dir==='short'?'SHORT':'LONG')+' · '+(this.src==='okx'?'OKX 선물':'Binance 현물')+' · '+this.tf;
  context.fillText(title,12,18,Math.max(1,output.width-24));context.font='11px system-ui';context.fillStyle='#92a8c0';context.fillText(practiceReview(this.trade)?hoverTimeFormat.format(new Date(this.trade.rangeStart))+' ~ '+hoverTimeFormat.format(new Date(this.trade.rangeEnd))+' · 실제 매매 아님':'진입 '+hoverTimeFormat.format(new Date(this.trade.date))+' · 작도 복기',12,35,Math.max(1,output.width-24));
  context.drawImage(this.canvas,0,44,output.width,chartHeight);return output;
 }finally{Object.assign(this,previous);this.request()}
}
async saveScreenshot(closeAfter=false){
 if(this.workspace&&this!==this.workspace.primary)return this.workspace.primary.saveScreenshot(closeAfter);
 if(this.workspace?.practicePick||this.workspace?.practiceDialog?.open){this.status('연습 구간·매매 계획을 저장하거나 취소한 뒤 스크린샷을 저장하세요.',true);return false}
 if(this.workspace&&this.workspace.panes.some(p=>!p.finishInlineText(true,{focus:false})))return false;
 if(this.closed||this.savingShot||!this.finishInlineText(true,{focus:false})||!this.persist())return false;
 const button=this.q('[data-act=snapshot]'),closeButton=this.q('[data-act=close]');
 const plainClose=this.q('[data-act=close-only]'),focusPane=this.workspace?.selectedPane||this;
 try{
  this.releaseTextFocus();this.savingShot=true;this.el.inert=true;if(this.workspace)this.workspace.el.inert=true;button.disabled=true;closeButton.disabled=true;plainClose.disabled=true;button.textContent='스크린샷 확인 중…';
  const state=this.snapshotState(),key=await shaHex(state),shots=await getShotRecords(this.id);
  const scope=practiceReview(this.trade)?{reviewScope:'practice'}:this.groupTrades.length?{reviewScope:'group',reviewGroupId:this.reviewGroupId,reviewGroupName:this.groupName}:{reviewScope:'trade'};
  // Never reuse an image from a different review scope, including unclassified legacy images.
  const sameScope=shot=>shot.reviewScope===scope.reviewScope&&(scope.reviewScope!=='group'||shot.reviewGroupId===scope.reviewGroupId);
  const existing=(this.lastScreenshot?.key===key?shots.find(shot=>shot.id===this.lastScreenshot.id&&sameScope(shot)):!this.lastScreenshot&&(!this.workspace||this.workspace.layout==='single')&&state===this.openingSnapshotState&&!this.drawings.some(d=>G.kind(d)==='text'&&G.point(d.b)&&this.visible(d))?[...shots].reverse().find(shot=>/^review-[a-f0-9]{64}$/.test(shot.id)&&sameScope(shot)):null);
  let result=existing?{id:existing.id,added:false}:null;
  if(!result){const image=this.snapshotCanvas().toDataURL('image/webp',.94);button.textContent='스크린샷 저장 중…';this.status((scope.reviewScope==='practice'?'연습 구간':scope.reviewScope==='group'?'전체 구간':'개별 매매')+' 복기 스크린샷을 저장하고 있어요…');result=await addReviewShot(this.id,image,scope)}
  this.lastScreenshot={key,id:result.id};this.dirty=true;if(!this.persist())throw new Error('저장 확인 정보를 보관하지 못했어요. 화면을 닫지 말고 다시 시도하세요');
  this.status(result.added?(scope.reviewScope==='practice'?'연습 구간':scope.reviewScope==='group'?'전체 구간':'개별 매매')+' 복기 스크린샷으로 저장했어요.':'이미 저장한 복기 화면이에요. 중복으로 추가하지 않았어요.');
  this.savingShot=false;this.el.inert=false;if(this.workspace)this.workspace.el.inert=false;
  if(closeAfter&&this.close()){if(!practiceReview(this.trade))await showReviewScreenshot(this.id,this.reviewGroupId);toast(result.added?'작도 화면을 스크린샷에 저장했어요':'변경이 없어 기존 스크린샷을 열었어요')}
  return true;
 }catch(error){
  this.status('스크린샷 저장 실패 · '+(error.message||'저장 공간을 확인하세요')+' · 작도는 별도로 저장되어 있어요.',true);
  return false;
 }finally{this.savingShot=false;this.el.inert=false;if(this.workspace)this.workspace.el.inert=false;button.disabled=false;closeButton.disabled=false;plainClose.disabled=false;button.textContent='스크린샷 저장';if(!this.closed)focusPane.recoverFocus(focusPane.canvas)}
}
openStopDialog(value){
 if(practiceReview(this.trade)){this.workspace?.openPracticePlan('stop');return}
 const current=reviewRecord(this.id);if(!current){this.status('거래 기록을 찾지 못했어요.',true);return}
 this.trade=current;this.stopOriginal=current.stop;this.stopEntryOriginal=current.entry;this.stopDirOriginal=current.dir;
 this.pickingStop=false;this.q('.rv-stop-pick-notice').hidden=true;this.setMobileSettings(false);this.hideMenu();this.closeProperties({focus:false});
 const dialog=this.q('.rv-stop-dialog');this.q('[data-stop-price]').value=value===undefined?(current.stop??''):value;
 this.q('[data-stop-summary]').textContent='진입 '+this.price(Number(current.entry)||0)+' · 청산 '+(Number(current.exit)>0?this.price(Number(current.exit)):'미입력');
 this.q('[data-act=stop-use-exit]').disabled=!(Number(current.exit)>0&&finite(Number(current.exit)));
 this.validateStopInput();if(!dialog.open)dialog.showModal();this.recoverFocus(this.q('[data-stop-price]'));this.request();
}
closeStopDialog(){this.q('.rv-stop-dialog').close();this.recoverFocus(this.canvas)}
validateStopInput(){
 const field=this.q('[data-stop-price]'),value=field.value===''?null:Number(field.value);
 const error=field.validity.badInput?'올바른 숫자를 입력하세요.':stopRuleError(this.trade.dir,this.trade.entry,value);
 this.q('[data-stop-error]').textContent=error;this.q('.rv-stop-confirm').disabled=!!error;return error;
}
pickStop(){
 if(practiceReview(this.trade)){this.workspace?.beginPracticePick('stop');return}
 this.q('.rv-stop-dialog').close();this.pickingStop=true;this.pending=[];this.drag=null;this.selected=-1;this.setTool('select');this.q('.rv-stop-pick-notice').hidden=false;
 this.recoverFocus(this.canvas);this.request();
}
cancelStopPick(){this.pickingStop=false;this.q('.rv-stop-pick-notice').hidden=true;this.request()}
saveStop(){
 if(practiceReview(this.trade))return false;
 if(this.validateStopInput())return false;
 const t=reviewRecord(this.id);if(!t){this.q('[data-stop-error]').textContent='거래 기록을 찾지 못했어요.';return false}
 if(t.stop!==this.stopOriginal||t.entry!==this.stopEntryOriginal||t.dir!==this.stopDirOriginal){this.q('[data-stop-error]').textContent='다른 곳에서 거래가 변경됐어요. 창을 닫고 다시 확인하세요.';return false}
 if(!this.persist()){this.q('[data-stop-error]').textContent='복기 저장에 실패했어요. 저장 공간을 확인하세요.';return false}
 const previous={...t},field=this.q('[data-stop-price]');
 Object.assign(t,{stop:field.value===''?null:Number(field.value),stopAutoMeta:null,stopAutoEnabled:false,updatedAt:new Date().toISOString()});t.r=getR(t);
 try{save()}catch(error){for(const key of Object.keys(t))delete t[key];Object.assign(t,previous);this.q('[data-stop-error]').textContent='저장하지 못했어요. 저장 공간을 확인하고 다시 시도하세요.';return false}
 this.trade=t;scheduleAutoSync('review-stop');if(this.workspace)for(const p of this.workspace.panes){p.trade=t;p.request()}
 if(editId===this.id){const input=document.getElementById('f-stop');input.value=t.stop??'';input.dispatchEvent(new Event('input',{bubbles:true}));scheduleDraftSave()}
 this.q('[data-save]').textContent='로컬 저장됨';this.closeStopDialog();this.status(t.stop===null?'손절 기준가를 비웠어요.':'손절 기준가 '+this.price(t.stop)+' 저장됨');this.request();return true;
}
nextBarTime(t){return shiftChartTime(t,this.tf,1,this.src)}
consecutive(a,b){return !!(a&&b&&b.t<=this.nextBarTime(a.t)+1)}
visibleGaps(){
 if(!this.view)return [];
 const gaps=[],start=Math.max(1,this.barIndex(this.view.start)-1),end=Math.min(this.bars.length,this.barIndex(this.view.end)+1);
 for(let i=start;i<end;i++){
  const left=this.bars[i-1],right=this.bars[i],from=this.nextBarTime(left.t);
  if(right.t<=from+1||right.t<this.view.start||from>this.view.end)continue;
  gaps.push({from,to:right.t,key:left.t+':'+right.t,end:Math.min(right.t,this.nextBarTime(this.view.end))});
 }
 return gaps;
}
showCandleInfo(time){
 const info=this.q('.rv-info');
 if(time===null){this.indicatorHeaders(Math.min(this.bars.length-1,this.barIndex(this.view.end+1)-1));info.textContent=this.trade.symbol+' · '+this.tf+' · '+(this.view.auto!==false?'가격 자동':'가격 수동');info.removeAttribute('title');return}
 let index=this.barIndex(time);if(index===this.bars.length||(index>0&&time-this.bars[index-1].t<this.bars[index].t-time))index--;
 const b=this.bars[index];
 if(!b||Math.abs(b.t-time)>(this.nextBarTime(b.t)-b.t)/2){this.indicatorHeaders(-1);info.textContent='이 위치의 캔들 데이터가 없어요';info.removeAttribute('title');return}
 this.indicatorHeaders(index);
 const prev=this.bars[index-1],delta=this.consecutive(prev,b)&&prev.c>0?b.c-prev.c:null,pct=delta===null?null:delta/prev.c*100;
 const date=hoverTimeFormat.format(new Date(b.t)),values='시 '+this.price(b.o)+'  고 '+this.price(b.h)+'  저 '+this.price(b.l)+'  종 '+this.price(b.c);
 const change=delta===null?'변화 —':(delta>0?'+':'')+this.price(delta)+' ('+(pct>0?'+':'')+pct.toFixed(2)+'%)';
 if(!info.querySelector('[data-bar-change]'))info.innerHTML='<span class="rv-info-date"></span><span class="rv-info-values"></span><span data-bar-change></span>';
 info.querySelector('.rv-info-date').textContent=date;info.querySelector('.rv-info-values').textContent=values;
 const changeEl=info.querySelector('[data-bar-change]');changeEl.textContent=change;changeEl.className=delta===null?'':delta>0?'rv-up':delta<0?'rv-down':'';
 info.title=date+' · '+values+' · '+change+' · 직전 캔들 종가 대비';
}
cacheKey(){return 'review-bars:'+this.src+':'+this.trade.symbol+':'+this.tf}
async changeMarket(tf,src){this.workspace?.cancelPracticePick(false);this.cancelWheelMotion();this.touchPoints.clear();this.touchPinching=false;this.touchNavigation=false;this.pinch=null;this.drag=null;this.touchScaleUntil=0;this.abort.abort();this.abort=new AbortController();this.busy=false;this.autoPages=0;this.tf=tf;this.src=src;this.pageEnds={};this.gapChecks=new Map();this.bars=[];this.selected=-1;this.pending=[];this.pendingPane=null;this.previewPoint=null;this.pointerPane='price';this.brushDraft=null;this.snapTarget=null;this.view=null;this.q('[data-tf]').value=tf;this.q('[data-mobile-tf]').value=tf;this.q('[data-source]').value=src;if(this.q('[data-pane-tf]'))this.q('[data-pane-tf]').value=tf;this.refreshOptions();this.changed();await this.load(true)}
async fetchBars(end,signal){let url;if(this.src==='okx')url='https://www.okx.com/api/v5/market/history-candles?instId='+encodeURIComponent(this.trade.symbol+'-USDT-SWAP')+'&bar='+this.tf+'&after='+Math.floor(end)+'&limit=100';else url='https://api.binance.com/api/v3/klines?symbol='+encodeURIComponent(this.trade.symbol+'USDT')+'&interval='+TF_BINANCE[this.tf]+'&endTime='+Math.floor(end-1)+'&limit=100';
 const proxy=localStorage.getItem('coinProxy')||'';if(proxy)url=proxy.includes('{url}')?proxy.replace('{url}',encodeURIComponent(url)):proxy+url;
 const timeout=AbortSignal.timeout(15000);const r=window.coinlogDesktop&&!proxy?await window.coinlogDesktop.fetchMarket(url):await fetch(url,{signal:AbortSignal.any([signal,timeout])});if(!r.ok)throw new Error('HTTP '+r.status);const data=r.data??await r.json();if(data.code&&data.code!=='0')throw new Error(data.msg||data.code);const rows=this.src==='okx'?data.data:data;if(!Array.isArray(rows))throw new Error('잘못된 캔들 응답');return rows.map(k=>marketCandle(k,this.src)).filter(b=>Object.values(b).every(finite)&&b.h>=b.l).sort((a,b)=>a.t-b.t)}
async load(initial=false,dir='older',gap=null){
 if(initial&&(this.groupTrades.length||practiceReview(this.trade))&&!this.view)this.home();
 if(this.busy||this.closed)return;this.busy=true;const signal=this.abort.signal,key=this.cacheKey();this.status(dir==='gap'?'빈 구간 캔들 확인 중…':'캔들 불러오는 중…');
 try{if(initial){const cached=await idbGet(key);if(signal.aborted)return;if(cached&&Array.isArray(cached.bars)){this.bars=cached.bars;if(!this.view)this.home();this.trimBars();this.indicators();this.request()}}
 const entry=Date.parse(this.trade.date),shift=(time,count)=>shiftChartTime(time,this.tf,count,this.src);let end;
 if(gap)end=gap.end;else if(initial)end=this.view?this.view.end:Math.min(shift(Date.now(),1),shift(entry,35));else if(dir==='older')end=this.bars.length?this.bars[0].t:entry;else end=this.bars.length?Math.min(shift(Date.now(),1),shift(this.bars.at(-1).t,100)):shift(entry,100);
 const rows=await this.fetchBars(end,signal);if(signal.aborted||this.closed)return;
 const beforeTimes=new Set(this.bars.map(b=>b.t)),beforeFirst=this.bars[0]?.t,beforeLast=this.bars.at(-1)?.t;const map=new Map(this.bars.map(b=>[b.t,b]));rows.forEach(b=>map.set(b.t,b));this.bars=[...map.values()].sort((a,b)=>a.t-b.t);if(!this.view)this.home();this.trimBars();this.indicators();
 const progressed=gap?rows.some(b=>b.t>=gap.from&&b.t<gap.to&&!beforeTimes.has(b.t)):dir==='older'?this.bars[0]?.t<beforeFirst:this.bars.at(-1)?.t>beforeLast;
 if(gap&&!progressed){this.gapChecks.set(gap.key,'empty');this.status('이 구간은 거래소가 캔들을 제공하지 않았어요. 빈 구간 다시 조회로 확인할 수 있어요.')}else if(!initial&&!progressed){this.pageEnds[dir]=true;this.status('해당 방향으로 추가 캔들이 없어요')}else this.status(this.bars.length+'개 캔들 · '+(this.src==='okx'?'OKX 선물':'Binance 현물'));
 if(!this.bars.length)this.status('해당 기간의 캔들 데이터가 없어요. 다른 시간봉을 선택해 주세요.',true);
 await idbSet(key,{bars:this.bars}).catch(()=>{});this.request();
 }catch(e){if(!signal.aborted){if(gap)this.gapChecks.set(gap.key,'error');else this.pageEnds[dir]=true;this.request();this.status((this.bars.length?'저장된 캔들 표시 중 · ':'')+'불러오기 실패: '+e.message+' · 다시 조회할 수 있어요',true)}}finally{if(!signal.aborted){this.busy=false;clearTimeout(this.pageTimer);this.pageTimer=setTimeout(()=>{if(!this.closed)this.maybePage()},300)}}
}
indicators(){
 this.rsi=[];this.mas=[[],[]];this.studySeries=new Map(this.chartIndicators.map(s=>[s.id,calculateChartIndicator(this.bars,s,(a,b)=>this.consecutive(a,b))]));
 for(let start=0;start<this.bars.length;){
  let end=start+1;while(end<this.bars.length&&this.consecutive(this.bars[end-1],this.bars[end]))end++;
  const segment=this.bars.slice(start,end);this.rsi.push(...computeRSI(segment.map(b=>b.c),this.rsiSettings.period));
  [20,60].forEach((n,k)=>{let sum=0;this.mas[k].push(...segment.map((b,i)=>{sum+=b.c;if(i>=n)sum-=segment[i-n].c;return i>=n-1?sum/n:null}))});start=end;
 }
 this.rsiBars=this.bars.flatMap((b,i)=>finite(this.rsi[i])?[{t:b.t,o:this.rsi[i],h:this.rsi[i],l:this.rsi[i],c:this.rsi[i]}]:[]);
}
barIndex(t){let lo=0,hi=this.bars.length;while(lo<hi){const mid=(lo+hi)>>>1;if(this.bars[mid].t<t)lo=mid+1;else hi=mid}return lo}
trimBars(){if(this.bars.length<=MAX_BARS)return;const center=this.view?(this.view.start+this.view.end)/2:Date.parse(this.trade.date),start=clamp(this.barIndex(center)-MAX_BARS/2,0,this.bars.length-MAX_BARS);this.bars=this.bars.slice(start,start+MAX_BARS)}
home(){this.cancelWheelMotion();this.autoPages=0;if(practiceReview(this.trade)){const start=Date.parse(this.trade.rangeStart),end=Date.parse(this.trade.rangeEnd),margin=Math.max(frames[this.tf]*5,(end-start)*.08);this.view={start:start-margin,end:end+margin,auto:true};this.request();return}const entry=Date.parse(this.trade.date),intervals=this.groupTrades.map(tradeInterval),start=intervals.length?Math.min(...intervals.map(i=>i.start)):entry,end=intervals.length?Math.max(...intervals.map(i=>i.end)):entry;this.view={start:shiftChartTime(start,this.tf,intervals.length?-20:-65,this.src),end:shiftChartTime(end,this.tf,intervals.length?20:35,this.src),auto:true};this.request()}
maybePage(){if(!this.bars.length||!this.view||this.busy||this.closed||this.el.hidden||document.hidden)return;const gap=this.visibleGaps().find(g=>!this.gapChecks.has(g.key));let dir;if(gap)dir='gap';else if((this.view.start<shiftChartTime(this.bars[0].t,this.tf,8,this.src)||this.barIndex(this.view.start)<Math.max(8,this.rsiOn?this.rsiSettings.period:0,...this.chartIndicators.filter(s=>s.visible).map(s=>s.period-1)))&&!this.pageEnds.older)dir='older';else if(this.view.end>shiftChartTime(this.bars.at(-1).t,this.tf,-8,this.src)&&!this.pageEnds.newer)dir='newer';if(!dir)return;if(this.autoPages>=MAX_AUTO_PAGES){this.status('추가 조회를 잠시 멈췄어요 · 이전/이후 캔들 버튼으로 이어서 불러오세요');return}this.autoPages++;this.load(false,dir,gap)}
cancelWheelMotion(finish=false){
 const motion=this.wheelMotion;cancelAnimationFrame(this.wheelFrame);this.wheelFrame=null;this.wheelMotion=null;
 if(finish&&motion&&motion.view===this.view&&!this.closed){Object.assign(this.view,motion.target);this.request()}
}
wheel(e){
 e.preventDefault();this.cancelPendingTextEdit();
 if(this.closed||!this.view||!this.PW||this.drag||this.touchPoints.size)return;
 const unit=e.deltaMode===1?16:e.deltaMode===2?Math.max(120,this.H||600):1;
 const dx=finite(e.deltaX)?clamp(e.deltaX*unit,-600,600):0,dy=finite(e.deltaY)?clamp(e.deltaY*unit,-600,600):0;
 if(!dx&&!dy)return;
 const p=this.pos(e),axis=p.x>this.PW+10,kind=axis?'price':e.shiftKey||Math.abs(dx)>Math.abs(dy)?'pan':'time';
 if(axis&&(this.paneNameAt(p)!=='price'||!finite(this.lo)||!finite(this.hi)||!dy))return;
 if(this.wheelMotion&&(this.wheelMotion.view!==this.view||this.wheelMotion.kind!==kind))this.cancelWheelMotion();
 const previous=this.wheelMotion,target=copy(previous?.target||this.view),now=performance.now();
 if(kind==='price'){
  const lo=this.view.auto===false&&finite(this.view.lo)?this.view.lo:this.lo,hi=this.view.auto===false&&finite(this.view.hi)?this.view.hi:this.hi;
  const ratio=clamp((p.y-this.priceTop)/Math.max(1,this.priceBottom-this.priceTop),0,1),anchor=hi-(hi-lo)*ratio;
  const base=previous?target.hi-target.lo:hi-lo,next=clamp(base*Math.exp(clamp(dy,-240,240)*.0015),Math.max(Math.abs(anchor)*1e-7,1e-10),Math.max(Math.abs(anchor)*100,1));
  this.view.auto=false;this.view.lo=lo;this.view.hi=hi;Object.assign(target,{auto:false,lo:anchor-next*(1-ratio),hi:anchor+next*ratio});
 }else if(kind==='pan'){
  const distance=e.shiftKey?(Math.abs(dx)>Math.abs(dy)?dx:dy):dx,delta=distance/this.PW*(target.end-target.start);target.start+=delta;target.end+=delta;
 }else{
  const ratio=clamp((p.x-10)/this.PW,0,1),anchor=this.view.start+(this.view.end-this.view.start)*ratio;
  const span=clamp((target.end-target.start)*Math.exp(clamp(dy,-240,240)*.0015),frames[this.tf]*8,frames[this.tf]*3000);target.start=anchor-span*ratio;target.end=target.start+span;
 }
 this.autoPages=0;this.snapTarget=null;
 this.wheelMotion={view:this.view,target,kind,last:previous?.last??now,updated:now};
 if(!this.wheelFrame)this.wheelFrame=requestAnimationFrame(stamp=>this.stepWheelMotion(stamp));
 this.changed();
}
stepWheelMotion(stamp){
 this.wheelFrame=null;const motion=this.wheelMotion;
 if(!motion)return;
 if(this.closed||motion.view!==this.view){this.cancelWheelMotion();return}
 if(document.hidden){this.cancelWheelMotion(true);return}
 const alpha=1-Math.exp(-clamp(stamp-motion.last,1,64)/45);motion.last=stamp;
 const fields=motion.kind==='price'?['lo','hi']:['start','end'],range=motion.kind==='price'?motion.target.hi-motion.target.lo:motion.target.end-motion.target.start;
 let error=0;for(const key of fields){this.view[key]+=(motion.target[key]-this.view[key])*alpha;error=Math.max(error,Math.abs(motion.target[key]-this.view[key])/Math.max(1e-10,range))}
 if(error<.00001||stamp-motion.updated>320){Object.assign(this.view,motion.target);this.wheelMotion=null;this.changed();this.maybePage()}
 else {this.request();this.wheelFrame=requestAnimationFrame(next=>this.stepWheelMotion(next))}
}
zoom(factor,x=this.PW/2){this.cancelWheelMotion();if(!this.view)return;const v=this.view,ratio=clamp((x-10)/this.PW,0,1),span=v.end-v.start,next=clamp(span*factor,frames[this.tf]*8,frames[this.tf]*3000),t=v.start+span*ratio;v.start=t-next*ratio;v.end=v.start+next;this.request()}
scalePrice(factor){if(!this.view||!finite(this.lo))return;const center=(this.hi+this.lo)/2,range=clamp((this.hi-this.lo)*factor,Math.max(Math.abs(center)*1e-7,1e-10),Math.max(Math.abs(center)*100,1));this.view.auto=false;this.view.lo=center-range/2;this.view.hi=center+range/2;this.request()}
cancelRender(){clearTimeout(this.renderTimer);this.renderTimer=null;cancelAnimationFrame(this.raf);this.raf=null}
request(){if(this.closed||this.el?.hidden||document.hidden)return;this.workspace?.syncViewport(this);if(this.raf||this.renderTimer)return;const frame=this.touchPoints.size||this.wheelMotion?1000/60:FRAME_MS,delay=Math.max(0,frame-(performance.now()-this.lastPaint));this.renderTimer=setTimeout(()=>{this.renderTimer=null;if(this.closed||document.hidden)return;this.raf=requestAnimationFrame(stamp=>{this.raf=null;if(this.closed||document.hidden)return;this.lastPaint=stamp;this.render()})},delay)}
x(t){return 10+(t-this.view.start)/(this.view.end-this.view.start)*this.PW}
y(p){return this.priceTop+(this.hi-p)/(this.hi-this.lo)*(this.priceBottom-this.priceTop)}
point(p,pane='price'){const volume=pane==='volume'?this.volumePlot():null;return {t:this.view.start+(p.x-10)/this.PW*(this.view.end-this.view.start),p:volume?(volume.bottom-p.y)/volume.height*100:pane==='rsi'?100-(p.y-this.panes.rsi.top-24)/Math.max(1,this.panes.rsi.bottom-this.panes.rsi.top-30)*100:this.hi-(p.y-this.priceTop)/(this.priceBottom-this.priceTop)*(this.hi-this.lo)}}
pos(e){const r=this.canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
drawingPaneVisible(d){return G.pane(d)==='volume'?this.volOn&&this.volumePane&&d.volumeCoord==='relative'&&['rect','paintRect'].includes(G.kind(d)):G.pane(d)!=='rsi'||this.rsiOn}
visible(d){return !this.hideDrawings&&!d.hidden&&this.drawingPaneVisible(d)&&G.onMarket(d,this.tf,this.src)}
line(a,b,color,width=1,dash=[]){const c=this.ctx;c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.setLineDash([])}
label(text,x,y,color='#8ea0b8'){this.ctx.fillStyle=color;this.ctx.fillText(text,x,y)}
render(){
 const rect=this.box.getBoundingClientRect();this.W=Math.max(160,rect.width);this.H=Math.max(160,rect.height);const dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(MAX_CANVAS_PIXELS/(this.W*this.H)));if(this.canvas.width!==Math.round(this.W*dpr)||this.canvas.height!==Math.round(this.H*dpr)){this.canvas.width=Math.round(this.W*dpr);this.canvas.height=Math.round(this.H*dpr)}const c=this.ctx;c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#151619';c.fillRect(0,0,this.W,this.H);c.font=(this.mobileLayout?'12':'11')+'px system-ui';this.PW=this.W-(this.mobileLayout?76:100);this.layoutPanes();
 this.q('[data-act=repair-gaps]').hidden=!this.visibleGaps().length;this.q('[data-act=repair-gaps]').disabled=this.busy;this.q('[data-act=undo]').disabled=!this.history.length;this.q('[data-act=redo]').disabled=!this.future.length;for(const [act,on] of [['vol',this.volOn],['rsi',this.rsiOn],['auto',this.view?.auto!==false]])this.q('[data-act='+act+']').classList.toggle('active',on);
 if(!this.view||!this.bars.length){this.volumeBar=undefined;for(const node of this.el.querySelectorAll('[data-pane-header]'))node.hidden=true;this.q('.rv-info').textContent='';this.q('.rv-study-headers').hidden=true;this.label('차트 데이터를 불러오면 이곳에서 복기를 시작할 수 있어요',30,70);return}
 const first=this.barIndex(this.view.start),last=this.barIndex(this.view.end+1),viewBars=this.bars.slice(first,last);if(this.view.auto!==false){const vals=viewBars.length?viewBars:this.bars.slice(-100);let lo=Math.min(...vals.map(b=>b.l)),hi=Math.max(...vals.map(b=>b.h));for(const s of this.chartIndicators){if(!s.visible)continue;const series=this.studySeries.get(s.id);if(!series)continue;for(const key of s.type==='bb'?['mid','upper','lower']:['mid'])for(let i=first;i<last;i++){const value=series[key][i];if(finite(value)){lo=Math.min(lo,value);hi=Math.max(hi,value)}}}for(const m of this.groupTradeMarkers()){if(m.t>=this.view.start&&m.t<=this.view.end){lo=Math.min(lo,m.p);hi=Math.max(hi,m.p)}}const gap=Math.max((hi-lo)*.1,hi*.001,1e-8);const targetLo=lo-gap,targetHi=hi+gap,now=performance.now(),ease=finite(this.lo)&&finite(this.hi)&&now<(this.touchScaleUntil||0)&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(ease){const blend=1-Math.exp(-Math.max(8,Math.min(64,now-(this.scaleAt||now-16)))/55);this.lo+=(targetLo-this.lo)*blend;this.hi+=(targetHi-this.hi)*blend;if(Math.max(Math.abs(this.lo-targetLo),Math.abs(this.hi-targetHi))>(targetHi-targetLo)*.0005)this.request();else{this.lo=targetLo;this.hi=targetHi}}else{this.lo=targetLo;this.hi=targetHi}this.scaleAt=now;
 }else{this.lo=this.view.lo;this.hi=this.view.hi}
 if(this.mobileLayout){const labelWidth=Math.max(...[this.lo,this.hi,Number(this.trade.entry)].filter(finite).map(n=>c.measureText(this.price(n)).width));this.PW=this.W-clamp(Math.ceil(labelWidth)+28,64,112)}
 const pw=this.PW,ph=this.PH,pt=this.panes.price.top;this.placeInlineText();
 const priceTicks=clamp(Math.floor((this.priceBottom-this.priceTop)/36),2,6);
 for(let i=0;i<=priceTicks;i++){const p=this.lo+(this.hi-this.lo)*i/priceTicks,y=this.y(p);this.line({x:10,y},{x:pw+10,y},'#202c3b');this.label(this.price(p),pw+20,y+4)}
 const sampleWidth=c.measureText(compactAxisTime(this.view.start,this.tf)).width,timeTicks=clamp(Math.floor(pw/(sampleWidth+24)),1,8);let labelEnd=-Infinity;
 for(let i=0;i<=timeTicks;i++){
  const t=this.view.start+(this.view.end-this.view.start)*i/timeTicks,x=this.x(t),text=compactAxisTime(t,this.tf),width=c.measureText(text).width,left=clamp(x-width/2,10,Math.max(10,pw+10-width));
  this.line({x,y:30},{x,y:this.H-28},'#202c3b');if(left>=labelEnd+12&&left+width<=pw+11){this.label(text,left,this.H-9);labelEnd=left+width}
 }
 const volumeMode=chartVolumeUnit(this.src),volumeValues=viewBars.map(b=>volumeValue(b,this.src,volumeMode)).filter(finite),volumeMax=Math.max(0,...volumeValues),vmax=volumeMax||1;
 c.save();c.beginPath();c.rect(10,pt,pw,ph-pt);c.clip();const width=clamp(frames[this.tf]/(this.view.end-this.view.start)*pw*.72,1,40);
 for(const gap of this.visibleGaps()){
  const left=Math.max(10,this.x(gap.from)),right=Math.min(pw+10,this.x(gap.to)),width=right-left;if(width<=0)continue;
  c.fillStyle='#c89a4a0d';c.fillRect(left,pt,width,ph-pt);
  if(width>140){const label=this.gapChecks.get(gap.key)==='error'?'조회 실패 · 다시 조회 가능':this.gapChecks.has(gap.key)?'캔들 미제공 · 다시 조회 가능':'빈 구간 확인 중';this.label(label,left+8,pt+27,'#a5adba')}
 }
 if(this.groupTrades.length){const intervals=this.groupTrades.map(tradeInterval),left=this.x(Math.min(...intervals.map(i=>i.start))),right=this.x(Math.max(...intervals.map(i=>i.end)));c.fillStyle='#47c49d0c';c.fillRect(left,pt,Math.max(1,right-left),ph-pt)}
 for(const b of viewBars){const x=this.x(b.t),color=b.c>=b.o?'#43c9a4':'#ec6a79';if(this.volOn&&!this.volumePane&&volumeValue(b,this.src,volumeMode)!==null){c.globalAlpha=.23;c.fillStyle=color;const h=volumeValue(b,this.src,volumeMode)/vmax*(ph-pt-12)*.2;c.fillRect(x-width/2,ph-h,width,h);c.globalAlpha=1}this.line({x,y:this.y(b.h)},{x,y:this.y(b.l)},color);c.fillStyle=color;c.fillRect(x-width/2,Math.min(this.y(b.o),this.y(b.c)),width,Math.max(1,Math.abs(this.y(b.o)-this.y(b.c))))}
 this.drawStudies(first,last);
 const tradeMarks=new Map();
 const markKinds=practiceReview(this.trade)?[['entry','가상 진입','#edbe60'],['stop','가상 손절','#eb7182'],['target','가상 목표','#4ecba9']]:[['entry','진입','#edbe60'],['stop','손절','#eb7182'],['exit','청산','#4ecba9']];
 for(const [key,title,col] of markKinds){const price=Number(this.trade[key]);if(!finite(price)||price<=0)continue;const mark=tradeMarks.get(price);if(mark)mark.title+=' · '+title;else tradeMarks.set(price,{title,col})}
 for(const [price,{title,col}] of tradeMarks){const y=this.y(price);this.line({x:10,y},{x:pw+10,y},col,1,[5,5]);this.label(title+' '+this.price(price),15,y-5,col)}
 if(practiceReview(this.trade))this.drawPracticeRange();else{const entryX=this.x(Date.parse(this.trade.date));this.line({x:entryX,y:pt+2},{x:entryX,y:ph},'#e2b65f',1,[3,5]);this.label('진입 시점',entryX+5,ph-8,'#e2b65f')}
 this.drawGroupTrades();this.drawPaneObjects('price');c.restore();
 for(const name of this.visiblePanes.slice(1)){const y=this.panes[name].top;this.line({x:10,y},{x:pw+10,y},'#546278',1)}
 const dash=value=>value==='dashed'?[6,4]:value==='dotted'?[2,4]:[];
 if(this.volOn&&this.volumePane){
  const pane=this.panes.volume,{top,bottom,height}=this.volumePlot();c.save();c.beginPath();c.rect(10,top,pw,height);c.clip();
  for(const b of viewBars){const value=volumeValue(b,this.src,volumeMode);if(value===null)continue;c.fillStyle=b.c>=b.o?'#43c9a4':'#ec6a79';const h=value/vmax*height;c.globalAlpha=.65;c.fillRect(this.x(b.t)-width/2,bottom-h,width,h)}this.drawPaneObjects('volume');c.restore();let labelY=-Infinity;
  if(!volumeValues.length)this.label('—',pw+20,bottom+4);
  else for(const fraction of volumeMax>0?[1,.5,0]:[0]){const v=volumeMax*fraction,y=bottom-fraction*height;if(y-labelY>=14){this.label(compactVolume(v),pw+20,y+4);labelY=y}}
  this.label(candleVolume(null,this.src,this.trade.symbol,volumeMode).unit,pw+20,pane.top+17);
 }

 if(this.rsiOn){const pane=this.panes.rsi,ry=v=>this.rsiY(v),settings=this.rsiSettings;
  let levelLabelY=-Infinity;for(const level of settings.levels.filter(l=>l.enabled).sort((a,b)=>b.value-a.value)){this.line({x:10,y:ry(level.value)},{x:pw+10,y:ry(level.value)},level.color,level.width,dash(level.dash));if(settings.showLabels&&ry(level.value)-levelLabelY>=14){this.label(''+level.value,pw+20,ry(level.value)+4,level.color);levelLabelY=ry(level.value)}}
  c.save();c.beginPath();c.rect(10,pane.top+20,pw,pane.bottom-pane.top-22);c.clip();let prev=null;
  for(let i=Math.max(0,first-1);i<last;i++){const b=this.bars[i];if(!finite(this.rsi[i])){prev=null;continue}const p={x:this.x(b.t),y:ry(this.rsi[i])};if(prev)this.line(prev,p,settings.color,settings.width,dash(settings.dash));prev=p}this.drawPaneObjects('rsi');c.restore();
 }
 if(this.mouse&&this.mouse.x<pw+10){const p=this.mouse;this.line({x:p.x,y:28},{x:p.x,y:this.H-28},'#8ca0bc',1,[3,4]);this.line({x:10,y:p.y},{x:pw+10,y:p.y},'#8ca0bc',1,[3,4]);const pane=this.paneAt(p);if(pane&&pane!=='volume')this.label(pane==='rsi'?'RSI '+clamp(this.point(p,'rsi').p,0,100).toFixed(2):this.price(this.point(p).p),pw+20,p.y-3,'#e4ecf7');this.showCandleInfo(this.point(p).t)}else if(!this.capturingSnapshot&&finite(this.linkedCursorTime)){const x=this.x(this.linkedCursorTime);if(x>=10&&x<=pw+10)this.line({x,y:28},{x,y:this.H-28},'#8ca0bc',1,[3,4]);this.showCandleInfo(this.linkedCursorTime)}else this.showCandleInfo(null);
 this.drawPriceLabels();this.updatePointerCursor();
}
drawPracticeRange(){
 if(!practiceReview(this.trade)||!this.view)return;const c=this.ctx,top=this.priceTop,bottom=this.priceBottom,pick=this.workspace?.practicePick;
 const preview=pick?.pane===this&&pick.kind==='range'&&(pick.down||pick.stage===1),a=preview?(pick.start??pick.down.time):Date.parse(this.trade.rangeStart),b=preview?(pick.preview??a):Date.parse(this.trade.rangeEnd),start=Math.min(a,b),end=Math.max(a,b),left=this.x(start),right=this.x(end);
 c.fillStyle=preview?'#7fafff20':'#5b8ce310';c.fillRect(Math.max(10,left),top,Math.max(0,Math.min(this.PW+10,right)-Math.max(10,left)),bottom-top);
 const color=preview?'#9bbcff':'#7399cf';for(const [x,label,align] of [[left,preview?'시작 선택':'복기 시작',false],[right,preview?'끝 선택':'복기 끝',true]]){if(x<10||x>this.PW+10)continue;this.line({x,y:top},{x,y:bottom},color,1,[4,4]);const width=c.measureText(label).width+10,labelX=clamp(align?x-width-3:x+3,12,Math.max(12,this.PW-width));c.fillStyle='#1e2c41';c.fillRect(labelX,bottom-20,width,18);this.label(label,labelX+5,bottom-7,color)}
 const entry=Date.parse(this.trade.entryDate);if(this.trade.entryDate&&finite(entry)){const x=this.x(entry);this.line({x,y:top},{x,y:bottom-24},'#e2b65f',1,[2,5]);if(x>=10&&x<=this.PW+10)this.label('가상 진입 시점',clamp(x+5,12,Math.max(12,this.PW-83)),bottom-28,'#e2b65f')}
}
groupTradeMarkers(){
 return this.groupTrades.flatMap((t,i)=>{
  const markers=[],entry=Date.parse(t.date),exit=Date.parse(t.exitDate),long=t.dir!=='short';
  if(finite(entry)&&Number(t.entry)>0)markers.push({id:t.id,n:i+1,t:entry,p:Number(t.entry),buy:long,kind:'진입'});
  if(finite(exit)&&exit>=entry&&Number(t.exit)>0)markers.push({id:t.id,n:i+1,t:exit,p:Number(t.exit),buy:!long,kind:'청산'});
  return markers;
 });
}
drawGroupTrades(){
 const c=this.ctx,placed=[];this.groupMarkerHits=[];
 for(const m of this.groupTradeMarkers()){
  if(m.t<this.view.start||m.t>this.view.end)continue;
  const x=this.x(m.t),priceY=this.y(m.p),width=30,height=17,color=m.buy?'#62dcab':'#f3889d';let y=priceY+(m.buy?12:-29);
  for(let attempt=0;attempt<12&&placed.some(p=>Math.abs(p.x-x)<width+3&&Math.abs(p.y-y)<height+3);attempt++)y+=m.buy?20:-20;
  y=clamp(y,this.panes.price.top+20,this.PH-height-8);placed.push({x,y});this.line({x,y:priceY},{x,y:y+height/2},color,1,[2,3]);
  c.fillStyle=m.id===this.id?color:'#243746';c.fillRect(x-width/2,y,width,height);c.strokeStyle=color;c.lineWidth=m.id===this.id?2:1;c.strokeRect(x-width/2,y,width,height);c.font='bold 10px system-ui';this.label((m.buy?'B':'S')+m.n,x-width/2+4,y+12,m.id===this.id?'#10231d':color);
  this.groupMarkerHits.push({...m,x:x-width/2,y,width,height});
 }
 c.font=(this.mobileLayout?'12':'11')+'px system-ui';
 const hit=this.mouse&&this.groupMarkerHits.find(m=>this.mouse.x>=m.x&&this.mouse.x<=m.x+m.width&&this.mouse.y>=m.y&&this.mouse.y<=m.y+m.height);
 if(hit){const label='#'+hit.n+' '+hit.kind+' · '+(hit.buy?'매수':'매도')+' '+this.price(hit.p)+' · '+hoverTimeFormat.format(new Date(hit.t)),width=c.measureText(label).width+16,x=clamp(hit.x,12,Math.max(12,this.PW-width));c.fillStyle='#1d2c3f';c.fillRect(x,hit.y+21,width,23);this.label(label,x+8,hit.y+37,'#eef6ff')}
}
drawPriceLabels(){
 const c=this.ctx;
 for(const [index,source] of this.drawings.entries()){
  const d=index===this.selected&&this.propertyPreview?this.propertyPreview:source,pane=G.pane(d);
  if(!hasPriceLabel(G.kind(d))||d.showPriceLabel===false||!this.visible(d)||!G.point(d.a)||(pane==='rsi'&&!this.rsiOn))continue;
  const t=this.transform(pane),y=t.y(d.a.p);if(y<t.bounds.top||y>t.bounds.bottom)continue;
  c.save();c.fillStyle='#252a33';c.fillRect(this.PW+11,y-8,this.W-this.PW-11,17);
  c.font='11px system-ui';this.label(pane==='rsi'?d.a.p.toFixed(2):this.price(d.a.p),this.PW+17,y+4,d.color||'#ffffff');c.restore();
 }
}
drawPaneObjects(pane){
 this.drawings.forEach((d,i)=>{const drawing=i===this.selected&&this.propertyPreview?this.propertyPreview:d;if(G.pane(drawing)===pane&&this.visible(drawing)&&this.inlineText?.index!==i)this.drawObject(drawing,i===this.selected)});const preview=this.preview();if(preview&&G.pane(preview)===pane&&!this.hideDrawings&&!this.inlineText)this.drawObject(preview,false);if(this.snapTarget?.pane===pane){const target=this.snapTarget.point,transform=this.transform(pane),c=this.ctx;c.strokeStyle='#5ce0bf';c.lineWidth=2;c.beginPath();c.arc(transform.x(target.t),transform.y(target.p),6,0,Math.PI*2);c.stroke()}
}
price(n){return priceFormats[Math.abs(n)<1?2:Math.abs(n)<100?1:0].format(n)}
drawObject(d,selected){
 const c=this.ctx,col=d.color||'#f5c76b',shape=G.geometry(d,this.transform(G.pane(d))),dash=d.dash==='dotted'?[2,4]:d.dash==='dashed'?[8,5]:[];
 const opacity=finite(d.opacity)?clamp(d.opacity,0,1):1;c.save();c.fillStyle=col;
 if((d.fill??.08)>0)shape.polygons.forEach((points,i)=>{const style=shape.polygonStyles?.[i];c.globalAlpha=clamp(d.fill??.08,0,.4)*opacity*(style?.opacity??1);c.fillStyle=style?.color||col;c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fill()});c.globalAlpha=opacity;
 if(d.caption){
  const first=shape.segments[0],t=this.transform(G.pane(d)),anchor=first?{x:(first.a.x+first.b.x)/2,y:(first.a.y+first.b.y)/2}:{x:t.x(d.a.t),y:t.y(d.a.p)};
  const size=d.fontSize||14,lines=String(d.caption).split(/\r?\n/);
  lines.forEach((text,i)=>shape.labels.push({text,x:anchor.x,y:anchor.y-5-(lines.length-1-i)*size*1.25,align:'center',color:d.labelColor||col,fontSize:size}));
 }
 const gaps=new Map();for(const label of shape.labels)if(finite(label.level)&&label.baseline==='middle'&&label.text){c.font=(label.fontSize||12)+'px system-ui';const size=c.measureText(label.text).width,left=label.x-(label.align==='right'?size:label.align==='center'?size/2:0);if(!gaps.has(label.level))gaps.set(label.level,[]);gaps.get(label.level).push([left-4,left+size+4])}
 for(const segment of shape.segments){c.globalAlpha=opacity*clamp(segment.opacity??1,0,1);const stroke=(a,b)=>this.line(a,b,segment.color||col,(segment.width??(d.width||1.5))+(selected?1:0),segment.dash||dash),holes=gaps.get(segment.fibLevel);if(holes){let x=segment.a.x;for(const [left,right] of holes.sort((a,b)=>a[0]-b[0])){if(right<=x||left>=segment.b.x)continue;if(left>x)stroke({x,y:segment.a.y},{x:Math.min(left,segment.b.x),y:segment.a.y});x=Math.max(x,right)}if(x<segment.b.x)stroke({x,y:segment.a.y},segment.b)}else stroke(segment.a,segment.b)}
 for(const label of shape.labels){c.save();c.globalAlpha=opacity*clamp(label.opacity??1,0,1);c.font=label.large?(d.fontSize||14)+'px system-ui':(label.fontSize||11)+'px system-ui';c.textAlign=label.align||'left';c.textBaseline=label.baseline||'alphabetic';if(label.large)String(label.text).split(/\r?\n/).forEach((text,i)=>this.label(text,label.x,label.y+i*(d.fontSize||14)*1.35,d.labelColor||col));else this.label(label.text,label.x,label.y,label.color||col);c.restore()}c.globalAlpha=opacity;
 if(shape.image?.data&&/^data:image\/(png|jpeg|webp);base64,/.test(shape.image.data)&&shape.image.data.length<3000000){this.imageCache??=new Map();let img=this.imageCache.get(shape.image.data);if(!img){img=new Image();img.onload=()=>this.request();img.src=shape.image.data;this.imageCache.set(shape.image.data,img)}if(img.complete&&img.naturalWidth)this.ctx.drawImage(img,shape.image.left,shape.image.top,shape.image.width,shape.image.height)}
 if(shape.textBox){
  const box=shape.textBox,size=d.fontSize||16,inner=Math.max(1,box.width-12);c.font=size+'px system-ui';c.textBaseline='alphabetic';c.textAlign='center';
  const cached=this.textLayout(d,box.width),{ascent,descent,lineHeight}=cached,innerHeight=Math.max(0,box.height-12),count=innerHeight+1e-6<ascent+descent?0:1+Math.floor((innerHeight-ascent-descent+1e-6)/lineHeight),lines=cached.lines.slice(0,count);
  if(lines.length&&cached.lines.length>count){let last=lines.at(-1);while(last&&c.measureText(last+'…').width>inner)last=Array.from(last).slice(0,-1).join('');lines[lines.length-1]=last+'…'}
  const contentHeight=lines.length?(lines.length-1)*lineHeight+ascent+descent:0,firstY=box.top+6+Math.max(0,(innerHeight-contentHeight)/2)+ascent;
  c.save();c.beginPath();c.rect(box.left+6,box.top+6,Math.max(0,box.width-12),innerHeight);c.clip();lines.forEach((text,i)=>this.label(text,box.left+box.width/2,firstY+i*lineHeight,d.labelColor||col));c.restore();
  if(selected&&d.boxBorder===false){this.line({x:box.left,y:box.top},{x:box.left+box.width,y:box.top},col,1,[4,4]);this.line({x:box.left+box.width,y:box.top},{x:box.left+box.width,y:box.top+box.height},col,1,[4,4]);this.line({x:box.left+box.width,y:box.top+box.height},{x:box.left,y:box.top+box.height},col,1,[4,4]);this.line({x:box.left,y:box.top+box.height},{x:box.left,y:box.top},col,1,[4,4])}
 }
 if(selected&&shape.circleBox){const b=shape.circleBox;for(const [a,z] of [[{x:b.left,y:b.top},{x:b.left+b.width,y:b.top}],[{x:b.left+b.width,y:b.top},{x:b.left+b.width,y:b.top+b.height}],[{x:b.left+b.width,y:b.top+b.height},{x:b.left,y:b.top+b.height}],[{x:b.left,y:b.top+b.height},{x:b.left,y:b.top}]])this.line(a,z,col,1,[3,4])}
 if(selected){c.globalAlpha=1;c.fillStyle=this.isLocked(d)?'#f27887':'#eaf3ff';for(const handle of shape.handles){c.fillRect(handle.x-4,handle.y-4,8,8);c.strokeStyle='#101722';c.lineWidth=1;c.strokeRect(handle.x-4,handle.y-4,8,8)}}
 c.restore();
}
hit(p){if(this.hideDrawings)return -1;const pane=this.paneAt(p);if(!pane)return -1;const selected=this.drawings[this.selected];if(selected&&G.pane(selected)===pane&&this.visible(selected)&&G.handleAt(G.geometry(selected,this.transform(pane)),p))return this.selected;for(let i=this.drawings.length-1;i>=0;i--)if(G.pane(this.drawings[i])===pane&&this.visible(this.drawings[i])&&G.hit(this.drawings[i],p,this.transform(pane)))return i;return -1}
async down(e){
 if(!this.finishInlineText(true,{focus:false}))return;
 if(!this.view||!this.bars.length||!this.PW||e.button>0)return;
 this.autoPages=0;this.canvas.focus();this.hideMenu();const p=this.pos(e);this.mouse=p;this.canvas.setPointerCapture(e.pointerId);
 if(p.x>this.PW+10){if(this.paneNameAt(p)==='price')this.drag={kind:'price',p,lo:this.lo,hi:this.hi};return}
 if(p.y>this.H-28){this.drag={kind:'time',p,view:copy(this.view)};return}
 const boundary=this.paneBoundaryAt(p);if(boundary&&this.tool==='select'){this.drag={kind:'split',...boundary,top:this.panes[boundary.before].top,bottom:this.panes[boundary.after].bottom,sizes:Object.fromEntries(this.visiblePanes.map(n=>[n,(this.panes[n].bottom-this.panes[n].top)/(this.H-56)]))};return}
 const pane=this.paneAt(p);if(!pane||p.x<10)return;this.pointerPane=pane;
 if(!this.canDrawOnPane(pane)){this.snapTarget=null;this.previewPoint=null;this.status('거래량 영역에는 사각형 또는 사각형 표시를 그릴 수 있어요.');return}
 if(this.pickingStop){if(pane==='price')this.openStopDialog(Number(this.point(p).p.toPrecision(12)));return}
 if(this.pending.length&&this.pendingPane!==pane){this.status('진행 중인 작도는 같은 영역에 이어 그리세요 · Esc 취소',true);return}
 if(this.tool==='image'&&!this.pendingImage){this.status('이미지 파일을 먼저 선택하세요',true);return}
 if(this.tool==='eraser'){const index=this.hit(p);if(index>=0&&!this.isLocked(this.drawings[index])){this.checkpoint();this.drawings.splice(index,1);this.selected=-1;this.changed();this.refreshOptions()}return}
 if(['brush','highlighter'].includes(this.tool)){const start=this.point(p,pane);if(pane==='rsi')start.p=clamp(start.p,0,100);this.brushDraft=[start];this.drag={kind:'brush',p,pane};this.request();return}
 if(['circle','paintRect'].includes(this.tool)){
  this.markerDraft=null;this.previewPoint=null;this.snapTarget=null;
  this.drag={kind:'paint-marker',tool:this.tool,p,pane};this.request();return;
 }
 if(this.tool==='text'){this.textDraft=this.newDrawing('text',this.textBoxPoints(p,p,pane),'text',pane);this.drag={kind:'text-box',p,pane};this.request();return}
 if(this.tool!=='select'){
  const pt=this.chartPoint(p,e,pane),tool=this.tool;this.previewPoint=pt;this.pendingPane=pane;
  if(G.required(tool)===1){this.commit(this.newDrawing(tool,[pt]));return}
  if(this.pending.length===1&&((tool==='channel'&&pt.t===this.pending[0].t)||(['fib','fibExtension'].includes(tool)&&pt.p===this.pending[0].p))){this.status('두 번째 기준점은 첫 점과 다른 '+(tool==='channel'?'시간':'가격')+'에 놓아 주세요',true);return}
  if(this.pending.length&&pt.t===this.pending.at(-1).t&&pt.p===this.pending.at(-1).p)return;
  if(this.pending.length>=500){this.status('최대 500개 점 · Enter로 완료하세요',true);return}this.pending.push(pt);if(this.pending.length===G.required(tool))this.commit(this.newDrawing(tool,this.pending));else {this.refreshOptions();this.request()}return;
 }
 const previouslySelected=this.drawings[this.selected];this.selected=this.hit(p);this.snapTarget=null;this.quickTarget=null;if(this.selected<0)this.lastDrawingTap=null;
 if(this.selected>=0){const d=this.drawings[this.selected];this.closeProperties({focus:false});this.refreshOptions();
  const shape=G.geometry(d,this.transform(pane)),grip=G.handleAt(shape,p),handle=grip?.name||null;
  this.drag={kind:'drawing',p,pane,point:this.point(p,pane),original:copy(d),handle,resize:!!grip?.resize,box:shape.textBox||shape.markerBox||shape.circleBox||shape.rectBox,editText:previouslySelected===d&&G.kind(d)==='text'&&!handle,locked:this.isLocked(d),checkpointed:false};this.canvas.style.cursor=grip?.cursor||(handle?'move':'grabbing');
 }else this.drag={kind:'pan',p,pane,view:copy(this.view),lo:this.lo,hi:this.hi};
 this.refreshOptions();this.request();
}
move(e){
 const p=this.pos(e);this.mouse=p;const d=this.drag;
 if(d){
  if(d.kind==='paint-marker'){this.sizePaintMarker(p);this.request();return}
  if(d.kind==='text-box'){this.textDraft=this.newDrawing('text',this.textBoxPoints(d.p,p,d.pane),'text',d.pane);this.request();return}
  if(d.kind==='brush'){const pt=this.point(p,d.pane),last=this.brushDraft.at(-1),transform=this.transform(d.pane);if(d.pane==='rsi')pt.p=clamp(pt.p,0,100);if(Math.hypot(transform.x(pt.t)-transform.x(last.t),transform.y(pt.p)-transform.y(last.p))>=2){if(this.brushDraft.length>=2000)this.brushDraft=this.brushDraft.filter((_,i)=>i%2===0);this.brushDraft.push(pt)}this.request();return}
  if(d.kind==='price'){const f=Math.exp(clamp((p.y-d.p.y)*.009,-12,12)),center=(d.hi+d.lo)/2,half=(d.hi-d.lo)/2*f;this.view.auto=false;this.view.lo=center-half;this.view.hi=center+half}
  else if(d.kind==='time'){this.view=copy(d.view);this.zoom(Math.exp(clamp((p.x-d.p.x)*.008,-12,12)),this.PW/2)}
  else if(d.kind==='split')this.resizePaneBoundary(d,p);
  else if(d.kind==='pan'){const dt=(p.x-d.p.x)/this.PW*(d.view.end-d.view.start);this.view.start=d.view.start-dt;this.view.end=d.view.end-dt;if(d.pane==='price'&&d.view.auto===false){const dp=(p.y-d.p.y)/(this.priceBottom-this.priceTop)*(d.hi-d.lo);this.view.lo=d.lo+dp;this.view.hi=d.hi+dp}}
  else if(d.kind==='drawing'){
   if(!d.checkpointed){if(Math.hypot(p.x-d.p.x,p.y-d.p.y)<3)return;if(!d.locked)this.checkpoint();d.checkpointed=true}if(d.locked)return;
   const obj=this.drawings[this.selected];if(!obj)return;
   if(d.resize&&G.kind(obj)==='text'){this.setTextRect(obj,G.resizeBox(d.box,d.handle,p,this.textBounds(d.pane),60,this.minimumTextHeight(obj)))}
   else if(d.resize&&G.kind(obj)==='rect'){
    const T=this.transform(d.pane),snap=this.chartPoint(p,e,d.pane),bounded=['rsi','volume'].includes(d.pane),next=G.resizeBox(d.box,d.handle,{x:T.x(snap.t),y:T.y(snap.p)},{left:-Infinity,right:Infinity,top:bounded?T.y(100):-Infinity,bottom:bounded?T.y(0):Infinity},6,6);
    const original=d.original,left=original.a.t<=original.b.t?'a':'b',right=left==='a'?'b':'a',top=T.y(original.a.p)<=T.y(original.b.p)?'a':'b',bottom=top==='a'?'b':'a';
    obj.a={...original.a};obj.b={...original.b};
    if(d.handle.includes('w'))obj[left].t=this.point({x:next.left,y:p.y},d.pane).t;
    if(d.handle.includes('e'))obj[right].t=this.point({x:next.left+next.width,y:p.y},d.pane).t;
    if(d.handle.includes('n'))obj[top].p=this.point({x:p.x,y:next.top},d.pane).p;
    if(d.handle.includes('s'))obj[bottom].p=this.point({x:p.x,y:next.top+next.height},d.pane).p;
   }
   else if(d.resize&&['circle','paintRect'].includes(G.kind(obj))){
    const box=d.box,right=box.left+box.width,bottom=box.top+box.height,limit=4096,volume=d.pane==='volume'?this.volumePlot():null,bounds={left:right-limit,right:box.left+limit,top:volume?volume.top:bottom-limit,bottom:volume?volume.bottom:box.top+limit},next=G.resizeBox(box,d.handle,p,bounds,6,6);
    obj.markerWidth=/[ew]/.test(d.handle)?Math.round(next.width*100)/100:box.width;obj.markerHeight=/[ns]/.test(d.handle)?Math.round(next.height*100)/100:box.height;if(G.kind(obj)==='circle')obj.markerSize=Math.max(obj.markerWidth,obj.markerHeight);if(d.handle.includes('w'))next.left=right-obj.markerWidth;if(d.handle.includes('n'))next.top=bottom-obj.markerHeight;obj.a=this.point({x:next.left+obj.markerWidth/2,y:next.top+obj.markerHeight/2},d.pane);if(['rsi','volume'].includes(d.pane))obj.a.p=clamp(obj.a.p,0,100);obj.b={...obj.a};
   }
   else if(d.handle){const next=['text','circle','paintRect'].includes(G.kind(obj))?this.point(p,d.pane):this.chartPoint(p,e,d.pane);if(d.pane==='rsi')next.p=clamp(next.p,0,100);if(G.kind(obj)!=='channel'||!['a','b'].includes(d.handle)||next.t!==obj[d.handle==='a'?'b':'a'].t){if(d.handle.startsWith('point')){obj.points[Number(d.handle.slice(5))]=next;obj.a={...obj.points[0]};obj.b={...obj.points.at(-1)}}else obj[d.handle]=next}}
   else {const pt=this.point(p,d.pane),raw={t:d.original.a.t+pt.t-d.point.t,p:d.original.a.p+pt.p-d.point.p},anchor=['text','circle','paintRect'].includes(G.kind(obj))?raw:this.snapped(raw,e,d.pane),dt=anchor.t-d.original.a.t;let dp=anchor.p-d.original.a.p;
    if(['rsi','volume'].includes(d.pane)){const points=Array.isArray(d.original.points)?d.original.points:(G.anchors||['a','b','c']).flatMap(name=>G.point(d.original[name])?[d.original[name]]:[]);dp=clamp(dp,-Math.min(...points.map(p=>p.p)),100-Math.max(...points.map(p=>p.p)))}
    for(const name of (G.anchors||['a','b','c']))if(d.original[name])obj[name]={t:d.original[name].t+dt,p:d.original[name].p+dp};
    if(Array.isArray(d.original.points))obj.points=d.original.points.map(point=>({t:point.t+dt,p:point.p+dp}));
   }
  }
  this.changed();
 }else if(!['select','eraser','brush','text','circle','paintRect'].includes(this.tool)&&p.x>=10&&p.x<=this.PW+10&&this.paneAt(p)&&this.canDrawOnPane(this.paneAt(p))&&(!this.pending.length||this.pendingPane===this.paneAt(p))){this.pointerPane=this.paneAt(p);this.previewPoint=this.chartPoint(p,e,this.pointerPane)}else {this.snapTarget=null;this.previewPoint=null}
 this.request();
}
async up(e){
 if(!this.drag)return;const drag=this.drag,kind=drag.kind;if(kind==='paint-marker')this.sizePaintMarker(this.pos(e));this.drag=null;
 if(kind==='text-box'){
  const draft=this.newDrawing('text',this.textBoxPoints(drag.p,this.pos(e),drag.pane),'text',drag.pane);this.textDraft=null;this.request();
  if(e?.pointerId!=null&&this.canvas.hasPointerCapture?.(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
  this.beginInlineText(draft,-1,{autoSize:Math.hypot(this.pos(e).x-drag.p.x,this.pos(e).y-drag.p.y)<6});return;
 }
 if(kind==='paint-marker'){const marker=this.markerDraft;this.markerDraft=null;if(marker)this.commit(marker)}
 else if(kind==='brush'){if(this.brushDraft?.length>1)this.commit(this.newDrawing(this.tool,this.brushDraft,this.tool,drag.pane));else this.brushDraft=null}
 else if(kind==='drawing'&&drag.resize&&drag.checkpointed&&['circle','paintRect'].includes(G.kind(this.drawings[this.selected])))this.rememberToolStyle(this.drawings[this.selected]);
 this.maybePage();this.request();
 if(e?.pointerId!=null&&this.canvas.hasPointerCapture?.(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
 if(kind==='drawing'&&!drag.checkpointed){
  const p=this.pos(e),drawing=this.drawings[this.selected];
  if(!drawing||Math.hypot(p.x-drag.p.x,p.y-drag.p.y)>5)return;
  const time=performance.now(),last=this.lastDrawingTap;
  if(e.pointerType==='touch'&&last?.touch&&last.drawing===drawing&&time-last.time<380&&Math.hypot(last.p.x-p.x,last.p.y-p.y)<18){this.openDrawingDetails(this.selected);return}
  this.lastDrawingTap={drawing,p,time,touch:e.pointerType==='touch'};
  this.showQuickBar(drawing,p);
  if(drag.editText&&!drag.locked)this.scheduleTextEdit(drawing);
 }else this.lastDrawingTap=null;
}
key(e){
 if(this.workspace&&(this.workspace.selectedPane!==this||this.el.hidden))return;
 this.cancelPendingTextEdit();
 if(e.key==='Escape'&&this.workspace?.practicePick){e.preventDefault();this.workspace.cancelPracticePick();return}
 if(e.key==='Escape'&&!this.q('[data-color-palette]').hidden){e.preventDefault();this.hideColorPalette();this.paletteButton?.focus();return}
 if(['TEXTAREA','INPUT','SELECT'].includes(e.target.tagName)||document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'&&this.pickingStop){e.preventDefault();this.cancelStopPick();return}
 const key=e.key.toLowerCase();if(key==='enter'&&['path','polyline'].includes(this.tool)&&this.pending.length>=2){e.preventDefault();this.commit(this.newDrawing(this.tool,this.pending));return}
 if(key==='escape'){this.pending=[];this.brushDraft=null;this.textDraft=null;this.markerDraft=null;this.drag=null;this.selected=-1;this.setTool('select');return}
 if(!e.ctrlKey&&!e.metaKey&&key==='v')this.setTool('select');
 if(!e.ctrlKey&&!e.metaKey&&key==='m'){e.preventDefault();this.action('magnet')}
 if(e.altKey&&['t','h','f'].includes(key)){e.preventDefault();this.setTool({t:'line',h:'horizontal',f:'fib'}[key])}
 if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();this.action(e.shiftKey?'redo':'undo')}
 if(key==='delete'||key==='backspace'){e.preventDefault();this.action('delete')}
}
action(a){
 this.cancelPendingTextEdit();
 if(this.savingShot)return;
 if(!this.finishInlineText(true,{focus:false}))return;
 this.autoPages=0;if(!['color-close','color-hex'].includes(a))this.liveEdit=null;
 if(a==='indicator-picker'){this.openStudyPicker();return}
 if(a==='study-picker-close'){this.closeStudyPicker();return}
 if(a==='study-cancel'){this.closeStudySettings();return}
 if(a==='rsi-settings'){this.closeStudyPicker(false);this.openRsiSettings();return}
 if(a==='rsi-cancel'){this.closeRsiSettings();return}
 if(a==='rsi-defaults'){this.fillRsiSettings();this.q('[data-rsi-error]').textContent='';return}
 if(a==='rsi-add-level'){this.addRsiLevel();return}
 if(a==='volume-info'){this.closeStudyPicker(false);this.openVolumeInfo();return}
 if(a==='volume-close'){this.closeVolumeInfo();return}
 if(a==='volume-overlay'){this.clearVolumeInteraction();this.volumePane=false;this.paneSizes={};this.changed();this.refreshOptions();return}
 if(a==='color-close'){this.hideColorPalette();this.paletteButton?.focus();return}
 if(a==='color-hex'){this.chooseColor(this.q('[data-palette-hex]').value);return}
 if(a==='mobile-settings'){this.setMobileSettings(!this.settingsOpen);return}
 if(a==='mobile-tools'){this.toolsOpen=!this.toolsOpen;this.el.classList.toggle('rv-tools-open',this.toolsOpen);this.q('[data-act=mobile-tools]').setAttribute('aria-expanded',String(this.toolsOpen));this.setMobileSettings(false);this.hideMenu();this.request();return}
 if(a==='chart-focus'){const on=!this.chartFocus;this.setChartFocus(on);if(on)void this.enterFullscreen();else this.leaveFullscreen();return}
 if(a==='landscape')return this.toggleLandscape();
 if(a==='close')return this.saveScreenshot(true);
 if(a==='close-only'){this.close();return}
 if(a==='snapshot')return this.saveScreenshot();
 if(a==='properties'){this.showProperties();return}
 if(a==='text-fit'){this.fitSelectedText();return}
 if(a==='properties-close'){this.closeProperties();return}
 if(a==='notes'){const show=this.q('.rv-note').hidden;this.setMobileSettings(false);this.setNotesVisible(show);this.recoverFocus(this.mobileLayout?this.q('[data-act=mobile-settings]'):this.q('[data-act=notes]'));return}
 if(a==='set-stop'){this.openStopDialog();return}
 if(a==='stop-cancel'){this.closeStopDialog();return}
 if(a==='stop-use-exit'){this.q('[data-stop-price]').value=Number(this.trade.exit)>0?this.trade.exit:'';this.validateStopInput();return}
 if(a==='stop-clear'){this.q('[data-stop-price]').value='';this.validateStopInput();return}
 if(a==='stop-pick'){this.pickStop();return}
 if(a==='stop-pick-cancel'){this.cancelStopPick();return}
 if(a==='repair-gaps'){this.gapChecks.clear();this.pageEnds={};const gap=this.visibleGaps()[0];this.load(!gap,'gap',gap);return}
 if(a==='older'||a==='newer'){this.pageEnds[a]=false;this.load(false,a);return}
 if(a==='fib-levels'){this.editFibLevels();return}
 if(a==='extend-left'||a==='extend-right'){this.toggleExtend(a==='extend-left'?'left':'right');return}
 if(a==='mark-entry'){this.markEntry();return}
 if(a==='home')this.home();if(a==='auto'&&this.view)this.view.auto=true;
 if(a==='in'||a==='out'){this.zoom(a==='in'?.75:1.35);this.maybePage()}
 if(a==='rsi'){this.rsiOn=!this.rsiOn;this.pending=[];this.pendingPane=null;this.previewPoint=null;this.brushDraft=null;this.drag=null;this.snapTarget=null;if(!this.rsiOn&&G.pane(this.drawings[this.selected])==='rsi')this.selected=-1}if(a==='vol'){this.volOn=!this.volOn;if(!this.volOn)this.clearVolumeInteraction()}if(a==='ma'){const on=!this.maOn;if(!this.chartIndicators.some(s=>s.type==='ma')){const space=12-this.chartIndicators.length;if(!space){this.status('지표는 최대 12개까지 추가할 수 있어요. 지표 메뉴에서 사용하지 않는 지표를 삭제하세요.',true);return}this.chartIndicators.push(...normalizeChartIndicators(undefined,true).slice(0,space))}this.chartIndicators.forEach(s=>{if(s.type==='ma')s.visible=on});this.syncStudyState()}
 if(a==='magnet'){this.magnet={off:'weak',weak:'strong',strong:'off'}[this.magnet];localStorage.setItem('coinReviewMagnet',this.magnet)}
 if(a==='keep')this.keepDrawing=!this.keepDrawing;if(a==='hide')this.hideDrawings=!this.hideDrawings;if(a==='lock-all')this.lockAll=!this.lockAll;
 const selected=this.drawings[this.selected];
 if(a==='fill'&&selected&&!this.isLocked(selected)){this.checkpoint();selected.fill=(selected.fill??.08)>0?0:.08;this.rememberToolStyle(selected)}
 if(a==='fib-reverse'&&selected&&!this.isLocked(selected)){this.checkpoint();selected.reverse=!selected.reverse;this.rememberToolStyle(selected)}
 if(a==='delete'&&selected&&!this.isLocked(selected)){this.checkpoint();this.drawings.splice(this.selected,1);this.selected=-1}
 if(a==='lock'&&selected&&!this.lockAll){this.checkpoint();selected.locked=!selected.locked}
 if(a==='clear'&&!this.lockAll){this.checkpoint();this.drawings=this.drawings.filter(d=>!this.visible(d)||d.locked);this.selected=-1}
 if(a==='undo'&&this.history.length){this.future.push(copy(this.drawings));this.drawings=this.history.pop();this.selected=-1;this.pending=[];this.pendingPane=null;this.previewPoint=null}
 if(a==='redo'&&this.future.length){this.history.push(copy(this.drawings));this.drawings=this.future.pop();this.selected=-1;this.pending=[];this.pendingPane=null;this.previewPoint=null}
 if(a==='export'){try{const link=document.createElement('a');link.download=this.trade.symbol+'-review-'+this.tf+'.png';link.href=this.snapshotCanvas().toDataURL('image/png');link.click()}catch(error){this.status(error.message,true)}return}
 this.refreshOptions();this.changed();
}
}
})();
