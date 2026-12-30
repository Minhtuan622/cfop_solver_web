// Future diagnostic artifact verifier. Output timing attribution only if all
// replay, cache, identity, marker/order and paired-overhead gates pass.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {validateWorkerProfile} from './validate-stage-marks.mjs';
import {frozenProtocol,validateFrozenPlan,validateAssetManifest,validateRowIdentity} from './profile-evidence.mjs';
export const median=values=>{assert.ok(values.length&&values.every(Number.isFinite));const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;};
export function pairedOverheadGate(base,profile,{medianFloor,medianPercent,individualFloor,individualPercent}){
 assert.equal(base.length,profile.length);assert.ok(base.length===3&&base.every(x=>x>=0&&Number.isFinite(x))&&profile.every(x=>x>=0&&Number.isFinite(x)));
 const differences=base.map((x,i)=>profile[i]-x),absolute=differences.map(Math.abs);
 const medianLimit=Math.max(medianFloor,median(base)*medianPercent/100);
 const individualLimits=base.map(x=>Math.max(individualFloor,x*individualPercent/100));
 return {base,profile,differences,medianAbsDifference:median(absolute),medianLimit,individualLimits,passed:median(absolute)<=medianLimit&&absolute.every((x,i)=>x<=individualLimits[i])};
}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const key=(r)=>[r.i,r.opening,r.cohort,r.variant,r.repeat].join('/');
function analyze(path,fixturePath){
 const entries=readFileSync(path,'utf8').trim().split('\n').map(JSON.parse),p=entries.shift();
 assert.equal(p.type,'protocol');const {type,sha,...actualProtocol}=p;assert.equal(sha,hash(actualProtocol));
 assert.equal(p.commit,'435757af7a19f80da1fe11ecc80cbb1bd10bbe30');assert.equal(p.plan.length,24);assert.equal(entries.length,48);
 const fixtureBytes=readFileSync(fixturePath);assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'87c75675a1b31d340f8bd57e5288d4c9a3821534544ab9107a9f59924bf21e6c','exact v2 fixture artifact digest');
 const frozen=frozenProtocol(fixtureBytes);validateFrozenPlan(p,frozen);assert.notEqual(p.baselineWasmSha,p.profileWasmSha);validateAssetManifest(p.assets.baseline,'baseline',p.baselineWasmSha);validateAssetManifest(p.assets.profile,'profile',p.profileWasmSha);
 const fixtures=frozen.rows;assert.equal(fixtures.length,6);assert.ok(fixtures.every(r=>r.verified&&r.independentRustStickerMatch));
 const expected=new Map(fixtures.map(r=>[`${r.i}/${r.opening}`,r]));assert.equal(expected.size,6);
 const map=new Map(),stages=new Map();
 for(const [index,row] of entries.entries()){
  const plan=p.plan[Math.floor(index/2)];assert.ok(plan&&Object.entries(plan).every(([k,v])=>row[k]===v));assert.equal(row.repeat,index%2);
  assert.equal(row.type,'measurement');assert.equal(row.verified,true);assert.ok(!map.has(key(row)));map.set(key(row),row);
  const fixture=expected.get(`${row.i}/${row.opening}`);assert.ok(fixture);
  validateRowIdentity(row,fixture,p.assets[row.variant],row.repeat===1?map.get(key({...row,repeat:0})):undefined);assert.equal(row.browserVersion,entries[0].browserVersion);assert.equal(row.resultSha,fixture.resultSha);assert.equal(row.traceCount,fixture.traceCount);
  assert.equal(row.controller,row.cohort==='precache');assert.equal(row.cachedBefore,row.cohort==='precache');assert.equal(row.workerInstances,1);assert.equal(row.worker.terminated,0);
  assert.ok(row.allAttempts.length===row.repeat+1&&row.allAttempts.every(a=>a.workerId===row.worker.id));
  assert.ok(row.geometry.moves?.width>0&&row.geometry.stage?.width>0&&row.geometry.verifiedComparison?.width>0);
  assert.ok(['clickToDispatchMs','dispatchToReplyMs','replyToPaintMs','clickToPaintMs'].every(m=>Number.isFinite(row[m])&&row[m]>=0));
  assert.ok(Math.abs(row.clickToDispatchMs+row.dispatchToReplyMs+row.replyToPaintMs-row.clickToPaintMs)<0.001);
  assert.equal(row.resourceEntries.length,1);const resource=row.resourceEntries[0];assert.ok(resource.decodedBodySize>0&&resource.responseStatus===200);
  if(row.repeat===0){assert.equal(row.requests.length,2);assert.equal(row.requests[1].event,'response');assert.equal(row.requests[1].fromServiceWorker,row.cohort==='precache');if(row.cohort==='cold'){assert.equal(row.preclickRequests.length,0);assert.ok(resource.transferSize>0);}else{assert.ok(row.preclickRequests.length>=2&&resource.transferSize===0&&resource.deliveryType==='cache-storage');}}
  else{const first=map.get(key({...row,repeat:0}));assert.ok(first);assert.deepEqual(row.worker,first.worker);assert.deepEqual(row.resourceEntries,first.resourceEntries);assert.equal(row.requests.length,0);assert.deepEqual(row.visibleMoves,first.visibleMoves);assert.equal(row.resultSha,first.resultSha);}
  if(row.variant==='profile')stages.set(key(row),validateWorkerProfile(row.profile,row));else assert.equal(row.profile,null);
 }
 assert.equal(stages.size,24);
 const gates=[];
 for(const opening of ['cross','auto'])for(const cohort of ['cold','precache'])for(const repeat of [0,1])for(const metric of ['clickToPaintMs','dispatchToReplyMs']){
  const get=variant=>[0,1,2].map(i=>map.get(key({i,opening,cohort,variant,repeat}))[metric]);
  const cfg=repeat===0?{medianFloor:20,medianPercent:5,individualFloor:50,individualPercent:10}:metric==='dispatchToReplyMs'?{medianFloor:2,medianPercent:20,individualFloor:5,individualPercent:50}:{medianFloor:5,medianPercent:10,individualFloor:15,individualPercent:30};
  gates.push({opening,cohort,repeat,metric,...pairedOverheadGate(get('baseline'),get('profile'),cfg)});
 }
 const accepted=gates.every(g=>g.passed);const out={protocolSha:sha,verifiedRows:48,verifiedProfileRows:24,attributionAccepted:accepted,gates};
 if(accepted){out.profileStageMedians=[];for(const opening of ['cross','auto'])for(const cohort of ['cold','precache'])for(const repeat of [0,1]){
  const selected=[0,1,2].map(i=>stages.get(key({i,opening,cohort,variant:'profile',repeat})));
  const numericKeys=['startupQueueMs','returnTransportMs','workerInitMs','workerHandleMs','openingMs','openingResidualMs','f2lMs','lastLayerMs','lastLayerIndexMs','lastLayerResidualMs','studioRunMs','studioResultMs','wasmSolveMs'];
  const row={opening,cohort,repeat,n:3,mediansMs:Object.fromEntries(numericKeys.map(k=>[k,median(selected.map(r=>r[k]))]))};
  if(repeat===0)row.pruningMediansMs=Object.fromEntries(Object.keys(selected[0].table).map(k=>[k,median(selected.map(r=>r.table[k]))]));
  out.profileStageMedians.push(row);
 }}
 console.log(JSON.stringify(out,null,2));if(!accepted)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){assert.ok(process.argv.length===4,'usage: node analyze-stage-overhead.mjs browser.jsonl v2-fixtures.jsonl');analyze(process.argv[2],process.argv[3]);}
