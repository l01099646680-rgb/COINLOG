'use strict';
const fs=require('node:fs/promises'),{createReadStream}=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const ORIGIN='https://coinlog-download.l01099646680.chatgpt.site';
const FEED=ORIGIN+'/files/desktop-update.json';
const PUBLIC_KEY=require('node:fs').readFileSync(path.join(__dirname,'update-public-key.pem'),'utf8');
const MAX_INSTALLER=512*1024*1024,MAX_CHUNK=8*1024*1024;
const versionParts=v=>typeof v==='string'&&/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(v)?v.split('.').map(Number):null;
function compareVersions(a,b){const x=versionParts(a),y=versionParts(b);if(!x||!y)throw Error('업데이트 버전 형식이 올바르지 않습니다.');for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;return 0}
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value)}
function verifyManifest(envelope,key=PUBLIC_KEY){
 const p=envelope?.payload,s=envelope?.signature;
 if(!p||typeof p!=='object'||Array.isArray(p)||typeof s!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(s)||!crypto.verify(null,Buffer.from(canonical(p)),key,Buffer.from(s,'base64')))throw Error('공식 업데이트 서명을 확인하지 못했습니다.');
 if(p.schema!==1||p.platform!=='win32'||p.arch!=='x64'||p.installerProtocol!==1||!versionParts(p.version)||p.filename!==`Coinlog-Review-Setup-${p.version}.exe`||!Number.isSafeInteger(p.bytes)||p.bytes<2||p.bytes>MAX_INSTALLER||!/^[a-f0-9]{64}$/.test(p.sha256)||!Number.isFinite(Date.parse(p.publishedAt)))throw Error('업데이트 배포 정보가 올바르지 않습니다.');
 if(!Array.isArray(p.chunks)||!p.chunks.length||p.chunks.length>64)throw Error('업데이트 파일 구성이 올바르지 않습니다.');
 let total=0;for(let i=0;i<p.chunks.length;i++){const c=p.chunks[i];if(c.path!==`/files/${p.version}/part-${String(i).padStart(3,'0')}.bin`||!Number.isSafeInteger(c.bytes)||c.bytes<1||c.bytes>MAX_CHUNK||!/^[a-f0-9]{64}$/.test(c.sha256))throw Error('업데이트 파일 주소 또는 크기가 올바르지 않습니다.');total+=c.bytes}if(total!==p.bytes)throw Error('업데이트 파일 크기가 일치하지 않습니다.');
 return structuredClone(p);
}
async function readBounded(response,limit,onChunk){
 const declared=Number(response.headers?.get?.('content-length'));if(Number.isFinite(declared)&&declared>limit)throw Error('업데이트 응답 크기가 제한을 넘었습니다.');
 let size=0;const accept=async bytes=>{const b=Buffer.from(bytes);size+=b.length;if(size>limit)throw Error('업데이트 응답 크기가 제한을 넘었습니다.');await onChunk(b)};
 if(response.body){for await(const bytes of response.body)await accept(bytes)}else await accept(await response.arrayBuffer());return size;
}
async function fileDigest(file,limit){
 const stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>limit)throw Error('업데이트 파일을 확인하지 못했습니다.');
 const digest=crypto.createHash('sha256');let size=0,head=Buffer.alloc(0);for await(const b of createReadStream(file)){size+=b.length;if(size>limit)throw Error('업데이트 파일 크기가 올바르지 않습니다.');if(head.length<2)head=Buffer.concat([head,b]).subarray(0,2);digest.update(b)}return {bytes:size,sha256:digest.digest('hex'),mz:head.toString()==='MZ'};
}
async function atomicJSON(file,value){const temporary=file+'.tmp';await fs.writeFile(temporary,JSON.stringify(value),{mode:0o600});await fs.rename(temporary,file)}
const publicError=e=>e?.name==='AbortError'?'업데이트 다운로드가 중단됐어요. 기존 버전으로 계속 사용할 수 있어요.':e?.code==='ENOSPC'?'업데이트를 저장할 공간이 부족해요. 공간을 확보한 뒤 다시 확인하세요.':e?.code==='EACCES'||e?.code==='EPERM'?'업데이트 파일을 저장하거나 실행할 권한을 확인하세요.':e?.message&&/^공식 업데이트|^업데이트 |^자동 설치|^작성 중|^기록 |^설치 /.test(e.message)?e.message:'업데이트 서버에 연결하지 못했어요. 기존 버전으로 계속 사용할 수 있어요.';
class UpdateService{
 constructor({fetch,directory,currentVersion,platform=process.platform,arch=process.arch,packaged=false,executable=process.execPath,publicKey=PUBLIC_KEY,onStatus=()=>{},prepare=async()=>({ok:false}),requestQuit=()=>{},spawnProcess=spawn,pid=process.pid,now=()=>Date.now()}){
  this.fetch=fetch;this.directory=path.join(directory,'updates');this.version=currentVersion;this.platform=platform;this.arch=arch;this.packaged=packaged;this.executable=executable;this.publicKey=publicKey;this.onStatus=onStatus;this.prepare=prepare;this.requestQuit=requestQuit;this.spawnProcess=spawnProcess;this.pid=pid;this.now=now;
  this.supported=packaged&&platform==='win32'&&arch==='x64';this.closed=false;this.automatic=true;this.state={phase:this.supported?'idle':'unsupported',currentVersion,latestVersion:null,downloaded:0,total:0,percent:0,message:this.supported?'프로그램을 시작할 때 새 버전을 확인합니다.':'자동 업데이트는 Windows 설치형에서 사용할 수 있어요.'};
 }
 status(){return structuredClone({...this.state,automatic:this.automatic,supported:this.supported,autoInstallAllowed:!this.recentFailure})}
 emit(next){Object.assign(this.state,next);if(!this.closed)this.onStatus(this.status());return this.status()}
 async initialize(){
  await fs.mkdir(this.directory,{recursive:true,mode:0o700});
  // Only our obsolete installer cache is removed; records, photos and settings live elsewhere.
  for(const name of await fs.readdir(this.directory)){const match=/^Coinlog-Review-Setup-(\d+\.\d+\.\d+)\.exe(\.part)?$/.exec(name);if(match&&(match[2]||compareVersions(match[1],this.version)<=0))await fs.rm(path.join(this.directory,name),{force:true}).catch(()=>{})}
  try{this.automatic=JSON.parse(await fs.readFile(path.join(this.directory,'preferences.json'),'utf8')).automatic!==false}catch{}
  try{this.attempt=JSON.parse(await fs.readFile(path.join(this.directory,'attempt.json'),'utf8'));if(compareVersions(this.version,this.attempt.version)>=0){await fs.rm(path.join(this.directory,'attempt.json'),{force:true});this.attempt=null;this.state.message='업데이트가 완료됐어요. 현재 버전 '+this.version}else this.recentFailure=this.now()-this.attempt.at<30*60*1000}catch{this.attempt=null}
  this.initialized=true;return this.emit({});
 }
 async start(){try{await this.initialize();if(this.supported&&this.automatic)return this.check();return this.status()}catch(e){return this.emit({phase:'error',message:publicError(e)})}}
 async setAutomatic(input){
  if(typeof input?.enabled!=='boolean')throw Error('자동 업데이트 설정이 올바르지 않습니다.');if(!this.initialized)await this.initialize();
  await atomicJSON(path.join(this.directory,'preferences.json'),{automatic:input.enabled});this.automatic=input.enabled;
  if(!this.automatic&&this.controller){this.controller.abort();this.emit({message:'자동 업데이트를 껐어요. 업데이트 확인으로 직접 받을 수 있어요.'})}
  return this.emit({});
 }
 async request(url,signal){const response=await this.fetch(url,{method:'GET',redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(60000)])});if(!response.ok||response.redirected||(response.url&&new URL(response.url).origin!==ORIGIN))throw Error('업데이트 서버에 연결하지 못했어요. 잠시 뒤 다시 확인하세요.');return response}
 check(){
  if(!this.supported||this.closed)return Promise.resolve(this.status());if(this.checkTask)return this.checkTask;if(this.installTask||this.pending)return Promise.resolve(this.status());
  const task=this.runCheck().finally(()=>{if(this.checkTask===task)this.checkTask=null});this.checkTask=task;return task;
 }
 async runCheck(){
  let temporary;
  try{
   if(!this.initialized)await this.initialize();this.controller=new AbortController();const signal=this.controller.signal;this.manifest=null;
   this.emit({phase:'checking',latestVersion:null,downloaded:0,total:0,percent:0,message:'새 버전을 확인하고 있어요…'});
   const response=await this.request(FEED,signal),buffers=[];await readBounded(response,256*1024,b=>buffers.push(b));
   let envelope;try{envelope=JSON.parse(Buffer.concat(buffers).toString('utf8'))}catch{throw Error('업데이트 배포 정보를 읽지 못했어요.')}
   const manifest=verifyManifest(envelope,this.publicKey);
   if(compareVersions(manifest.version,this.version)<=0)return this.emit({phase:'current',message:'최신 버전 '+this.version+'을 사용 중이에요.'});
   for(const name of await fs.readdir(this.directory))if(/^Coinlog-Review-Setup-\d+\.\d+\.\d+\.exe$/.test(name)&&name!==manifest.filename)await fs.rm(path.join(this.directory,name),{force:true}).catch(()=>{});
   this.manifest=manifest;this.recentFailure=!!(this.attempt?.version===manifest.version&&this.now()-this.attempt.at<30*60*1000);
   this.emit({phase:'verifying',latestVersion:manifest.version,total:manifest.bytes,message:'업데이트 파일을 확인하고 있어요…'});
   const file=path.join(this.directory,manifest.filename);let cached=false;try{const d=await fileDigest(file,manifest.bytes);cached=d.mz&&d.bytes===manifest.bytes&&d.sha256===manifest.sha256}catch{}
   if(!cached){
    temporary=file+'.part';await fs.rm(temporary,{force:true});const out=await fs.open(temporary,'wx',0o600),whole=crypto.createHash('sha256');let total=0,head=Buffer.alloc(0),lastNotice=0;
    try{
     this.emit({phase:'downloading',downloaded:0,percent:0,message:'새 버전을 내려받고 있어요…'});
     for(const chunk of manifest.chunks){
      const data=await this.request(ORIGIN+chunk.path,signal),digest=crypto.createHash('sha256');
      const bytes=await readBounded(data,chunk.bytes,async b=>{if(signal.aborted)throw new DOMException('Aborted','AbortError');digest.update(b);whole.update(b);if(head.length<2)head=Buffer.concat([head,b]).subarray(0,2);let offset=0;while(offset<b.length){const result=await out.write(b,offset,b.length-offset);if(!result.bytesWritten)throw Error('업데이트 파일을 저장하지 못했어요.');offset+=result.bytesWritten}total+=b.length;if(this.now()-lastNotice>=200||total===manifest.bytes){lastNotice=this.now();this.emit({downloaded:total,percent:Math.floor(total/manifest.bytes*100),message:'업데이트 다운로드 '+Math.floor(total/manifest.bytes*100)+'%'})}});
      if(bytes!==chunk.bytes||digest.digest('hex')!==chunk.sha256)throw Error('업데이트 파일 검증에 실패했어요. 다시 확인을 눌러 주세요.');
     }
     this.emit({phase:'verifying',message:'받은 업데이트 파일을 검증하고 있어요…'});
     if(total!==manifest.bytes||head.toString()!=='MZ'||whole.digest('hex')!==manifest.sha256)throw Error('업데이트 파일 검증에 실패했어요. 다시 확인을 눌러 주세요.');await out.sync();
    }finally{await out.close()}
    if(signal.aborted)throw new DOMException('Aborted','AbortError');await fs.rename(temporary,file);temporary=null;
   }
   this.file=file;await atomicJSON(path.join(this.directory,'verified-release.json'),envelope);
   return this.emit({phase:'ready',downloaded:manifest.bytes,total:manifest.bytes,percent:100,message:this.recentFailure?'이전 자동 설치가 완료되지 않았어요. 다시 설치를 눌러 주세요.':'새 버전 '+manifest.version+' 설치 준비가 끝났어요.'});
  }catch(e){if(temporary)await fs.rm(temporary,{force:true}).catch(()=>{});return this.emit({phase:'error',message:publicError(e)})}
  finally{this.controller=null}
 }
 install(){if(this.installTask)return this.installTask;const task=this.runInstall().finally(()=>{if(this.installTask===task)this.installTask=null});this.installTask=task;return task}
 async verifyReady(){
  if(!this.supported||!this.manifest||!this.file||compareVersions(this.manifest.version,this.version)<=0)throw Error('설치 준비가 된 새 버전이 없어요. 먼저 업데이트를 확인하세요.');
  const envelope=JSON.parse(await fs.readFile(path.join(this.directory,'verified-release.json'),'utf8')),m=verifyManifest(envelope,this.publicKey);if(canonical(m)!==canonical(this.manifest))throw Error('업데이트 배포 정보가 변경됐어요. 다시 확인하세요.');
  const d=await fileDigest(this.file,m.bytes);if(!d.mz||d.bytes!==m.bytes||d.sha256!==m.sha256)throw Error('업데이트 파일 검증에 실패했어요. 다시 확인을 눌러 주세요.');
  if(!path.win32.isAbsolute(this.executable)||path.win32.basename(this.executable).toLowerCase()!=='coinlog review.exe'||/[\r\n\0"]/.test(this.executable))throw Error('자동 설치 위치를 확인하지 못했어요. 홈페이지 설치파일을 이용하세요.');
  return m;
 }
 async runInstall(){
  if(this.pending)return this.status();
  try{
   if(this.state.phase!=='ready')return this.status();const m=await this.verifyReady();this.emit({phase:'preparing',message:'작성 중인 기록과 작도를 저장하고 있어요…'});
   const result=await this.prepare();if(!result?.ok)return this.emit({phase:'ready',message:result?.reason||'작성 중인 내용을 마친 뒤 업데이트를 설치하세요.'});
   this.attempt={version:m.version,at:this.now()};await atomicJSON(path.join(this.directory,'attempt.json'),this.attempt);this.pending={file:this.file,manifest:m};
   this.emit({phase:'installing',message:'프로그램을 닫고 새 버전을 설치합니다. 설치 후 자동으로 다시 열려요.'});this.requestQuit();return this.status();
  }catch(e){return this.emit({phase:'error',message:publicError(e)})}
 }
 async launchPending(){
  if(!this.pending)return false;await this.verifyReady();
  const args=['/S','/COINLOGUPDATE',`/WAITPID=${this.pid}`,`/D=${path.win32.dirname(this.executable)}`];
  await new Promise((resolve,reject)=>{const child=this.spawnProcess(this.pending.file,args,{detached:true,stdio:'ignore',windowsHide:true,windowsVerbatimArguments:true});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve()})});this.pending=null;return true;
 }
 quitBlocked(){this.pending=null;return this.emit({phase:'ready',message:'기록 저장 또는 열려 있는 작업을 마친 뒤 업데이트를 설치하세요.'})}
 stop(){this.closed=true;this.controller?.abort()}
}
module.exports={UpdateService,verifyManifest,compareVersions,canonical,readBounded,fileDigest,ORIGIN,FEED,MAX_INSTALLER};
