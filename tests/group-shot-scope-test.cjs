'use strict';
const assert=require('node:assert/strict'),harness=require('./review-inline-harness.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+afoQAAAAASUVORK5CYII=';
let h;
(async()=>{
 h=await harness();const {w,q,api,flush}=h;w.TextDecoder=TextDecoder;
 const stamp='2026-11-20T00:00:00.000Z',base=api.records()[0],group=(id,name)=>({id,name,updatedAt:stamp});
 const records=[{...base,id:'one',reviewGroup:group('range-a','첫 구간')},{...base,id:'two',dir:'short',date:'2026-11-19T09:00:00.000Z',reviewGroup:group('range-a','첫 구간')},{...base,id:'three',reviewGroup:group('range-b','다음 구간')}];
 api.replace(records);w.periodSet('mode','all');
 const capture={reviewScope:'group',reviewGroupId:'range-a',reviewGroupName:'첫 구간'};
 const whole=await w.addReviewShot('one',image,capture),duplicate=await w.addReviewShot('one',image,capture),individual=await w.addReviewShot('one',image,{reviewScope:'trade'});
 assert.equal(duplicate.id,whole.id);assert.equal(duplicate.added,false);assert.notEqual(whole.id,individual.id,'identical pixels in group and trade reviews have separate scope');
 await w.addShot('two',image);let stored=await api.getShotRecords('one');
 assert.equal(stored.find(s=>s.id===whole.id).reviewGroupId,'range-a');assert.equal(stored.find(s=>s.id===individual.id).reviewScope,'trade');assert.equal((await api.getShotRecords('two'))[0].reviewScope,'trade','new manual attachments belong to their individual trade');
 const legacy={id:'legacy-capture',data:image,updatedAt:stamp},otherGroup={id:'old-range',data:image,updatedAt:stamp,reviewScope:'group',reviewGroupId:'range-old',reviewGroupName:'이전 구간'};
 await api.idbSet('one',[...stored,legacy,otherGroup]);await api.renderList();
 let gallery=q('[data-group-shots="range-a"]');const section=kind=>gallery.querySelector('[data-review-shot-scope="'+kind+'"]');
 assert.equal(section('group').querySelectorAll('img').length,1);assert.equal(section('trade').querySelectorAll('img').length,2);assert.equal(section('legacy').querySelectorAll('img').length,2);
 assert(section('trade').textContent.includes('BTC · 롱 · 2026-11-19 17:00'));assert(section('trade').textContent.includes('BTC · 숏 · 2026-11-19 18:00'));
 assert(section('legacy').textContent.includes('다른 구간 복기 · 이전 구간'));assert(section('legacy').textContent.includes('구분 미지정'));assert(!section('group').textContent.includes('이전 구간'));
 assert.equal((await api.getShotRecords('one')).find(s=>s.id==='legacy-capture').reviewScope,undefined,'viewing a gallery must never infer an old capture scope');
 section('trade').querySelector('button.group-shot-item').click();assert(q('.lightbox img'));q('.lightbox').remove();
 // A regrouped owner keeps its original screenshot identity and capture group.
 api.replace(api.records().map(t=>t.id==='one'?{...t,reviewGroup:group('range-b','다음 구간')}:t));await api.renderList();gallery=q('[data-group-shots="range-b"]');
 assert.equal(section('group').querySelectorAll('img').length,0);assert.equal(section('legacy').querySelectorAll('img').length,3);assert(section('legacy').textContent.includes('다른 구간 복기 · 첫 구간'));
 assert.equal((await api.getShotRecords('one')).find(s=>s.id===whole.id).reviewGroupId,'range-a');
 api.replace(records);await api.renderList();gallery=q('[data-group-shots="range-a"]');
 // Each subsection expands independently and includes the true owning trade.
 for(let i=0;i<5;i++)await w.addShot('two',image);await w.renderGroupShots('range-a');
 assert.equal(section('trade').querySelectorAll('img').length,3);section('trade').querySelector('button.mini-btn').click();await flush();
 assert.equal(section('trade').querySelectorAll('img').length,7);assert.equal(section('group').querySelectorAll('img').length,1);assert.equal(section('legacy').querySelectorAll('img').length,2);
 assert.equal(section('trade').querySelectorAll('[data-shot-owner="two"]').length,6);
 // Sanitizers, backup import and overwrite preserve scope and IDs, without blessing invalid tags.
 const backup=plain(await api.buildBackupPayload()),imported=w.validateBackupData(backup),normalized=api.normalizeState(backup);
 const metadata=state=>Object.fromEntries(Object.entries(state.shots).map(([id,shots])=>[id,shots.map(s=>({id:s.id,...w.shotReviewMetadata(s)}))]));
 assert.deepEqual(plain(metadata(imported)),plain(metadata(backup)));assert.deepEqual(plain(metadata(normalized)),plain(metadata(backup)));
 assert.deepEqual(plain(metadata(w.makeOverwriteState({trades:records},backup))),plain(metadata(backup)));
 assert.deepEqual(plain(w.shotReviewMetadata({reviewScope:'group',reviewGroupId:'<unsafe>'})),{});assert.deepEqual(plain(w.shotReviewMetadata({reviewScope:'trade',reviewGroupId:'range-a'})),{reviewScope:'trade'});
 // Older clients must not erase known metadata from the same immutable screenshot ID.
 const oldClient=plain(backup);for(const items of Object.values(oldClient.shots))for(const shot of items){delete shot.reviewScope;delete shot.reviewGroupId;delete shot.reviewGroupName;shot.updatedAt='2099-01-01T00:00:00.000Z'}
 assert.deepEqual(plain(metadata(w.mergeStates(backup,oldClient))),plain(metadata(backup)));assert.deepEqual(plain(metadata(w.mergeStates(oldClient,backup))),plain(metadata(backup)));
 const target=backup.shots.one.find(s=>s.id===whole.id);assert.equal(w.sameShotRecords([target],[{id:target.id,data:target.data,updatedAt:target.updatedAt}]),false,'metadata-only differences must be written to IndexedDB');
 await w.persistState(imported,false);assert.deepEqual(plain(metadata(await w.collectLocalState())),plain(metadata(backup)));
 // Preserve metadata through encrypted R2 upload, persisted references, uncached hydrate and export.
 const config={url:'https://scope-sync.invalid',key:'TEST_SCOPE_ONLY_SECRET'};w.localStorage.setItem('coinSyncUrl',config.url);w.localStorage.setItem('coinSyncKey_v2',config.key);
 const objects=new Map();let downloads=0;
 w.fetch=async(raw,options={})=>{const digest=String(raw).split('/shots/')[1];assert(digest,'only screenshot storage is requested');if(options.method==='PUT'){objects.set(digest,options.body);return new Response('{}',{status:200})}if(options.method==='HEAD')return new Response(null,{status:objects.has(digest)?200:404});downloads++;return new Response(objects.get(digest),{status:objects.has(digest)?200:404})};
 const remote=await w.prepareR2State(backup,config);assert(Object.values(remote.shots).flat().every(s=>s.data.startsWith('r2:')));assert.deepEqual(plain(metadata(remote)),plain(metadata(backup)));
 await w.persistState(remote,false);const readBack=await w.collectLocalState();assert.deepEqual(plain(metadata(readBack)),plain(metadata(backup)));assert.equal(readBack.shots.one.find(s=>s.id===whole.id).data,remote.shots.one.find(s=>s.id===whole.id).data);
 const ref=remote.shots.one[0].data;await w.idbDel(w.r2CacheKey(config,ref));const hydrated=await w.getShots('one');assert.equal(downloads,1);assert(hydrated.every(s=>s.data===image));assert.equal(hydrated.find(s=>s.id===whole.id).reviewGroupId,'range-a');
 assert.deepEqual(plain(metadata(await api.buildBackupPayload())),plain(metadata(backup)));
 await api.renderList();gallery=q('[data-group-shots="range-a"]');await flush();assert.equal(section('group').querySelectorAll('img').length,1);assert.equal(section('legacy').querySelectorAll('img').length,2);
 assert.deepEqual(h.errors,[]);h.dom.window.close();console.log('PASS group screenshot scopes: separate group/trade/legacy galleries, owner captions, independent pagination, regrouping, stable IDs, scope-aware dedup, backup/import/overwrite/merge, old-client preservation, metadata writes, encrypted R2 references/hydration/export and reopen');
})().catch(error=>{h?.dom.window.close();console.error(error);process.exitCode=1});
