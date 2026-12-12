/** COINLOG R2 preparation, v2.1
 * Bindings: COINLOG (existing KV), COINLOG_SHOTS (private R2 bucket).
 * Existing encrypted /data and /rotate remain compatible.
 * Screenshots are encrypted by the client before upload. Never enable public R2 access.
 * Deploying this Worker does NOT migrate existing data.
 */
const RECORD_KEY = 'coinlog:v2';
const LEGACY_AUTH_KEY = 'coinlog:v2:auth';
const LEGACY_DATA_KEY = 'coinlog:v2:data';
const MAX_BODY_BYTES = 24 * 1024 * 1024;
const MAX_SHOT_BYTES = 10 * 1024 * 1024;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) {
      const status = error && error.status;
      if ([400, 413].includes(status)) return reply({ok:false,error:error.message},status);
      return reply({ok:false,error:'Storage request failed. Retry without deleting local data.'},503);
    }
  },
};
async function handle(request, env) {
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:CORS});
  const path = new URL(request.url).pathname;
  const shotMatch = /^\/shots\/([a-f0-9]{64})$/.exec(path);
  if (!['/data','/rotate','/capabilities'].includes(path) && !shotMatch)
    return reply({ok:false,error:'Not found'},404);
  const allowed = shotMatch ? ['GET','HEAD','PUT'] : path === '/rotate' ? ['POST'] : path === '/capabilities' ? ['GET'] : ['GET','POST'];
  if (!allowed.includes(request.method)) return reply({ok:false,error:'Method not allowed'},405);
  if (!env.COINLOG) return reply({ok:false,error:"KV binding 'COINLOG' missing"},500);
  const token = bearerToken(request.headers.get('Authorization'));
  if (!token) return reply({ok:false,error:'Authorization required'},401);
  const authHash = await sha256Hex(token);
  const current = await loadRecord(env.COINLOG);
  if (current && current.authHash !== authHash) return reply({ok:false,error:'Unauthorized'},401);

  if (path === '/capabilities') {
    if (!current) return reply({ok:false,error:'Complete initial journal sync first'},409);
    return reply({ok:true,version:'2.1-r2',screenshots:!!env.COINLOG_SHOTS,
      screenshotProtocol:'encrypted-envelope-sha256-v1',maxShotBytes:MAX_SHOT_BYTES,
      storageMode:current.storageMode || 'inline',migrationAutomatic:false});
  }
  if (shotMatch) {
    if (!current) return reply({ok:false,error:'Complete initial journal sync first'},409);
    if (!env.COINLOG_SHOTS) return reply({ok:false,error:"R2 binding 'COINLOG_SHOTS' missing"},503);
    const digest = shotMatch[1], key = 'shots/v1/' + digest;
    if (request.method === 'HEAD') {
      const object = await env.COINLOG_SHOTS.head(key);
      return new Response(null,{status:object?200:404,headers:CORS});
    }
    if (request.method === 'GET') {
      const object = await env.COINLOG_SHOTS.get(key);
      if (!object) return reply({ok:false,error:'Screenshot not found'},404);
      return new Response(object.body,{headers:{...CORS,'Content-Type':'application/json; charset=utf-8'}});
    }
    const raw = await boundedBytes(request,MAX_SHOT_BYTES);
    // The URL is the SHA-256 of the exact encrypted JSON bytes, NOT the plaintext image.
    if (await sha256Hex(raw) !== digest) return reply({ok:false,error:'Screenshot checksum mismatch'},400);
    const envelope = parseJSON(raw);
    if (!validEnvelope(envelope)) return reply({ok:false,error:'Encrypted screenshot envelope required'},400);
    // Content-addressed keys make retries idempotent without overwriting other images.
    const prior = await env.COINLOG_SHOTS.head(key);
    if (prior) return reply({ok:true,id:digest,bytes:prior.size,existing:true});
    await env.COINLOG_SHOTS.put(key,raw,{httpMetadata:{contentType:'application/json'},onlyIf:{etagDoesNotMatch:'*'}});
    return reply({ok:true,id:digest,bytes:raw.byteLength});
  }
  if (path === '/data' && request.method === 'GET') {
    if (!current || !current.data) return reply({ok:true,empty:true,revision:null,data:null});
    return reply({ok:true,empty:false,revision:current.revision||null,savedAt:current.savedAt||null,
      data:current.data,storageMode:current.storageMode||'inline'});
  }
  const body = parseJSON(await boundedBytes(request,MAX_BODY_BYTES));
  if (!validEnvelope(body && body.data)) return reply({ok:false,error:'Encrypted COINLOG v2 data required'},400);
  const currentRevision = current && current.revision ? current.revision : null;
  if (currentRevision !== (body.baseRevision || null)) return reply({ok:false,error:'Revision conflict',revision:currentRevision},409);
  const mode = body.storageMode || 'inline';
  if (!['inline','r2-shots-v1'].includes(mode)) return reply({ok:false,error:'Unsupported storage mode'},400);
  // Once migrated, an old client must never overwrite a manifest with a legacy snapshot.
  if (current && current.storageMode === 'r2-shots-v1' && mode !== 'r2-shots-v1')
    return reply({ok:false,error:'Update this COINLOG app before syncing R2 records'},409);
  if (mode === 'r2-shots-v1' && !env.COINLOG_SHOTS) return reply({ok:false,error:'R2 storage is not connected'},503);
  let nextAuthHash = authHash;
  if (path === '/rotate') {
    if (!current) return reply({ok:false,error:'Nothing to rotate'},409);
    // Re-encryption of every referenced image needs a separately verified migration flow.
    if (current.storageMode === 'r2-shots-v1' || mode === 'r2-shots-v1')
      return reply({ok:false,error:'R2 screenshot key rotation is not enabled yet'},409);
    const nextToken = bearerToken('Bearer '+String(body.newAuthToken||''));
    if (!nextToken) return reply({ok:false,error:'New authorization required'},400);
    nextAuthHash = await sha256Hex(nextToken);
  }
  const record = {authHash:nextAuthHash,revision:crypto.randomUUID(),savedAt:new Date().toISOString(),data:body.data};
  if (mode !== 'inline') record.storageMode = mode;
  // Preserve the existing KV record layout; no deletion or automatic migration.
  await env.COINLOG.put(RECORD_KEY,JSON.stringify(record));
  return reply({ok:true,revision:record.revision,savedAt:record.savedAt});
}
async function loadRecord(kv) {
  const record = await kv.get(RECORD_KEY,'json');
  if (record && record.authHash) return record;
  const authHash = await kv.get(LEGACY_AUTH_KEY);
  const saved = authHash ? await kv.get(LEGACY_DATA_KEY,'json') : null;
  if (!authHash) return null;
  return {authHash,revision:saved&&saved.revision?saved.revision:null,
    savedAt:saved&&saved.savedAt?saved.savedAt:null,data:saved&&saved.data?saved.data:null};
}
function bearerToken(header) {
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,})$/i.exec(header||'');
  return match ? match[1] : '';
}
function validEnvelope(data) {
  return Boolean(data && data.format==='coinlog-encrypted' && data.version===2 &&
    data.kdf && data.kdf.name==='PBKDF2' && data.cipher && data.cipher.name==='AES-GCM' &&
    typeof data.ciphertext==='string' && data.ciphertext.length>0);
}
async function boundedBytes(request,limit) {
  if (Number(request.headers.get('Content-Length')||0)>limit) throw failure(413,'Payload too large');
  if (!request.body) throw failure(400,'Missing request body');
  const reader=request.body.getReader(),chunks=[];let total=0;
  try {
    while (true) {
      const {value,done}=await reader.read();if(done)break;total+=value.byteLength;
      if(total>limit){await reader.cancel();throw failure(413,'Payload too large')}
      chunks.push(value);
    }
  } finally {reader.releaseLock()}
  const result=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength}
  return result;
}
function parseJSON(bytes) {
  try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
  catch(e){throw failure(400,'Invalid JSON')}
}
function failure(status,message){const error=new Error(message);error.status=status;return error}
async function sha256Hex(value) {
  const input=typeof value==='string'?new TextEncoder().encode(value):value;
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',input));
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
}
function reply(data,status=200) {
  return new Response(JSON.stringify(data),{status,headers:{...CORS,'Content-Type':'application/json; charset=utf-8'}});
}
