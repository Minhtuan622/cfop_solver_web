// Diagnostic-only provenance and frozen protocol assertions.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
export const BASE='435757af7a19f80da1fe11ecc80cbb1bd10bbe30';
export const V2_SHA='87c75675a1b31d340f8bd57e5288d4c9a3821534544ab9107a9f59924bf21e6c';
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export const BASES={baseline:'http://127.0.0.1:43197',profile:'http://127.0.0.1:43198'};
export function frozenProtocol(bytes){
 assert.equal(digest(bytes),V2_SHA,'exact original v2 fixture file');
 const [p,...rows]=bytes.toString('utf8').trim().split('\n').map(JSON.parse);
 assert.equal(p.commit,BASE);assert.equal(p.type,'protocol');assert.equal(rows.length,6);
 const {type,sha,...fields}=p;assert.equal(digest(JSON.stringify(fields)),sha);
 const corpus=p.corpus;assert.equal(corpus.length,3);assert.equal(new Set(corpus).size,3);
 const order=corpus.flatMap((scramble,i)=>['cross','auto'].flatMap((opening,j)=>((i+j)%2?['precache','cold']:['cold','precache']).map(cohort=>({i,scramble,opening,cohort}))));
 assert.deepEqual(order,p.order);
 const plan=order.flatMap((item,n)=>(n%2===0?['baseline','profile']:['profile','baseline']).map(variant=>({...item,variant})));
 return {corpus,order,plan,device:p.device,rows};
}
export function validateFrozenPlan(p,expected){
 for(const name of ['corpus','order','plan','device'])assert.deepEqual(p[name],expected[name],`frozen ${name}`);
 assert.equal(p.baselineBase,BASES.baseline);assert.equal(p.profileBase,BASES.profile);
}
export function validateSolveRequest(req,{opening,inputState},id){
 assert.ok(Number.isSafeInteger(id)&&id>0);assert.equal(req.id,id);
 // solverRuntime includes preferredSlot:undefined, while f2lSlotOrder is omitted.
 // JSON artifact serialization drops undefined. Null or any selected slot/order fails.
 assert.equal(req.preferredSlot,undefined);assert.equal(req.f2lSlotOrder,undefined);assert.ok(!Object.hasOwn(req,'f2lSlotOrder'));
 const {preferredSlot,...actual}=req;
 assert.deepEqual(actual,{id,command:'solve',kind:'state',value:inputState,crossColor:'D',opening,lastLayer:'auto',openingDepth:8,openingFindResult:false,directNodeBudget:5000,excludedSlots:[]});
}
export async function verifyBuiltAsset(root,variant,expectedSha){
 const base=BASES[variant];assert.ok(base);
 assert.match(expectedSha,/^[0-9a-f]{64}$/);
 const dir=resolve(root,variant==='baseline'?'baseline':'instrumented');
 const pkg=readFileSync(resolve(dir,'packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm'));
 const dist=resolve(dir,'dist/public/assets');
 const names=readdirSync(dist).filter(n=>/^solver_wasm_bg-.+\.wasm$/.test(n));assert.equal(names.length,1);
 const built=readFileSync(resolve(dist,names[0]));assert.ok(built.subarray(0,8).equals(Buffer.from([0,97,115,109,1,0,0,0])));assert.equal(digest(pkg),expectedSha);assert.ok(pkg.equals(built),'generated and dist WASM must be byte-identical');
 const url=base+'/assets/'+names[0];const response=await fetch(url,{redirect:'error',cache:'no-store'});assert.equal(response.status,200);assert.equal(response.url,url);
 const served=Buffer.from(await response.arrayBuffer());assert.ok(built.equals(served),'HTTP response must equal generated/dist bytes');
 return {url,sha:digest(served),bytes:served.length,pkgSha:digest(pkg),distSha:digest(built),httpSha:digest(served)};
}
export function validateAssetManifest(asset,variant,sha){
 assert.match(sha,/^[0-9a-f]{64}$/);assert.equal(asset.sha,sha);for(const k of ['pkgSha','distSha','httpSha'])assert.equal(asset[k],sha);
 assert.ok(Number.isSafeInteger(asset.bytes)&&asset.bytes>8);
 const url=new URL(asset.url);assert.equal(url.origin,BASES[variant]);assert.match(url.pathname,/^\/assets\/solver_wasm_bg-.+\.wasm$/);assert.equal(url.search,'');assert.equal(url.hash,'');
}
export function validateRowIdentity(row,fixture,asset,first){
 validateSolveRequest(row.request,fixture,row.requestId);
 assert.ok([row.pageTimeOrigin,row.pageDispatch,row.pageReply].every(x=>Number.isFinite(x)&&x>=0)); assert.ok(row.pageReply>=row.pageDispatch);assert.ok(Math.abs(row.dispatchToReplyMs-(row.pageReply-row.pageDispatch))<0.001);
 assert.equal(row.allAttempts.length,row.repeat+1);assert.ok(row.allAttempts.every(a=>a.workerId===row.worker.id&&Number.isSafeInteger(a.id)&&a.id>0));
 const ids=row.allAttempts.map(a=>a.id);assert.equal(new Set(ids).size,ids.length);assert.equal(ids.at(-1),row.requestId);
 if(first){assert.equal(row.browserVersion,first.browserVersion);assert.deepEqual(row.allAttempts.slice(0,-1),first.allAttempts);}
 assert.match(row.browserVersion,/^\d+\.\d+\.\d+\.\d+$/);
 assert.equal(row.resourceEntries.length,1);const resource=row.resourceEntries[0];assert.equal(resource.name,asset.url);assert.equal(resource.decodedBodySize,asset.bytes);assert.equal(resource.responseStatus,200);
 assert.deepEqual(row.observedWasm,{url:asset.url,sha:asset.sha,bytes:asset.bytes});
 if(row.cohort==='precache'){
  const matches=row.cacheEvidence;assert.equal(matches.length,1);const cached=matches[0];assert.ok(cached.name.startsWith('workbox-precache'));const u=new URL(cached.url);assert.equal(u.origin+u.pathname,asset.url);assert.equal(cached.sha,asset.sha);assert.equal(cached.bytes,asset.bytes);
 }else assert.deepEqual(row.cacheEvidence,[]);
 for(const event of [...row.preclickRequests,...row.requests]){assert.equal(event.url,asset.url);assert.ok(event.event==='request'||event.event==='response');if(event.event==='response')assert.equal(event.status,200);}
 if(row.repeat===0){
  assert.equal(row.requests.length,2);assert.deepEqual(row.requests.map(e=>e.event),['request','response']);assert.equal(row.requests[1].fromServiceWorker,row.cohort==='precache');
  if(row.cohort==='precache'){assert.ok(row.preclickRequests.some(e=>e.event==='response'&&!e.fromServiceWorker));assert.equal(resource.transferSize,0);assert.equal(resource.deliveryType,'cache-storage');}
  else{assert.equal(row.preclickRequests.length,0);assert.ok(resource.transferSize>0);}
 }else{
  assert.ok(first);assert.equal(row.requests.length,0);assert.deepEqual(row.observedWasm,first.observedWasm);assert.deepEqual(row.cacheEvidence,first.cacheEvidence);assert.deepEqual(row.resourceEntries,first.resourceEntries);assert.deepEqual(row.preclickRequests,first.preclickRequests);
 }
}
