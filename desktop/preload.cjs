const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('coinlogDesktop',{focusEditor:options=>ipcRenderer.invoke('editor:focus',options?.reset===true?{reset:true}:undefined),fetchMarket:url=>ipcRenderer.invoke('market:get',url),diagnostics:()=>ipcRenderer.invoke('diagnostics:get'),okx:(action,payload)=>{if(!['status','connect','forget','refresh','setAutomatic'].includes(action))return Promise.reject(new Error('지원하지 않는 요청'));return ipcRenderer.invoke('okx:'+action,payload)}});

// Only fixed update actions and data are exposed; renderer code cannot choose files or URLs.
contextBridge.exposeInMainWorld('coinlogUpdates',{
 request:(action,payload)=>{if(!['status','check','install','setAutomatic'].includes(action))return Promise.reject(new Error('지원하지 않는 업데이트 요청'));return ipcRenderer.invoke('update:'+action,action==='setAutomatic'?{enabled:payload?.enabled}:undefined)},
 onStatus:callback=>{if(typeof callback!=='function')return ()=>{};const listener=(_event,status)=>callback(status);ipcRenderer.on('update:status',listener);return ()=>ipcRenderer.removeListener('update:status',listener)},
 onPrepare:callback=>{if(typeof callback!=='function')return ()=>{};const listener=(_event,data)=>callback(data);ipcRenderer.on('update:prepare',listener);return ()=>ipcRenderer.removeListener('update:prepare',listener)},
 prepared:data=>ipcRenderer.invoke('update:prepared',{requestId:data?.requestId,ok:data?.ok===true,reason:typeof data?.reason==='string'?data.reason.slice(0,200):''})
});
