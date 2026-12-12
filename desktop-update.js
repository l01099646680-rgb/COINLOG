/* Windows desktop update UI. Web/mobile clients do not load privileged bridges. */
(()=>{
'use strict';
const bridge=window.coinlogUpdates;if(!bridge)return;
const by=id=>document.getElementById(id),panel=by('desktop-update-panel'),badge=by('desktop-update-badge'),check=by('desktop-update-check'),install=by('desktop-update-install'),automatic=by('desktop-update-auto'),notice=by('desktop-update-notice');
let status=null,used=false,deferred=false,installRequested=false,composing=false,preparing=false,countdown=null,previousInert=false;
const cancelCountdown=()=>{if(countdown)clearInterval(countdown);countdown=null;notice.hidden=true};
const unlock=()=>{if(preparing){document.body.inert=previousInert;preparing=false}};
function markActivity(event){if(preparing){event.preventDefault();return}used=true;if(countdown){cancelCountdown();by('desktop-update-message').textContent='사용 중이라 자동 설치를 미뤘어요. 저장 후 업데이트를 눌러 적용하세요.'}}
for(const type of ['pointerdown','keydown','input'])document.addEventListener(type,markActivity,true);
document.addEventListener('compositionstart',()=>{composing=true;used=true;cancelCountdown()},true);document.addEventListener('compositionend',()=>{composing=false},true);
badge.onclick=()=>{const settings=by('app-settings');if(!settings.open)by('app-settings-open').click();panel.scrollIntoView({block:'nearest'})};
by('desktop-update-later').onclick=()=>{deferred=true;cancelCountdown()};
async function request(action,payload){try{const r=await bridge.request(action,payload);if(!r?.ok)throw Error(r?.error||'업데이트 요청을 처리하지 못했어요.');if(r.data)render(r.data);return r}catch(e){unlock();cancelCountdown();by('desktop-update-message').textContent=e.message||'업데이트를 다시 확인하세요.';check.disabled=false;return {ok:false}}}
check.onclick=()=>{cancelCountdown();void request('check')};
automatic.onchange=()=>{cancelCountdown();void request('setAutomatic',{enabled:automatic.checked})};
async function installNow(){cancelCountdown();installRequested=true;install.disabled=true;const r=await request('install');if(!r.ok)install.disabled=false}
install.onclick=()=>{void installNow()};
function render(next){
 status=next;panel.hidden=!next.supported;badge.hidden=!next.supported;if(!next.supported){cancelCountdown();return}
 by('desktop-update-version').textContent='현재 '+next.currentVersion+(next.latestVersion?' · 새 버전 '+next.latestVersion:'');
 by('desktop-update-message').textContent=next.message||'';automatic.checked=next.automatic!==false;
 const downloading=['downloading','verifying'].includes(next.phase),busy=['checking','downloading','verifying','preparing','installing'].includes(next.phase),ready=next.phase==='ready';
 check.disabled=busy;automatic.disabled=['preparing','installing'].includes(next.phase);install.hidden=!ready;install.disabled=!ready;
 const progress=by('desktop-update-progress');progress.hidden=!downloading;progress.value=Number(next.percent)||0;
 badge.textContent=next.phase==='current'?'최신 버전':next.phase==='downloading'?'업데이트 '+Math.floor(next.percent||0)+'%':ready?'업데이트 준비됨':next.phase==='error'?'업데이트 다시 확인':next.phase==='installing'?'업데이트 설치 중…':'업데이트 확인 중…';badge.title=next.message||'';
 if(!['preparing','installing'].includes(next.phase))unlock();
 if(!ready){cancelCountdown();return}
 if(!next.automatic||!next.autoInstallAllowed||used||deferred||installRequested||countdown)return;
 let remaining=5;notice.hidden=false;by('desktop-update-notice-text').textContent='새 버전 '+next.latestVersion+' · '+remaining+'초 뒤 설치하고 다시 실행합니다.';
 countdown=setInterval(()=>{if(used||deferred||composing){cancelCountdown();return}remaining--;by('desktop-update-notice-text').textContent='새 버전 '+next.latestVersion+' · '+remaining+'초 뒤 설치하고 다시 실행합니다.';if(remaining<=0){cancelCountdown();void installNow()}},1000);
}
async function prepare(){
 if(typeof storageLoadError!=='undefined'&&storageLoadError)return {ok:false,reason:'기록을 불러오지 못해 원본 보호를 위해 앱 내 업데이트를 중지했습니다. 앱을 종료한 뒤 수정 설치파일을 직접 실행하세요.'};
 if(composing)return {ok:false,reason:'작성 중인 글자 입력을 마친 뒤 업데이트를 설치하세요.'};
 if(document.querySelector('.practice-dialog[open]'))return {ok:false,reason:'작성 중인 연습 복기를 저장하거나 취소한 뒤 업데이트를 설치하세요.'};
 if(typeof importRunning!=='undefined'&&importRunning||typeof syncRunning!=='undefined'&&syncRunning||typeof okxManualRunning!=='undefined'&&okxManualRunning||typeof imageUploadsInProgress!=='undefined'&&imageUploadsInProgress)return {ok:false,reason:'기록 가져오기·동기화·조회·사진 저장을 마친 뒤 업데이트를 설치하세요.'};
 previousInert=document.body.inert;document.body.inert=true;preparing=true;
 try{
  const review=window.prepareReviewForDesktopUpdate?.()||{ok:true};if(!review.ok){unlock();return review}
  if(typeof saveDraftNow==='function'&&saveDraftNow()===false)throw Error('기록 임시저장에 실패했어요. 저장 공간을 확인하세요.');
  if(typeof save==='function')save();if(typeof saveSyncMeta==='function')saveSyncMeta();
  if(typeof shotWriteQueue!=='undefined')await Promise.all([...shotWriteQueue.values()]);
  if(typeof pendingStorageWrites!=='undefined')await Promise.all([...pendingStorageWrites]);
  return {ok:true};
 }catch(e){unlock();return {ok:false,reason:'기록 또는 사진 저장에 실패했어요. 저장 공간을 확인한 뒤 다시 설치하세요.'}}
}
bridge.onPrepare(async data=>{const result=await prepare();try{await bridge.prepared({requestId:data?.requestId,...result})}catch{unlock()}});
bridge.onStatus(render);void request('status');
window.addEventListener('beforeunload',cancelCountdown);
})();
