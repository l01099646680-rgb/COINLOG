/* Preserve each origin's records while connecting the installed mobile app. */
(()=>{
'use strict';
if(window.coinlogDesktop)return;
const official='https://coinlog-download.l01099646680.chatgpt.site/app/';
const isOfficial=location.origin===new URL(official).origin||location.hostname==='127.0.0.1'||location.hostname==='localhost';
const by=id=>document.getElementById(id),card=by('mobile-connection');
by('okx-panel').hidden=true;by('okx-quick-status').hidden=true;card.hidden=false;
card.innerHTML=`<h3>PC 연결</h3><p>최신 기록이 보이는 PC에서 <b>설정 · 휴대폰 연결 · 휴대폰 연결 코드 복사</b>를 누른 뒤 아래에 붙여넣으세요.</p><label for="mobile-paste-code">휴대폰 연결 코드</label><textarea id="mobile-paste-code" rows="3" spellcheck="false" autocomplete="off" placeholder="COINLOG2-로 시작하는 코드"></textarea><p class="hint">코드는 본인 기기에만 전달하세요. 첫 연결에서는 서버의 기록부터 읽고, 현재 기기 기록의 사본을 남깁니다.</p><button type="button" class="btn-primary" id="mobile-apply-code">연결하고 기록 가져오기</button><p id="mobile-connect-status" role="status"></p>`;
const style=document.createElement('style');
style.textContent=`.mobile-connect-guide{max-width:1100px;box-sizing:border-box;margin:16px auto;padding:18px 20px;border:1px solid #3d6862;border-radius:12px;background:#172a29;color:#eaf5f2}.mobile-connect-guide[hidden],.mobile-web-note [hidden]{display:none}.mobile-connect-guide h2{margin:0 0 8px;font-size:20px}.mobile-connect-guide p{font-size:16px;line-height:1.7;margin:8px 0 14px}.mobile-connect-guide .mobile-actions{display:flex;gap:10px;flex-wrap:wrap}.mobile-connect-guide a,.mobile-connect-guide button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;padding:10px 16px;border:1px solid #71968d;border-radius:7px;font:600 15px system-ui;color:#eff9f5;background:#25443c;text-decoration:none;cursor:pointer}.mobile-connect-guide button:disabled{opacity:.5;cursor:default}#mobile-connection p{line-height:1.65;font-size:15px}#mobile-paste-code{width:100%;box-sizing:border-box;margin:10px 0;background:#101820;color:#eaf1f8;border:1px solid #52626e;border-radius:6px;padding:12px;font-size:16px}#mobile-connect-status{white-space:pre-line;overflow-wrap:anywhere}.mobile-web-note{max-width:1100px;margin:8px auto;padding:8px 12px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:#b8cec8;font-size:14px}.mobile-web-note a{color:#a5dccb}.mobile-web-note button{margin-left:auto;min-height:40px;padding:8px 12px;border:1px solid #547b6b;border-radius:6px;background:#213a31;color:#e1f8ee;font-size:14px}@media(max-width:700px){.mobile-connect-guide{margin:12px}.mobile-connect-guide .mobile-actions>*{flex:1 1 auto}.mobile-web-note{margin:4px 12px}}`;
document.head.append(style);
const guide=document.createElement('section');guide.className='mobile-connect-guide';guide.id='mobile-connect-guide';guide.setAttribute('aria-labelledby','mobile-connect-title');
guide.innerHTML=isOfficial?`<h2 id="mobile-connect-title">PC의 거래 기록을 연결하세요</h2><p>홈 화면 설치만으로 PC 기록이 옮겨지지는 않아요. 기록이 보이는 PC에서 연결 코드를 복사해 한 번 연결하면 이 앱에서도 이어서 볼 수 있어요.</p><div class="mobile-actions"><button type="button" id="mobile-connect-open">PC 기록 연결하기</button></div>`:`<h2 id="mobile-connect-title">휴대폰에서는 같은 앱 주소로 이어서 사용하세요</h2><p>지금까지 이 주소에 저장한 기록은 그대로 남아 있어요. PC의 ‘휴대폰 코인로그 열기’와 아래 ‘휴대폰 앱 열기’는 같은 앱으로 연결됩니다. 이 페이지에서만 작성한 기록은 먼저 동기화하거나 백업해 주세요.</p><div class="mobile-actions"><a href="${official}" target="_blank" rel="noopener">휴대폰 앱 열기</a><button type="button" id="mobile-existing-copy">현재 연결 코드 복사</button><button type="button" id="mobile-existing-backup">이 기기 기록 백업</button></div><p id="mobile-address-status" role="status"></p>`;
document.querySelector('main').before(guide);
function openConnection(){if(!by('app-settings').open)by('app-settings-open').click();card.scrollIntoView?.({block:'start'});by('mobile-paste-code').focus();}
function refresh(){
  if(isOfficial)guide.hidden=syncReady()&&trades.length>0&&!mobileRecoveryNeeded(syncCfg());
  else{by('mobile-existing-copy').disabled=!syncReady();by('mobile-existing-backup').disabled=trades.length===0;}
}
by('mobile-connect-open')?.addEventListener('click',openConnection);
by('mobile-existing-backup')?.addEventListener('click',()=>by('export-btn').click());
by('mobile-existing-copy')?.addEventListener('click',async()=>{
  const status=by('mobile-address-status');
  try{if(!syncReady())throw Error('연결된 서버가 없어요. 최신 기록이 있는 PC에서 연결 코드를 복사해 주세요.');
    const code='COINLOG2-'+bytesToB64(new TextEncoder().encode(JSON.stringify(syncCfg())));
    await navigator.clipboard.writeText(code);status.textContent='연결 코드를 복사했어요. 휴대폰 앱의 PC 연결에 붙여넣으세요.';
  }catch(error){status.textContent=error.message||'복사하지 못했어요. 최신 기록이 있는 PC에서 연결 코드를 복사해 주세요.';}
});
by('mobile-apply-code').onclick=async()=>{
  const button=by('mobile-apply-code'),status=by('mobile-connect-status');
  try{
    const value=by('mobile-paste-code').value.trim();
    if(!value.startsWith('COINLOG2-')||value.length>8192)throw Error('COINLOG2-로 시작하는 본인 PC의 연결 코드를 붙여넣어 주세요.');
    let data,url;
    try{data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.slice(9)),c=>c.charCodeAt(0))));url=new URL(data.url);}catch{throw Error('연결 코드가 온전하지 않아요. PC에서 다시 복사해 주세요.');}
    if(typeof data.url!=='string'||url.protocol!=='https:'||url.username||url.password||url.search||url.hash||typeof data.key!=='string'||data.key.length<12||data.key.length>512)throw Error('서버 주소와 비밀키를 확인할 수 없어요. PC에서 연결 코드를 다시 복사해 주세요.');
    if(syncRunning||importRunning)throw Error('현재 작업이 끝난 뒤 연결해 주세요.');
    const next={url:data.url.replace(/\/+$/,''),key:data.key},current=syncCfg();
    if(syncReady()&&trades.length&&(current.url!==next.url||current.key!==next.key))throw Error('이 기기에 다른 연결의 기록이 있어요. 먼저 기존 연결과 백업을 확인해 주세요.');
    const values={[mobileConnectionPendingKey(next)]:'1',coinSyncUrl:next.url,coinSyncKey_v2:next.key};
    const before=Object.fromEntries(Object.keys(values).map(k=>[k,localStorage.getItem(k)]));
    button.disabled=true;
    try{for(const [k,v]of Object.entries(values))localStorage.setItem(k,v);}catch(error){for(const[k,v]of Object.entries(before)){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v);}catch{}}throw Error('연결 정보를 저장하지 못했어요. 기기 저장 공간을 확인해 주세요.');}
    by('mobile-paste-code').value='';updateSyncUI();refresh();
    status.textContent='PC와 같은 서버에서 최신 기록을 읽어오는 중…';
    await performSync(true);
    const error=localStorage.getItem('coinLastSyncError');if(error)throw Error(error);
    if(mobileRecoveryNeeded(next))throw Error('기록을 아직 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 연결해 주세요.');
    status.textContent='연결 완료 · '+trades.length+'건. 설정을 닫고 거래 탭에서 최신 기록을 확인하세요.';
  }catch(error){status.textContent=error.message||'연결 코드를 확인해 주세요.';}finally{button.disabled=false;refresh();}
};
const observer=new MutationObserver(refresh);for(const id of ['sync-status','foot-count'])observer.observe(by(id),{childList:true,subtree:true,characterData:true});
refresh();
if(isOfficial){
  const header=document.createElement('div');header.className='mobile-web-note';header.innerHTML='<span>코인로그 · 휴대폰 앱</span><button type="button" id="web-install">홈 화면에 설치</button><a href="https://coinlog-download.l01099646680.chatgpt.site/" target="_blank" rel="noopener">다운로드·사용 안내</a>';document.body.prepend(header);
  let installPrompt;const standalone=matchMedia('(display-mode:standalone)');
  const updateInstall=()=>{by('web-install').hidden=standalone.matches||navigator.standalone===true;};
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
  by('web-install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;}else toast('Chrome 메뉴의 홈 화면에 추가 또는 앱 설치를 선택하세요.');};
  standalone.addEventListener?.('change',updateInstall);window.addEventListener('appinstalled',()=>{by('web-install').hidden=true;});updateInstall();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('/app/sw.js',{scope:'/app/',updateViaCache:'none'}).then(registration=>registration.update()).catch(()=>{});
}
})();
