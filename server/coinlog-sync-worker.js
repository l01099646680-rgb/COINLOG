/**
 * COINLOG encrypted sync Worker — conditional record writes.
 * Keep the existing COINLOG KV and PHOTOS R2 bindings and existing Worker URL.
 * Existing KV records are read as migration sources and are never removed.
 *
 * RECORD_NAMESPACE is an optional stable journal identifier. When several
 * hostnames (custom domain and workers.dev) serve the SAME journal, configure
 * the same RECORD_NAMESPACE before migration. Otherwise each hostname gets an
 * isolated namespace, avoiding collisions when Workers share a PHOTOS bucket.
 * Never derive this namespace from a password/auth hash: rotation must retain it.
 */
const RECORD_KEY='coinlog:v2';
const LEGACY_AUTH_KEY='coinlog:v2:auth';
const LEGACY_DATA_KEY='coinlog:v2:data';
const MAX_BODY_BYTES=24*1024*1024;
const MAX_PHOTO_BYTES=10*1024*1024;
const MAX_STATE_SCHEMA=3;
const RECORD_PROTOCOL='r2-cas-v1';
const CORS={
 'Access-Control-Allow-Origin':'*',
 'Access-Control-Allow-Methods':'GET, POST, PUT, HEAD, OPTIONS',
 'Access-Control-Allow-Headers':'Authorization, Content-Type',
 'Access-Control-Max-Age':'86400',
 'Cache-Control':'no-store',
};

export default {
 async fetch(request,env){
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:CORS});
  try{return await handle(request,env)}catch(error){
   // Storage failures must never look like an empty journal or trigger KV writes.
   const status=Number.isInteger(error?.status)?error.status:503;
   return reply({ok:false,error:error?.publicMessage||'Record storage is unavailable; existing data was not replaced'},status);
  }
 }
};

