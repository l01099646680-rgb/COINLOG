'use strict';
const crypto=require('node:crypto');
const fs=require('node:fs/promises');
const path=require('node:path');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const number=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
function convertPosition(row,instruments,account){
 if(!['2','3','6'].includes(String(row.type))||!/^.+-USDT-SWAP$/.test(row.instId)||!['long','short'].includes(row.direction))return null;
 const entry=number(row.openAvgPx),exit=number(row.closeAvgPx),realized=number(row.realizedPnl),ratio=number(row.pnlRatio);
 const start=number(row.cTime),end=number(row.uTime);
 if(!(entry>0&&exit>0&&start>0&&end>=start)||!row.posId)return null;
 const symbol=row.instId.split('-')[0],inst=instruments.get(row.instId);let quantity=null;
 if(inst&&inst.ctValCcy===symbol&&number(row.openMaxPos)>0&&number(inst.ctVal)>0){quantity=Number(row.openMaxPos)*Number(inst.ctVal)*Number(inst.ctMult||1);if(!Number.isFinite(quantity)||quantity<=0)quantity=null}
 const identity=[account,row.instId,row.posId,row.cTime,row.direction,row.mgnMode||''].join('|');
 const date=new Date(start).toISOString(),exitDate=new Date(end).toISOString();
 return {id:'okx_'+hash(identity).slice(0,40),symbol,dir:row.direction,entry,exit,quantity,lev:number(row.lever),realized,pnl:ratio===null?(exit-entry)/entry*(row.direction==='short'?-100:100):ratio*100,date,exitDate,createdAt:date,updatedAt:exitDate,stop:null,r:null,tf:'',setup:[],emo:[],mistake:[],plan:null,thesis:'',lesson:'',source:'okx',okxHash:hash(JSON.stringify(Object.fromEntries(Object.keys(row).sort().map(k=>[k,row[k]])))),okxStatus:String(row.type)==='3'?'강제청산':String(row.type)==='6'?'자동 디레버리징 종료':'종료',quantityBasis:'포지션 최대 보유 수량',okxContracts:row.openMaxPos};
}
function validateCredentials(c){if(!c||typeof c!=='object')throw new Error('API 정보를 입력하세요.');const result={};for(const k of ['key','secret','passphrase']){if(typeof c[k]!=='string'||!c[k].trim()||c[k].length>500||/[\r\n]/.test(c[k]))throw new Error('API Key, Secret Key, Passphrase를 모두 확인하세요.');result[k]=c[k].trim()}return result}
class OkxService{
 constructor({fetch,safeStorage,directory,automatic=true,interval=60000,sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>new Date()}){this.fetch=fetch;this.safeStorage=safeStorage;this.file=path.join(directory,'okx-credentials-v1.enc');this.automatic=automatic;this.interval=interval;this.sleep=sleep;this.now=now;this.credentials=null;this.generation=0;this.queue=Promise.resolve();this.closed=false;this.dataVersion=0;this.syncedRevision=null;this.historyComplete=false;this.watermark=null;this.refreshTask=null;this.account=null;this.instruments=null;this.state={connected:false,saved:false,running:false,trades:[],lastSync:null,lastDataAt:null,revision:'0',latestClose:null,error:'',skipped:0,partial:false,progress:null};}
 status({includeTrades=true,since}={}){const {trades,...meta}=this.state,unchanged=!!since&&(since===this.state.revision||(since===this.state.lastSync&&this.state.revision===this.syncedRevision));return structuredClone({...meta,automatic:this.automatic,tradeCount:trades.length,unchanged,trades:includeTrades&&!unchanged?trades:[]})}
 setAutomatic(input){
  if(!input||typeof input.enabled!=='boolean')throw new Error('자동 조회 설정이 올바르지 않습니다.');
  this.automatic=input.enabled;clearTimeout(this.timer);
  if(!this.automatic&&this.activeAutomatic&&this.state.running){this.generation++;this.controller?.abort();this.refreshTask=null;this.state.running=false;if(this.state.progress)this.state.progress.phase='paused'}
  if(this.automatic&&this.credentials&&!this.closed&&!this.state.running)this.refresh({automatic:true}).catch(()=>{});
  return this.status({includeTrades:false});
 }
 async request(route,params,credentials,signal){
  if(!['/api/v5/account/config','/api/v5/account/positions-history','/api/v5/public/instruments'].includes(route))throw new Error('지원하지 않는 조회');
  const suffix=params?'?'+new URLSearchParams(params).toString():'',query=route+suffix,headers={'User-Agent':'Coinlog-Review/0.6.11','Cache-Control':'no-cache'};
  if(credentials){const stamp=this.now().toISOString();Object.assign(headers,{'OK-ACCESS-KEY':credentials.key,'OK-ACCESS-PASSPHRASE':credentials.passphrase,'OK-ACCESS-TIMESTAMP':stamp,'OK-ACCESS-SIGN':crypto.createHmac('sha256',credentials.secret).update(stamp+'GET'+query).digest('base64')})}
  let response,data;try{response=await this.fetch('https://www.okx.com'+query,{method:'GET',headers,cache:'no-store',redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});data=await response.json()}catch(e){if(signal?.aborted)throw new Error('조회 취소');throw new Error('OKX 연결 실패. 인터넷 연결과 PC 시간을 확인하세요.')}
  if(!response.ok||data.code!=='0'){const code=/^\d+$/.test(String(data.code))?String(data.code):String(response.status);throw new Error('OKX 오류 '+code+' · 읽기 권한, API 정보, IP 제한과 PC 시간을 확인하세요.')}
  if(!Array.isArray(data.data))throw new Error('OKX 응답 형식이 올바르지 않습니다.');return data.data;
 }
 secureAvailable(){if(!this.safeStorage.isEncryptionAvailable())throw new Error('이 PC에서 API 암호화 저장을 사용할 수 없습니다.');if(process.platform==='linux'&&this.safeStorage.getSelectedStorageBackend?.()==='basic_text')throw new Error('암호화 저장소를 사용할 수 없습니다.')}
 mutate(fn){const task=this.queue.then(fn,fn);this.queue=task.catch(()=>{});return task}
 async start(){return this.mutate(async()=>{try{const bytes=await fs.readFile(this.file);this.secureAvailable();const credentials=validateCredentials(JSON.parse(this.safeStorage.decryptString(bytes)));this.activate(credentials,true)}catch(e){if(e.code!=='ENOENT'){this.state.saved=true;this.state.error='저장된 API 정보를 열지 못했습니다. 이 Windows 계정에서 API 연결 설정을 다시 저장하세요.'}}return this.status()})}
 activate(credentials,saved){clearTimeout(this.timer);this.controller?.abort();this.generation++;this.refreshTask=null;this.account=null;this.instruments=null;this.historyComplete=false;this.watermark=null;this.syncedRevision=null;this.dataVersion=0;this.credentials=credentials;this.state={connected:!!credentials,saved,running:false,trades:[],lastSync:null,lastDataAt:null,revision:this.generation+':0',latestClose:null,error:'',skipped:0,partial:false,progress:null};if(credentials&&this.automatic)this.refresh({automatic:true}).catch(()=>{});}
 connect(input){return this.mutate(async()=>{const credentials=validateCredentials(input);this.secureAvailable();const rows=await this.request('/api/v5/account/config',null,credentials);if(!rows[0]?.uid)throw new Error('OKX 계정 식별 정보를 확인하지 못했습니다.');if(this.closed)throw new Error('프로그램이 종료 중입니다.');
  const bytes=this.safeStorage.encryptString(JSON.stringify(credentials));const temporary=this.file+'.tmp';await fs.mkdir(path.dirname(this.file),{recursive:true});try{await fs.writeFile(temporary,bytes,{mode:0o600});await fs.rename(temporary,this.file)}catch(e){await fs.rm(temporary,{force:true}).catch(()=>{});throw new Error('API 암호화 저장에 실패했습니다. 저장 권한을 확인하세요.')}this.activate(credentials,true);return this.status()})}
 forget(){return this.mutate(async()=>{try{await fs.rm(this.file,{force:true})}catch(e){throw new Error('API 연결 정보 삭제에 실패했습니다.')}this.activate(null,false);return this.status()})}
 refresh({automatic=false,full=false}={}){
  if(!this.credentials||this.closed||(automatic&&!this.automatic))return Promise.resolve(this.status());
  if(this.refreshTask)return this.refreshTask;
  clearTimeout(this.timer);const generation=this.generation,credentials=this.credentials,controller=new AbortController();this.controller=controller;this.activeAutomatic=automatic;
  this.state.running=true;this.state.error='';this.state.partial=false;this.state.skipped=0;
  this.state.progress={phase:'account',pages:0,scanned:0,converted:0,changed:0,startedAt:this.now().toISOString(),mode:this.historyComplete&&!full?'recent':'history',skipReasons:{open:0,unsupported:0,invalid:0}};
  const task=this.runRefresh({generation,credentials,controller,full}).finally(()=>{if(this.refreshTask===task)this.refreshTask=null});this.refreshTask=task;return task;
 }
 async runRefresh({generation,credentials,controller,full}){
  const valid=()=>!this.closed&&generation===this.generation&&!controller.signal.aborted,progress=this.state.progress;
  try{
   if(!this.account){const config=await this.request('/api/v5/account/config',null,credentials,controller.signal);if(!valid())return this.status();this.account=String(config[0]?.uid||'');if(!this.account)throw new Error('OKX 계정 식별 정보가 없습니다.');}
   progress.phase='instruments';
   if(!this.instruments){try{const rows=await this.request('/api/v5/public/instruments',{instType:'SWAP'},null,controller.signal);if(!valid())return this.status();this.instruments=new Map(rows.map(x=>[x.instId,x]));}catch(error){if(!valid())return this.status();progress.warning='수량 정보를 조회하지 못해 가격·손익 내역부터 반영합니다.';}}
   const instruments=this.instruments||new Map(),records=new Map(this.state.trades.map(t=>[t.id,t])),lower=this.historyComplete&&!full&&this.watermark?Math.max(0,this.watermark-86400000):null;
   let cursor=null,complete=false,newest=this.watermark||0;progress.phase='history';
   for(let page=0;page<100;page++){
    if(!valid())return this.status();const params={instType:'SWAP',limit:'100'};if(cursor)params.after=cursor;if(lower)params.before=String(lower);
    let rows;
    // Retry a transient history failure once. Every attempt remains a signed GET.
    for(let attempt=0;attempt<2;attempt++){try{rows=await this.request('/api/v5/account/positions-history',params,credentials,controller.signal);break}catch(error){if(!valid())return this.status();if(attempt||!/연결 실패|오류 (?:429|5\d\d)(?:\s|$)|오류 50011/.test(error.message))throw error;progress.phase='retry';await this.sleep(600);if(!valid())return this.status();progress.phase='history';}}
    if(!valid())return this.status();progress.pages++;progress.scanned+=rows.length;if(!rows.length){complete=true;break}
    let changed=false;
    for(const row of rows){let trade;try{trade=convertPosition(row,instruments,this.account)}catch{}
     if(trade){progress.converted++;const old=records.get(trade.id);if(!old||(trade.exitDate>=old.exitDate&&trade.okxHash!==old.okxHash)){records.set(trade.id,trade);changed=true;progress.changed++;}}
     else {this.state.skipped++;const reason=!['2','3','6'].includes(String(row.type))?'open':!/^.+-USDT-SWAP$/.test(row.instId)||!['long','short'].includes(row.direction)?'unsupported':'invalid';progress.skipReasons[reason]++;}
    }
    // Publish newest completed trades before requesting older pages. A later error cannot discard them.
    if(changed){this.state.trades=[...records.values()].sort((a,b)=>b.exitDate.localeCompare(a.exitDate));this.state.revision=generation+':'+(++this.dataVersion);this.state.lastDataAt=this.now().toISOString();this.state.latestClose=this.state.trades[0]?.exitDate||null;}
    const times=rows.map(r=>number(r.uTime)).filter(t=>t>0);if(times.length!==rows.length)throw new Error('OKX 조회 시각 데이터가 올바르지 않습니다.');newest=Math.max(newest,...times);
    const next=String(Math.min(...times));if(cursor&&Number(next)>=Number(cursor))throw new Error('OKX 페이지 조회가 진행되지 않습니다. 최신 반영 내역은 유지됩니다.');cursor=next;
    if(rows.length<100||(lower&&Number(next)<=lower)){complete=true;break}await this.sleep(300);
   }
   if(!complete)throw new Error('한 번에 조회할 수 있는 범위에 도달했습니다. 최신 반영 내역은 유지됩니다.');
   if(valid()){this.historyComplete=true;this.watermark=newest;this.state.lastSync=this.now().toISOString();this.syncedRevision=this.state.revision;this.state.error='';this.state.partial=false;progress.phase='done';}
  }catch(error){if(valid()){this.state.error=error.message;this.state.partial=progress.scanned>0;progress.phase='error';}}
  finally{if(valid()){this.state.running=false;if(this.automatic){this.timer=setTimeout(()=>this.refresh({automatic:true}).catch(()=>{}),this.interval);this.timer.unref?.();}}}
  return this.status();
 }
 stop(){this.closed=true;this.generation++;clearTimeout(this.timer);this.controller?.abort()}
}
module.exports={OkxService,convertPosition,validateCredentials};
