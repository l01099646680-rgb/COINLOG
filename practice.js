/* Practice reviews have their own records and never enter the real-trade list. */
'use strict';
let practiceVisibleLimit=30;
let practiceReturnAnchor=null;
const PRACTICE_FRAMES=[['1m','1분'],['5m','5분'],['15m','15분'],['30m','30분'],['1H','1시간'],['4H','4시간'],['1D','일봉'],['1W','주봉'],['1M','월봉']];
function practiceDateInput(value){const t=Date.parse(value);return Number.isFinite(t)?new Date(t+9*3600000).toISOString().slice(0,16):''}
function practiceParseDate(value){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null;const t=Date.parse(value+':00+09:00');return Number.isFinite(t)&&practiceDateInput(new Date(t).toISOString())===value?new Date(t).toISOString():null}
function practiceDateLabel(value){return practiceDateInput(value).replace('T',' ').replaceAll('-','.')}
function practiceFrameLabel(tf){return PRACTICE_FRAMES.find(row=>row[0]===tf)?.[1]||tf}
function practiceMarketLabel(src){return src==='binance'?'Binance 현물':'OKX 선물'}
function practiceBaseSymbol(value){return String(value||'').trim().toUpperCase().replace(/[-/:]?USDT(?:-SWAP|\.P)?$/,'')}
function practiceNotes(record){return [record.reviewStudio,...record.reviewStudio?.multiChart?.panels||[]].filter(p=>p?.note?.trim()).map(p=>practiceFrameLabel(p.tf||record.tf)+' · '+p.note).join('\n\n')}
function practiceGoToList(){document.querySelector('.tab[data-view="practice"]').click()}
function practiceCaptureAnchor(id){const card=document.getElementById('practice-'+id);practiceReturnAnchor=card?{id,top:card.getBoundingClientRect().top}:null}
function openPracticeReview(id){practiceCaptureAnchor(id);window.openReview(id)}
function renderPracticeReviews(){
  const view=document.getElementById('view-practice');if(!view?.classList.contains('active'))return;
  const list=document.getElementById('practice-list'),search=document.getElementById('practice-search').value.trim().toLowerCase();
  const rows=practiceReviews.filter(r=>[r.symbol,r.title,practiceNotes(r)].filter(Boolean).join(' ').toLowerCase().includes(search)).slice().sort((a,b)=>String(b.createdAt||b.rangeStart).localeCompare(String(a.createdAt||a.rangeStart))||a.id.localeCompare(b.id));
  document.getElementById('practice-count').textContent=rows.length+' / '+practiceReviews.length+'건';
  list.replaceChildren();
  if(!rows.length){const empty=document.createElement('div');empty.className='practice-empty';const title=document.createElement('strong');title.textContent=search?'검색에 맞는 연습 복기가 없어요':'돌아보고 싶은 차트 구간을 남겨보세요';const text=document.createElement('div');text.textContent=search?'종목이나 제목을 바꿔 검색해 보세요.':'실제 거래 내역이 없어도 작도, 가상 매매 계획, 메모와 스크린샷을 저장할 수 있어요.';empty.append(title,text);if(!search){const button=document.createElement('button');button.className='btn-primary';button.textContent='첫 연습 복기 만들기';button.onclick=()=>openPracticeDialog();empty.append(button)}list.append(empty)}
  for(const record of rows.slice(0,practiceVisibleLimit)){
    const card=document.createElement('article');card.className='practice-card';card.id='practice-'+record.id;card.tabIndex=-1;card.dataset.practiceId=record.id;
    const head=document.createElement('header'),badge=document.createElement('span'),title=document.createElement('h3');badge.className='practice-badge';badge.textContent='연습';title.textContent=record.title||record.symbol+' 연습 복기';head.append(badge,title);
    const market=document.createElement('p');market.className='practice-market';market.textContent=record.symbol+' · '+practiceMarketLabel(record.src)+' · '+practiceFrameLabel(record.reviewStudio?.tf||record.tf);
    const range=document.createElement('div');range.className='practice-range';range.textContent=practiceDateLabel(record.rangeStart)+' ~ '+practiceDateLabel(record.rangeEnd)+' (한국 시간)';card.append(head,market,range);
    const plan=document.createElement('div');plan.className='practice-plan';if(record.dir){const direction=document.createElement('span');direction.textContent='가상 '+(record.dir==='short'?'숏':'롱');plan.append(direction)}
    for(const [key,label] of [['entry','진입'],['stop','손절'],['target','목표']]){if(Number(record[key])>0){const item=document.createElement('span');item.dataset.kind=key;item.textContent='가상 '+label+' '+fmtTradePrice(record[key]);plan.append(item)}}
    const entry=Number(record.entry),stop=Number(record.stop),target=Number(record.target),sign=record.dir==='short'?-1:1,risk=(entry-stop)*sign,reward=(target-entry)*sign;
    if(record.dir&&entry>0&&stop>0&&target>0&&risk>0&&reward>0){const ratio=document.createElement('span');ratio.textContent='계획 손익비 1 : '+(reward/risk).toFixed(2);plan.append(ratio)}
    if(plan.childElementCount)card.append(plan);
    const notes=practiceNotes(record);if(notes){const note=document.createElement('p');note.className='practice-note';note.textContent=notes;card.append(note)}
    const actions=document.createElement('div');actions.className='practice-actions';
    for(const [label,action,cls] of [['복기 작업실',()=>openPracticeReview(record.id),''],['수정',()=>openPracticeDialog(record.id),''],['삭제',()=>deletePracticeReview(record.id),'practice-delete']]){const button=document.createElement('button');button.type='button';button.textContent=label;button.className=cls;button.onclick=action;actions.append(button)}
    const panel=document.createElement('div');panel.id='c-'+record.id;panel.className='practice-shot-panel show';const shots=document.createElement('div');shots.id='shot-'+record.id;shots.className='practice-shots';const input=document.createElement('input');input.type='file';input.accept='image/*';input.id='file-'+record.id;input.hidden=true;input.onchange=e=>onShotPick(e,record.id);panel.append(shots,input);card.append(actions,panel);card.addEventListener('pointerdown',()=>{activeShotId=record.id});card.addEventListener('focusin',()=>{activeShotId=record.id});list.append(card);void renderShot(record.id);
  }
  const more=document.getElementById('practice-more');more.hidden=rows.length<=practiceVisibleLimit;more.textContent='더 보기 ('+Math.max(0,rows.length-practiceVisibleLimit)+'건)';
  if(practiceReturnAnchor){const anchor=practiceReturnAnchor;practiceReturnAnchor=null;requestAnimationFrame(()=>{const card=document.getElementById('practice-'+anchor.id);if(card){window.scrollBy?.(0,card.getBoundingClientRect().top-anchor.top);card.focus({preventScroll:true})}})}
}
function openPracticeDialog(id){
  if(activeInputDialog)return;
  try{assertStorageReady()}catch(error){toast(error.message);return}
  const current=id?practiceReviews.find(r=>r.id===id):null;if(id&&!current){toast('연습 복기 기록을 찾지 못했어요');return}
  const metadataSignature=r=>JSON.stringify(['title','symbol','src','tf','rangeStart','rangeEnd'].map(key=>r?.[key]??null)),openedMetadata=metadataSignature(current);
  if(id)practiceCaptureAnchor(id);
  const now=new Date(),end=current?.rangeEnd||now.toISOString(),start=current?.rangeStart||new Date(now.getTime()-86400000).toISOString();
  const opener=document.activeElement,dialog=document.createElement('dialog');dialog.className='practice-dialog';dialog.setAttribute('aria-labelledby','practice-dialog-title');
  dialog.innerHTML='<form novalidate><h2 id="practice-dialog-title"></h2><p>한국 시간으로 구간을 선택하세요. 차트에서도 구간을 다시 지정할 수 있어요.</p><div class="practice-fields"><label class="practice-wide">제목 (선택)<input name="title" maxlength="120" placeholder="예: 돌파 후 눌림 구간"></label><label>거래소<select name="src"><option value="okx">OKX 선물</option><option value="binance">Binance 현물</option></select></label><label>종목<input name="symbol" maxlength="40" placeholder="BTC" autocomplete="off" spellcheck="false" required></label><label class="practice-wide">시작 시간대<select name="tf"></select></label><label>구간 시작<input type="datetime-local" name="rangeStart" required></label><label>구간 끝<input type="datetime-local" name="rangeEnd" required></label></div><p data-market-help hidden>작도 좌표를 유지하기 위해 거래소와 종목은 새 연습 복기에서 선택해 주세요.</p><div class="dialog-error" role="alert"></div><div class="dialog-actions"><button type="button" data-cancel>취소</button><button type="submit"></button></div></form>';
  const form=dialog.querySelector('form'),field=name=>form.elements.namedItem(name);dialog.querySelector('h2').textContent=current?'연습 복기 수정':'새 연습 복기';dialog.querySelector('[type=submit]').textContent=current?'저장':'차트 열기';
  for(const [value,label] of PRACTICE_FRAMES){const option=document.createElement('option');option.value=value;option.textContent=label;field('tf').append(option)}
  field('title').value=current?.title||'';field('src').value=current?.src||'okx';field('symbol').value=current?.symbol||'BTC';field('tf').value=current?.tf||'15m';field('rangeStart').value=practiceDateInput(start);field('rangeEnd').value=practiceDateInput(end);
  if(current){field('src').disabled=true;field('symbol').disabled=true;field('tf').disabled=true;const help=dialog.querySelector('[data-market-help]');help.hidden=false;help.textContent='시간대는 작업실 위쪽에서 바꿀 수 있어요. 다른 종목은 새 연습 복기로 만들어 주세요.'}
  let finished=false;const finish=()=>{if(finished)return;finished=true;activeInputDialog=null;if(dialog.open)dialog.close();dialog.remove();void restoreAppFocus(opener,{native:true})};
  const cancel=()=>{practiceReturnAnchor=null;finish()};dialog.querySelector('[data-cancel]').onclick=cancel;dialog.addEventListener('cancel',e=>{e.preventDefault();cancel()});dialog.addEventListener('close',()=>{if(!finished)cancel()});
  form.onsubmit=e=>{
    e.preventDefault();const errorBox=dialog.querySelector('.dialog-error'),symbol=practiceBaseSymbol(field('symbol').value),rangeStart=practiceParseDate(field('rangeStart').value),rangeEnd=practiceParseDate(field('rangeEnd').value);
    if(!/^[A-Z0-9]{1,30}$/.test(symbol)){errorBox.textContent='USDT로 거래하는 종목을 입력해 주세요. 예: BTC, ETH, BTC-USDT-SWAP';return}
    const existing=id?practiceReviews.find(r=>r.id===id):null;if(id&&!existing){errorBox.textContent='다른 기기에서 삭제된 기록이에요. 새 연습 복기를 만들어 주세요.';return}
    if(existing&&metadataSignature(existing)!==openedMetadata){errorBox.textContent='다른 기기에서 제목이나 구간이 변경됐어요. 취소한 뒤 수정창을 다시 열어 주세요.';return}
    const exactStart=existing&&field('rangeStart').value===practiceDateInput(existing.rangeStart)?existing.rangeStart:rangeStart,exactEnd=existing&&field('rangeEnd').value===practiceDateInput(existing.rangeEnd)?existing.rangeEnd:rangeEnd;
    if(!exactStart||!exactEnd||Date.parse(exactEnd)<=Date.parse(exactStart)){errorBox.textContent='구간 끝을 구간 시작보다 나중으로 선택해 주세요.';return}
    if(Date.parse(exactEnd)>Date.now()+60000){errorBox.textContent='과거부터 현재까지의 구간을 선택해 주세요.';return}
    const stamp=new Date().toISOString(),record=normalizePracticeReview({...existing,id:existing?.id||'practice-'+uid(),recordType:'practice',title:field('title').value.trim()||symbol+' 연습 복기',symbol,src:field('src').value,tf:field('tf').value,date:exactStart,rangeStart:exactStart,rangeEnd:exactEnd,dir:existing?.dir||null,entry:existing?.entry??null,stop:existing?.stop??null,target:existing?.target??null,entryDate:existing?.entryDate??null,createdAt:existing?.createdAt||stamp,updatedAt:stamp});
    if(record&&existing?.reviewStudio&&(existing.rangeStart!==exactStart||existing.rangeEnd!==exactEnd)){record.reviewStudio={...record.reviewStudio,view:null};if(record.reviewStudio.multiChart)record.reviewStudio.multiChart={...record.reviewStudio.multiChart,panels:record.reviewStudio.multiChart.panels.map(p=>({...p,view:null}))}}
    const before=practiceReviews.slice();try{assertStorageReady();if(!record)throw Error('구간 설정을 확인해 주세요.');if(existing)practiceReviews=practiceReviews.map(r=>r.id===id?record:r);else practiceReviews.push(record);savePracticeReviews()}catch(error){practiceReviews=before;errorBox.textContent='저장하지 못했어요. '+error.message;return}
    finish();if(!existing){document.getElementById('practice-search').value='';practiceVisibleLimit=30}practiceGoToList();scheduleAutoSync('practice-edit');if(!existing)openPracticeReview(record.id);else toast('연습 복기 저장됨');
  };
  document.body.append(dialog);activeInputDialog=dialog;dialog.showModal();void restoreAppFocus(field(current?'title':'symbol'),{native:true});
}
async function deletePracticeReview(id){
  const record=practiceReviews.find(r=>r.id===id);if(!record)return;
  if(!await appConfirmDialog({title:'연습 복기 삭제',description:'「'+(record.title||record.symbol)+'」 연습 복기와 연결된 스크린샷을 목록에서 삭제할까요?',submitLabel:'삭제'}))return;
  try{deletePracticeRecord(id)}catch(error){toast('삭제하지 못했어요. '+error.message);return}
  renderPracticeReviews();scheduleAutoSync('practice-delete');toast('연습 복기 삭제됨');
}
document.getElementById('practice-create').onclick=()=>openPracticeDialog();
document.getElementById('practice-search').addEventListener('input',()=>{practiceVisibleLimit=30;renderPracticeReviews()});
document.getElementById('practice-more').onclick=()=>{practiceVisibleLimit+=30;renderPracticeReviews()};