async function handle(request,env){
 const url=new URL(request.url),ready=!!(env.COINLOG&&env.PHOTOS);
 if(url.pathname==='/health'&&request.method==='GET')return reply({ok:true,service:'coinlog-sync',version:'3.0',kv:!!env.COINLOG,r2:!!env.PHOTOS,protectedRecords:ready});
 if(url.pathname==='/capabilities'&&request.method==='GET'){
  if(ready)recordNamespace(env,url); // A broken namespace is not a usable capability.
  return reply({ok:true,screenshots:ready,screenshotProtocol:'encrypted-envelope-sha256-v1',...(ready?{recordProtocol:RECORD_PROTOCOL,maxStateSchema:MAX_STATE_SCHEMA}:{})});
 }
 if(!env.COINLOG)return reply({ok:false,error:"KV binding 'COINLOG' missing"},500);
 if(url.pathname.startsWith('/shots/'))return photos(request,env,url);
 if(!['/data','/rotate'].includes(url.pathname))return reply({ok:false,error:'Not found'},404);
 if((url.pathname==='/data'&&!['GET','POST'].includes(request.method))||(url.pathname==='/rotate'&&request.method!=='POST'))return reply({ok:false,error:'Method not allowed'},405);
 const token=bearerToken(request.headers.get('Authorization'));if(!token)return reply({ok:false,error:'Authorization required'},401);
 const authHash=await sha256Hex(token),loaded=await loadRecord(env,url),current=loaded.record;
 if(current&&current.authHash!==authHash)return reply({ok:false,error:'Unauthorized'},401);
 if(url.pathname==='/data'&&request.method==='GET'){
  if(!current||!current.data)return reply({ok:true,empty:true,revision:null,data:null,...(ready?{recordProtocol:RECORD_PROTOCOL,maxStateSchema:MAX_STATE_SCHEMA}:{})});
  return reply({ok:true,empty:false,revision:current.revision||null,savedAt:current.savedAt||null,data:current.data,...(current.storageMode?{storageMode:current.storageMode}:{}),...(ready?{recordProtocol:RECORD_PROTOCOL,maxStateSchema:MAX_STATE_SCHEMA}:{})});
 }
 const body=await readJson(request,MAX_BODY_BYTES);
 if(!validEnvelope(body?.data))return reply({ok:false,error:'Supported encrypted COINLOG v2 envelope required'},400);
 const incomingSchema=stateSchema(body.data),minimum=Math.max(stateSchema(current?.data),current?.minimumStateSchema||2);
 if(incomingSchema<minimum)return reply({ok:false,error:'Update this COINLOG app before syncing protected records',minimumStateSchema:minimum},426);
 if(incomingSchema>=3&&!env.PHOTOS)return reply({ok:false,error:'Protected records require the R2 conditional-write server',requiredRecordProtocol:RECORD_PROTOCOL},426);
 const currentRevision=current?.revision||null,baseRevision=body.baseRevision||null;
 if(baseRevision!==currentRevision)return reply({ok:false,error:'Revision conflict',revision:currentRevision},409);
 let nextAuthHash=authHash;
 if(url.pathname==='/rotate'){
  if(current?.storageMode==='r2-shots-v1')return reply({ok:false,error:'Key rotation with R2 photos is not supported'},409);
  if(!current)return reply({ok:false,error:'Nothing to rotate'},409);
  const next=bearerToken('Bearer '+String(body.newAuthToken||''));if(!next)return reply({ok:false,error:'New authorization required'},400);
  nextAuthHash=await sha256Hex(next);
 }
 const nextRecord={authHash:nextAuthHash,revision:crypto.randomUUID(),savedAt:new Date().toISOString(),data:body.data,minimumStateSchema:Math.max(minimum,incomingSchema),...((body.storageMode==='r2-shots-v1'||current?.storageMode==='r2-shots-v1')?{storageMode:'r2-shots-v1'}:{})};
 if(env.PHOTOS){
  // R2 evaluates this condition atomically at commit time. GET→compare→KV.put
  // is insufficient: two concurrent requests can both pass that old check.
  const onlyIf=loaded.etag?{etagMatches:loaded.etag}:new Headers({'If-None-Match':'*'});
  const written=await env.PHOTOS.put(loaded.key,JSON.stringify(nextRecord),{onlyIf,httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
  if(!written){
   const latest=await loadRecord(env,url);
   if(latest.record&&latest.record.authHash!==authHash)return reply({ok:false,error:'Unauthorized'},401);
   return reply({ok:false,error:'Revision conflict',revision:latest.record?.revision||null},409);
  }
 }else{
  // Legacy-only installations retain their existing behavior until R2 is bound.
  // They never advertise or accept the protected-record protocol.
  await env.COINLOG.put(RECORD_KEY,JSON.stringify(nextRecord));
 }
 return reply({ok:true,revision:nextRecord.revision,savedAt:nextRecord.savedAt,...(ready?{recordProtocol:RECORD_PROTOCOL,maxStateSchema:MAX_STATE_SCHEMA}:{})});
}

function recordNamespace(env,url){
 const value=env.RECORD_NAMESPACE;
 if(value===undefined||value===null||value==='')return 'host:'+url.hostname.toLowerCase();
 if(typeof value!=='string'||!/^[-A-Za-z0-9_.]{1,128}$/.test(value))throw publicError('RECORD_NAMESPACE must be a stable journal identifier',500);
 return 'configured:'+value;
}
async function canonicalKey(env,url){return 'records/coinlog-v3/'+await sha256Hex(recordNamespace(env,url))}
async function loadRecord(env,url){
 const key=env.PHOTOS?await canonicalKey(env,url):null;
 if(env.PHOTOS){
  const stored=await env.PHOTOS.get(key);
  if(stored!==null){
   if(!stored||typeof stored.text!=='function'||typeof stored.etag!=='string'||!stored.etag)throw publicError('Protected record storage is invalid; recovery is required',503);
   let record;try{record=JSON.parse(await stored.text())}catch{throw publicError('Protected record storage is invalid; recovery is required',503)}
   validateStoredRecord(record,true);
   return {record,etag:stored.etag,key};
  }
 }
 const record=await loadLegacyRecord(env.COINLOG);
 if(record)validateStoredRecord(record,false);
 return {record,etag:null,key};
}
async function loadLegacyRecord(kv){
 const record=await kv.get(RECORD_KEY,'json');
 if(record!==null&&record!==undefined){if(!record||typeof record!=='object'||!record.authHash)throw publicError('Legacy record storage is invalid; recovery is required',503);return record}
 const authHash=await kv.get(LEGACY_AUTH_KEY),saved=authHash?await kv.get(LEGACY_DATA_KEY,'json'):null;
 if(!authHash)return null;
 return {authHash,revision:saved?.revision||null,savedAt:saved?.savedAt||null,data:saved?.data||null,...(saved?.storageMode?{storageMode:saved.storageMode}:{})};
}
function validateStoredRecord(record,canonical){
 if(!record||typeof record!=='object'||typeof record.authHash!=='string'||!/^[a-f0-9]{64}$/.test(record.authHash))throw publicError('Stored record identity is invalid; recovery is required',503);
 if(record.data!==null&&record.data!==undefined&&!validEnvelope(record.data))throw publicError('This server cannot read the stored record schema; update the server before syncing',426);
 if(canonical&&(!record.data||typeof record.revision!=='string'||!record.revision))throw publicError('Protected record storage is invalid; recovery is required',503);
 if(Object.hasOwn(record,'minimumStateSchema')&&(![2,3].includes(record.minimumStateSchema)||record.minimumStateSchema!==stateSchema(record.data)))throw publicError('Stored record schema protection is invalid; recovery is required',426);
}
function stateSchema(data){return data&&Object.hasOwn(data,'stateSchema')?data.stateSchema:2}
function validEnvelope(data){return !!(data&&typeof data==='object'&&data.format==='coinlog-encrypted'&&data.version===2&&[2,3].includes(stateSchema(data))&&data.kdf?.name==='PBKDF2'&&data.cipher?.name==='AES-GCM'&&typeof data.ciphertext==='string'&&data.ciphertext.length)}
function bearerToken(header){return /^Bearer\s+([A-Za-z0-9_-]{32,})$/i.exec(header||'')?.[1]||''}
function publicError(message,status){return Object.assign(new Error(message),{publicMessage:message,status})}
async function readJson(request,limit){
 if(Number(request.headers.get('Content-Length')||0)>limit)throw publicError('Payload too large',413);
 const raw=await request.text();if(new TextEncoder().encode(raw).length>limit)throw publicError('Payload too large',413);
 try{return JSON.parse(raw)}catch{throw publicError('Invalid JSON',400)}
}
async function sha256Hex(value){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...CORS,'Content-Type':'application/json; charset=utf-8'}})}
async function photos(request,env,url){
 const digest=url.pathname.slice(7);if(!/^[a-f0-9]{64}$/.test(digest)||!['GET','PUT','HEAD'].includes(request.method))return reply({ok:false,error:'Not found'},404);
 const token=bearerToken(request.headers.get('Authorization'));if(!token)return reply({ok:false,error:'Authorization required'},401);
 const authHash=await sha256Hex(token),{record}=await loadRecord(env,url);if(!record||record.authHash!==authHash)return reply({ok:false,error:'Unauthorized'},401);
 if(!env.PHOTOS)return reply({ok:false,error:'R2 PHOTOS binding is not configured'},503);
 const key='shots/'+authHash+'/'+digest;
 if(request.method==='PUT'){
  if(Number(request.headers.get('Content-Length')||0)>MAX_PHOTO_BYTES)return reply({ok:false,error:'Photo too large'},413);
  const raw=await request.text();if(new TextEncoder().encode(raw).length>MAX_PHOTO_BYTES)return reply({ok:false,error:'Photo too large'},413);
  let data;try{data=JSON.parse(raw)}catch{return reply({ok:false,error:'Invalid encrypted photo'},400)}
  if(!validEnvelope(data)||stateSchema(data)!==2||await sha256Hex(raw)!==digest)return reply({ok:false,error:'Invalid encrypted photo'},400);
  await env.PHOTOS.put(key,raw,{httpMetadata:{contentType:'application/json'}});return reply({ok:true});
 }
 const object=request.method==='HEAD'?await env.PHOTOS.head(key):await env.PHOTOS.get(key);if(!object)return reply({ok:false,error:'Not found'},404);
 return new Response(request.method==='HEAD'?null:object.body,{headers:{...CORS,'Content-Type':'application/json','Cache-Control':'private, no-store'}});
}
