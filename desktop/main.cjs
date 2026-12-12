const {app,BrowserWindow,ipcMain,net,safeStorage,shell}=require('electron');
const path=require('path');
const {pathToFileURL}=require('node:url');
const {OkxService}=require('./okx.cjs');
const {UpdateService}=require('./updater.cjs');
const crypto=require('node:crypto');
const DOWNLOAD_ORIGIN='https://coinlog-download.l01099646680.chatgpt.site';
function openProjectLink(raw){try{const url=new URL(raw);if(url.protocol==='https:'&&url.origin===DOWNLOAD_ORIGIN&&!url.username&&!url.password)shell.openExternal(url.href).catch(()=>{})}catch(error){}}
// Use software rendering before Chromium starts. This avoids involving the
// display driver in chart rendering on PCs that freeze with GPU acceleration.
app.disableHardwareAcceleration();
let okx,updater,launchInProgress=false,updateExit=false;
if(!app.requestSingleInstanceLock()){app.quit();}else {
app.on('second-instance',()=>{const w=BrowserWindow.getAllWindows()[0];if(w){if(w.isMinimized())w.restore();w.focus()}});
app.whenReady().then(()=>{
 ipcMain.handle('market:get',async(event,raw)=>{
  const u=new URL(raw);
  const allowed=u.protocol==='https:'&&((u.hostname==='www.okx.com'&&u.pathname==='/api/v5/market/history-candles')||(u.hostname==='api.binance.com'&&u.pathname==='/api/v3/klines'));
  if(!allowed)throw new Error('허용되지 않은 시세 주소');
  const response=await net.fetch(u.href,{signal:AbortSignal.timeout(15000),redirect:'error'});
  return {ok:response.ok,status:response.status,data:await response.json()};
 });
 // Network access stays in the sandboxed renderer; no node access or remote IPC.
 const win=new BrowserWindow({width:1500,height:960,minWidth:850,minHeight:650,backgroundColor:'#10151e',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:path.join(__dirname,'preload.cjs')}});
 okx=new OkxService({fetch:(...args)=>net.fetch(...args),safeStorage,directory:app.getPath('userData'),automatic:false});
 const allowedSender=event=>event.sender.id===win.webContents.id&&event.senderFrame?.url===pathToFileURL(path.join(__dirname,'..','coinlog.html')).href;
 const preparations=new Map();
 const prepareUpdate=()=>new Promise(resolve=>{const id=crypto.randomUUID(),timer=setTimeout(()=>{preparations.delete(id);resolve({ok:false,reason:'기록 저장 상태를 확인하지 못했어요. 다시 설치를 눌러 주세요.'})},10000);preparations.set(id,{resolve,timer});win.webContents.send('update:prepare',{requestId:id})});
 updater=new UpdateService({fetch:(...args)=>net.fetch(...args),directory:app.getPath('userData'),currentVersion:app.getVersion(),packaged:app.isPackaged,prepare:prepareUpdate,requestQuit:()=>{app.quit();const timer=setTimeout(()=>{if(updater.pending&&!launchInProgress&&!win.isDestroyed())updater.quitBlocked()},5000);timer.unref()},onStatus:status=>{if(!win.isDestroyed())win.webContents.send('update:status',status)}});
 ipcMain.handle('update:prepared',(event,payload)=>{if(!allowedSender(event)||typeof payload?.requestId!=='string')return false;const request=preparations.get(payload.requestId);if(!request)return false;clearTimeout(request.timer);preparations.delete(payload.requestId);request.resolve({ok:payload.ok===true,reason:typeof payload.reason==='string'?payload.reason.slice(0,200):''});return true});
 for(const action of ['status','check','install','setAutomatic'])ipcMain.handle('update:'+action,async(event,payload)=>{if(!allowedSender(event))return {ok:false,error:'허용되지 않은 창입니다.'};try{return {ok:true,data:await updater[action](payload)}}catch(e){return {ok:false,error:'업데이트 요청을 처리하지 못했어요. 다시 확인하세요.'}}});
 win.webContents.once('did-finish-load',()=>{void updater.start()});
 ipcMain.handle('editor:focus',(event,options)=>{
  if(!allowedSender(event)||win.isDestroyed()||win.isMinimized())return false;
  if(options?.reset===true&&process.platform==='win32'&&win.isFocused()){win.blur();win.focus()}
  else if(!win.isFocused())win.focus();
  win.webContents.focus();return true;
 });
 for(const action of ['status','connect','forget','refresh','setAutomatic'])ipcMain.handle('okx:'+action,async(event,payload)=>{if(!allowedSender(event))return {ok:false,error:'허용되지 않은 창입니다.'};try{return {ok:true,data:await okx[action](payload)}}catch(e){return {ok:false,error:e.message}}});
 ipcMain.handle('diagnostics:get',event=>{if(!allowedSender(event))throw new Error('허용되지 않은 창입니다.');return {version:app.getVersion(),platform:process.platform,processes:app.getAppMetrics().map(metric=>({type:metric.type,cpuPercent:metric.cpu.percentCPUUsage,workingSetKB:metric.memory.workingSetSize}))}});
 okx.start();
 win.setMenuBarVisibility(false);
 win.maximize();
 win.webContents.setWindowOpenHandler(({url})=>{openProjectLink(url);return {action:'deny'}});
 win.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('file://')){event.preventDefault();openProjectLink(url)}});
 win.loadFile(path.join(__dirname,'..','coinlog.html'));
});
app.on('window-all-closed',()=>app.quit());

app.on('will-quit',event=>{
 if(updateExit||!updater?.pending){updater?.stop();okx?.stop();return}
 event.preventDefault();if(launchInProgress)return;launchInProgress=true;
 updater.launchPending().then(()=>{updateExit=true;updater.stop();okx?.stop();app.quit()}).catch(()=>{
  // The previous release will not loop: the attempted version is recorded before quitting.
  updateExit=true;updater.stop();okx?.stop();app.relaunch({args:process.argv.slice(1).filter(a=>a!=='--coinlog-update-failed').concat('--coinlog-update-failed')});app.exit(0);
 });
});
}
