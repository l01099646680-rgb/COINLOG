'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash,webcrypto}=require('node:crypto');
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
const hash=value=>createHash('sha256').update(value).digest('hex');
const token='synthetic_owner_token_at_least_32_characters',other='synthetic_other_token_at_least_32_characters',nextToken='synthetic_rotated_token_at_least_32_characters';
const legacy=(text='legacy')=>({format:'coinlog-encrypted',version:2,kdf:{name:'PBKDF2'},cipher:{name:'AES-GCM'},ciphertext:text});
const protectedData=(text='protected')=>({...legacy(text),stateSchema:3});
const legacyRecord=(data=legacy())=>({authHash:hash(token),revision:'legacy-revision',savedAt:'2026-12-12T00:00:00.000Z',data});
const deferred=()=>{let resolve;const promise=new Promise(done=>resolve=done);return {promise,resolve}};
function storage({r2=true,namespace,binding='PHOTOS'}={}){
 const kv=new Map(),objects=new Map(),calls=[],hooks={};let counter=0;
 const env={COINLOG:{get:async(key,type)=>{calls.push(['kv-get',key]);if(hooks.kvGet)await hooks.kvGet(key);const value=kv.get(key);return value===undefined?null:type==='json'?JSON.parse(value):value},put:async(key,value)=>{calls.push(['kv-put',key]);kv.set(key,value)}}};
 if(namespace!==undefined)env.RECORD_NAMESPACE=namespace;
 if(r2)env[binding]={
  get:async key=>{calls.push(['r2-get',key]);const saved=objects.get(key);if(hooks.get)await hooks.get(key,saved);return !saved?null:{etag:saved.etag,body:saved.raw,text:async()=>saved.raw}},
  head:async key=>{calls.push(['r2-head',key]);const saved=objects.get(key);return saved?{etag:saved.etag,size:Buffer.byteLength(saved.raw)}:null},
  put:async(key,raw,options={})=>{
   calls.push(['r2-put-attempt',key]);if(hooks.put)await hooks.put(key,raw,options);
   const saved=objects.get(key),condition=options.onlyIf;
   if(condition?.etagMatches&&saved?.etag!==condition.etagMatches)return null;
   if(condition?.etagDoesNotMatch==='*'&&saved)return null;
   if(condition instanceof Headers&&condition.get('If-None-Match')==='*'&&saved)return null;
   const text=typeof raw==='string'?raw:Buffer.from(raw).toString('utf8');
   const object={raw:text,etag:'etag-'+(++counter)};objects.set(key,object);calls.push(['r2-put',key]);return {etag:object.etag};
  }
 };
 return {env,kv,objects,calls,hooks,seed:record=>kv.set('coinlog:v2',JSON.stringify(record)),recordKey:()=>[...objects.keys()].find(key=>key.startsWith('records/'))};
}
(async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../server/coinlog-sync-worker.js'),'utf8'),{default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const call=(s,route='/data',method='GET',body,auth=token,host='sync.invalid')=>worker.fetch(new Request('https://'+host+route,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),s.env);
 const json=async response=>({status:response.status,...await response.json()});
 const post=(s,data,baseRevision,extra={})=>call(s,'/data','POST',{data,baseRevision,...extra});

 // No data is rewritten by a GET. The first protected write migrates using CAS,
 // preserves the legacy snapshot, and makes late old-worker KV writes harmless.
 const s=storage();s.seed(legacyRecord());const original=s.kv.get('coinlog:v2');
 assert.equal((await call(s,'/data','GET',undefined,null)).status,401);
 let response=await json(await call(s,'/capabilities'));assert.equal(response.recordProtocol,'r2-cas-v1');assert.equal(response.maxStateSchema,3);
 response=await json(await call(s));assert.equal(response.revision,'legacy-revision');assert.equal(s.objects.size,0);
 const migrated=await json(await post(s,protectedData(),'legacy-revision'));assert.equal(migrated.status,200);assert.equal(s.kv.get('coinlog:v2'),original);assert(s.recordKey());
 response=await json(await call(s));assert.equal(response.data.stateSchema,3);assert.equal(response.revision,migrated.revision);
 assert.equal((await post(s,legacy('downgrade'),migrated.revision)).status,426);assert.equal((await post(s,protectedData('stale'),'legacy-revision')).status,409);
 s.seed({...legacyRecord(legacy('late old worker write')),revision:'late-kv-revision'});assert.equal((await json(await call(s))).data.ciphertext,'protected');
 assert.equal((await call(s,'/data','GET',undefined,other)).status,401);

 // The original KV implementation allowed both concurrent writers to return200.
 // Here both requests read the same migration source, protected write commits
 // first, then the delayed legacy write must fail atomically at R2 commit time.
 const race=storage();race.seed(legacyRecord());let reads=0;const bothRead=deferred(),protectedCommitted=deferred();
 race.hooks.get=async key=>{if(key.startsWith('records/')&&++reads<=2){if(reads===2)bothRead.resolve();await bothRead.promise}};
 race.hooks.put=async(key,raw)=>{if(!key.startsWith('records/'))return;const data=JSON.parse(raw).data;if(data.ciphertext==='delayed legacy')await protectedCommitted.promise};
 const oldPromise=post(race,legacy('delayed legacy'),'legacy-revision');
 const protectedPromise=post(race,protectedData('protected winner'),'legacy-revision').then(result=>{protectedCommitted.resolve();return result});
 const [oldResult,newResult]=await Promise.all([oldPromise,protectedPromise]);assert.equal(newResult.status,200);assert.equal(oldResult.status,409);assert.equal((await json(await call(race))).data.ciphertext,'protected winner');
 assert.equal(race.calls.filter(row=>row[0]==='r2-put'&&row[1].startsWith('records/')).length,1);

 // If legacy wins the initial migration, the new client retries against its
 // revision and upgrades safely. No initial create is an unconditional put.
 const reverse=storage();reverse.seed(legacyRecord());let reverseReads=0;const reverseReady=deferred(),legacyCommitted=deferred();
 reverse.hooks.get=async key=>{if(key.startsWith('records/')&&++reverseReads<=2){if(reverseReads===2)reverseReady.resolve();await reverseReady.promise}};
 reverse.hooks.put=async(key,raw)=>{if(key.startsWith('records/')&&JSON.parse(raw).data.stateSchema===3)await legacyCommitted.promise};
 const legacyFirst=post(reverse,legacy('old winner'),'legacy-revision').then(result=>{legacyCommitted.resolve();return result});
 const newSecond=post(reverse,protectedData(),'legacy-revision');const [legacyWon,newLost]=await Promise.all([legacyFirst,newSecond]);assert.equal(legacyWon.status,200);assert.equal(newLost.status,409);
 reverse.hooks.get=null;reverse.hooks.put=null;const current=await json(await call(reverse));assert.equal((await post(reverse,protectedData('merged retry'),current.revision)).status,200);
 assert.equal((await json(await call(reverse))).data.stateSchema,3);

 // ETag races also protect an already-migrated object, even when the client
 // revision was unchanged by an out-of-band rewrite between read and commit.
 const beforeEtag=await json(await call(s)),canonicalBefore=s.objects.get(s.recordKey()).raw;
 s.hooks.put=async key=>{if(key===s.recordKey()){s.objects.set(key,{raw:canonicalBefore,etag:'external-new-etag'});s.hooks.put=null}};
 assert.equal((await post(s,protectedData('cannot overwrite'),beforeEtag.revision)).status,409);assert.equal((await json(await call(s))).data.ciphertext,'protected');

 // Unknown/malformed schemas never become a blank journal or weaken protection.
 for(const schema of [null,'3',0,1,4])assert.equal((await post(s,{...protectedData(),stateSchema:schema},migrated.revision)).status,400);
 const corrupt=storage();corrupt.seed(legacyRecord());await post(corrupt,protectedData(),'legacy-revision');const corruptKey=corrupt.recordKey();
 corrupt.objects.set(corruptKey,{raw:'broken-json',etag:'bad'});const kvBefore=corrupt.kv.get('coinlog:v2');assert.equal((await call(corrupt)).status,503);assert.equal((await post(corrupt,legacy(),null)).status,503);assert.equal(corrupt.kv.get('coinlog:v2'),kvBefore);
 const unavailable=storage();unavailable.seed(legacyRecord());unavailable.hooks.get=async()=>{throw Error('R2 unavailable')};assert.equal((await call(unavailable)).status,503);assert.equal((await post(unavailable,protectedData(),'legacy-revision')).status,503);assert.equal(unavailable.objects.size,0);
 const noR2=storage({r2:false});noR2.seed(legacyRecord());response=await json(await call(noR2,'/capabilities'));assert.equal(response.recordProtocol,undefined);assert.equal((await post(noR2,protectedData(),'legacy-revision')).status,426);assert.equal(noR2.kv.get('coinlog:v2'),JSON.stringify(legacyRecord()));

 // Rotation keeps the stable canonical key and applies the same CAS/schema gate.
 const rotation=storage();rotation.seed(legacyRecord());const initial=await json(await post(rotation,protectedData(),'legacy-revision'));const stableKey=rotation.recordKey();
 assert.equal((await call(rotation,'/rotate','POST',{data:legacy(),baseRevision:initial.revision,newAuthToken:nextToken})).status,426);
 const rotated=await json(await call(rotation,'/rotate','POST',{data:protectedData('new-key cipher'),baseRevision:initial.revision,newAuthToken:nextToken}));assert.equal(rotated.status,200);assert.equal(rotation.recordKey(),stableKey);assert.equal((await call(rotation)).status,401);assert.equal((await call(rotation,'/data','GET',undefined,nextToken)).status,200);
 assert.equal((await call(rotation,'/rotate','POST',{data:protectedData(),baseRevision:initial.revision,newAuthToken:other},nextToken)).status,409);

 // Existing photo keys/envelopes remain unchanged; authorization now observes
 // canonical rotation rather than a stale, retained KV auth hash.
 const photo=legacy('encrypted photo'),digest=hash(JSON.stringify(photo));assert.equal((await call(rotation,'/shots/'+digest,'PUT',photo,token)).status,401);assert.equal((await call(rotation,'/shots/'+digest,'PUT',photo,nextToken)).status,200);
 assert(rotation.objects.has('shots/'+hash(nextToken)+'/'+digest));assert.equal((await call(rotation,'/shots/'+digest,'HEAD',undefined,nextToken)).status,200);assert.equal(await (await call(rotation,'/shots/'+digest,'GET',undefined,nextToken)).text(),JSON.stringify(photo));
 assert.equal((await call(rotation,'/shots/'+digest,'PUT',{...photo,ciphertext:'tampered'},nextToken)).status,400);
 assert.equal((await call(rotation,'/shots/'+digest,'DELETE',undefined,nextToken)).status,404);
 const photosInUse=storage();photosInUse.seed({...legacyRecord(),storageMode:'r2-shots-v1'});const photoState=await json(await post(photosInUse,protectedData(),'legacy-revision',{storageMode:'r2-shots-v1'}));assert.equal(photoState.status,200);assert.equal((await call(photosInUse,'/rotate','POST',{data:protectedData(),baseRevision:photoState.revision,newAuthToken:nextToken,storageMode:'r2-shots-v1'})).status,409);

 // The actual production v2.1 installation uses COINLOG_SHOTS and shots/v1,
 // unlike the historical PHOTOS template. Preserve byte-identical images and
 // KV records before/after CAS migration; retries must not rewrite an image.
 const production=storage({binding:'COINLOG_SHOTS'}),productionRecord={...legacyRecord(),storageMode:'r2-shots-v1'};
 production.seed(productionRecord);const originalProduction=production.kv.get('coinlog:v2'),productionPhotoKey='shots/v1/'+digest;
 production.objects.set(productionPhotoKey,{raw:JSON.stringify(photo),etag:'original-photo-etag'});
 assert.equal((await call(production,'/shots/'+digest,'HEAD')).status,200);
 assert.equal(await (await call(production,'/shots/'+digest)).text(),JSON.stringify(photo));
 const priorPhoto=production.objects.get(productionPhotoKey),retry=await json(await call(production,'/shots/'+digest,'PUT',photo));assert.equal(retry.status,200);assert.equal(retry.existing,true);assert.equal(production.objects.get(productionPhotoKey),priorPhoto);
 assert.equal((await post(production,legacy('old inline'),'legacy-revision')).status,409);
 assert.equal((await post(production,protectedData('missing mode'),'legacy-revision')).status,409);
 assert.equal((await post(production,protectedData(),'legacy-revision',{storageMode:'unsupported'})).status,400);
 assert.equal(production.recordKey(),undefined);
 const productionMigration=await json(await post(production,protectedData('production migrated'),'legacy-revision',{storageMode:'r2-shots-v1'}));assert.equal(productionMigration.status,200);
 assert.equal(production.kv.get('coinlog:v2'),originalProduction);assert.equal(production.objects.get(productionPhotoKey),priorPhoto);
 assert.equal(await (await call(production,'/shots/'+digest)).text(),JSON.stringify(photo));assert.equal((await call(production,'/shots/'+digest,'HEAD')).status,200);
 assert.equal((await json(await call(production))).storageMode,'r2-shots-v1');
 assert.equal((await post(production,legacy('old manifest'),productionMigration.revision,{storageMode:'r2-shots-v1'})).status,426);
 assert.equal((await post(production,protectedData('lost refs'),productionMigration.revision,{storageMode:'inline'})).status,409);
 assert.equal((await call(production,'/rotate','POST',{data:protectedData(),baseRevision:productionMigration.revision,newAuthToken:nextToken,storageMode:'r2-shots-v1'})).status,409);
 const newPhoto=legacy('new production photo'),newDigest=hash(JSON.stringify(newPhoto));assert.equal((await call(production,'/shots/'+newDigest,'PUT',newPhoto)).status,200);assert.equal(production.objects.get('shots/v1/'+newDigest).raw,JSON.stringify(newPhoto));
 assert.equal((await call(production,'/shots/'+digest,'HEAD',undefined,other)).status,401);
 const inlineProduction=storage({binding:'COINLOG_SHOTS'});inlineProduction.seed(legacyRecord());assert.equal((await call(inlineProduction,'/rotate','POST',{data:legacy(),baseRevision:'legacy-revision',newAuthToken:nextToken,storageMode:'r2-shots-v1'})).status,409);
 assert.equal(inlineProduction.recordKey(),undefined);

 // If both bindings are present, every canonical/photo operation must use the
 // production bucket. A missing bucket must not accept R2/protected writes.
 production.env.PHOTOS={get:async()=>{throw Error('wrong bucket')},head:async()=>{throw Error('wrong bucket')},put:async()=>{throw Error('wrong bucket')}};
 assert.equal((await call(production)).status,200);assert.equal((await call(production,'/shots/'+digest,'HEAD')).status,200);
 const missingProduction=storage({r2:false});missingProduction.seed(productionRecord);
 assert.equal((await post(missingProduction,legacy(),'legacy-revision',{storageMode:'r2-shots-v1'})).status,503);assert.equal((await post(missingProduction,protectedData(),'legacy-revision',{storageMode:'r2-shots-v1'})).status,426);
 assert.equal((await call(missingProduction,'/shots/'+digest,'HEAD')).status,503);assert.equal(missingProduction.kv.get('coinlog:v2'),JSON.stringify(productionRecord));
 const fresh=storage({binding:'COINLOG_SHOTS'}),caps=await json(await call(fresh,'/capabilities','GET',undefined,null));assert.equal(caps.recordProtocol,'r2-cas-v1');assert.equal(caps.maxShotBytes,10*1024*1024);assert.equal(caps.migrationAutomatic,false);assert.equal(caps.storageMode,undefined);assert.equal(fresh.calls.length,0);
 const missingCaps=await json(await call(missingProduction,'/capabilities','GET',undefined,null));assert.equal(missingCaps.recordProtocol,undefined);assert.equal(missingCaps.maxStateSchema,undefined);

 // Stream limits are enforced while reading, even without Content-Length.
 // Invalid UTF-8 never silently replaces bytes in the encrypted JSON envelope.
 const rawRequest=(route,body,headers={})=>new Request('https://sync.invalid'+route,{method:route.startsWith('/shots/')?'PUT':'POST',headers:{Authorization:'Bearer '+token,...headers},body,duplex:'half'});
 const invalidUtf8=new Uint8Array([123,34,120,34,58,34,0xff,34,125]);assert.equal((await worker.fetch(rawRequest('/data',invalidUtf8),production.env)).status,400);
 assert.equal((await worker.fetch(rawRequest('/data','{}',{'Content-Length':String(24*1024*1024+1)}),production.env)).status,413);
 for(const [route,limit] of [['/data',24],['/shots/'+digest,10]]){
  let chunks=0,cancelled=false;const chunk=new Uint8Array(1024*1024);
  const body=new ReadableStream({pull(controller){chunks++;controller.enqueue(chunk)},cancel(){cancelled=true}});
  assert.equal((await worker.fetch(rawRequest(route,body),production.env)).status,413);assert.equal(cancelled,true);assert(chunks<=limit+2);
 }

 // Shared buckets isolate unrelated Worker hostnames by default. Explicit stable
 // namespace connects aliases and remains independent of the password identity.
 const namespaces=storage();const first=await json(await call(namespaces,'/data','POST',{data:protectedData(),baseRevision:null},token,'one.invalid'));assert.equal(first.status,200);
 assert.equal((await json(await call(namespaces,'/data','GET',undefined,token,'two.invalid'))).empty,true);
 assert.equal((await call(namespaces,'/data','POST',{data:protectedData('other journal'),baseRevision:null},other,'two.invalid')).status,200);assert.equal([...namespaces.objects.keys()].filter(k=>k.startsWith('records/')).length,2);
 const alias=storage({namespace:'coinlog-owner-journal'});await call(alias,'/data','POST',{data:protectedData(),baseRevision:null},token,'one.invalid');assert.equal((await json(await call(alias,'/data','GET',undefined,token,'alias.invalid'))).data.stateSchema,3);assert.equal([...alias.objects.keys()].filter(k=>k.startsWith('records/')).length,1);
 const invalid=storage({namespace:'../../bad'});assert.equal((await call(invalid,'/capabilities')).status,500);assert.equal((await post(invalid,protectedData(),null)).status,500);
 console.log('PASS guarded sync Worker: atomic CAS and non-destructive KV migration, mixed-version races, monotonic schema, production COINLOG_SHOTS and template PHOTOS identity, R2 mode/rotation guards, bounded streaming, fail-closed errors and stable namespaces');
})().catch(error=>{console.error(error);process.exitCode=1});
