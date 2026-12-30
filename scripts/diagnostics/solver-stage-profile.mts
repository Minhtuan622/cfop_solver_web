import { chromium, expect } from '@playwright/test';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { puzzles } from 'cubing/puzzles';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { isVerifiedOpeningCandidate } from '../../client/src/features/solver/lib/solutionComparison.ts';
import { validateWorkerProfile } from './validate-stage-marks.mjs';
import { frozenProtocol, verifyBuiltAsset, validateFrozenPlan, validateAssetManifest, validateRowIdentity, validateSolveRequest, digest } from './profile-evidence.mjs';
import { scrambledState, studioScrambleAlg } from '../../client/src/lib/scrambleOrientation.ts';
const baselineBase='http://127.0.0.1:43197';
const profileBase='http://127.0.0.1:43198';
const fixtureFile=process.env.V2_FIXTURE_FILE; assert.ok(fixtureFile,'Supply exact prior six CI fixture JSONL path');
const fixtureBytes=readFileSync(fixtureFile);assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'87c75675a1b31d340f8bd57e5288d4c9a3821534544ab9107a9f59924bf21e6c','exact v2 fixture artifact digest');
const frozen=frozenProtocol(fixtureBytes);const fixtureRows=frozen.rows;
const baselineWasmSha=process.env.BASELINE_WASM_SHA,profileWasmSha=process.env.PROFILE_WASM_SHA;
assert.match(baselineWasmSha??'',/^[0-9a-f]{64}$/);assert.match(profileWasmSha??'',/^[0-9a-f]{64}$/);assert.notEqual(baselineWasmSha,profileWasmSha);
const expected='435757af7a19f80da1fe11ecc80cbb1bd10bbe30';
const head = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(head !== expected) assert.equal(execFileSync('git',['rev-parse','HEAD^'],{encoding:'utf8'}).trim(),expected,'diagnostic artifact commit must have exact base parent');
const initScript = readFileSync(new URL('./solver-stage-profile-init.js',import.meta.url),'utf8');
const kpuzzle=await puzzles['3x3x3'].kpuzzle();
const output=process.env.OUTPUT??'tmp/solver-stage-profile-697.jsonl';
const hash=(x:any)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const {corpus,order,plan}=frozen;
const buildRoot=process.env.PROFILE_BUILD_ROOT;assert.ok(buildRoot,'supply build root with baseline/instrumented generated and dist artifacts');
const assets={baseline:await verifyBuiltAsset(buildRoot,'baseline',baselineWasmSha),profile:await verifyBuiltAsset(buildRoot,'profile',profileWasmSha)};
validateAssetManifest(assets.baseline,'baseline',baselineWasmSha);validateAssetManifest(assets.profile,'profile',profileWasmSha);
const config={baselineBase,profileBase,commit:expected,diagnosticHead:head,baselineWasmSha,profileWasmSha,assets,corpus,order,plan,
 device:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1},
 overheadGate:{freshMedianAbsoluteMsFloor:20,freshMedianPercent:5,freshIndividualAbsoluteMsFloor:50,freshIndividualPercent:10,warmMedianAbsoluteMsFloor:5,warmMedianPercent:10,warmIndividualAbsoluteMsFloor:15,warmIndividualPercent:30,warmDispatchMedianAbsoluteMsFloor:2,warmDispatchMedianPercent:20,warmDispatchIndividualAbsoluteMsFloor:5,warmDispatchIndividualPercent:50},
 note:'Two localhost-only production-shaped builds on a dedicated runner. Exact v2 fixture inputs/modes/cohorts; fresh browser process per variant/context, paired second same worker. AB/BA balanced order, no throttling or external page traffic, no production telemetry, 2 RAF opportunity not compositor proof. Coarse profiling callback only at Rust phase/OnceLock construction boundaries, no marks inside search/table loops. Baseline and profile use identical build toolchain/settings. Profile packet sent after normal reply; raw context-relative clocks and time origins retained. Exact fixture hash required. No attribution if measured median and individual paired overhead gates fail.'};
validateFrozenPlan(config,frozen);
writeFileSync(output,JSON.stringify({type:'protocol',...config,sha:hash(config)})+'\n');
let failed=0;
for(const item of plan){
 const {i,scramble,opening,cohort,variant}=item;
 const base=variant==='baseline'?baselineBase:profileBase;const asset=assets[variant as 'baseline'|'profile'];
 // Stronger isolation than new pages or contexts in one process: browser launch is outside timed click measurements.
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 console.log('BROWSER',browser.version(),'PROTOCOL',hash(config),'PAIR',i,opening,cohort,variant);
 try{
 const context=await browser.newContext({...config.device,locale:'vi-VN',serviceWorkers:cohort==='cold'?'block':'allow'});
 const requests:any[]=[];const wasmResponses:any[]=[]; context.on('request',r=>{if(/solver_wasm_bg-.*\.wasm/.test(r.url()))requests.push({event:'request',url:r.url(),time:Date.now()});}); context.on('response',r=>{if(/solver_wasm_bg-.*\.wasm/.test(r.url())){wasmResponses.push(r);requests.push({event:'response',url:r.url(),fromServiceWorker:r.fromServiceWorker(),status:r.status(),time:Date.now()});}});
 await context.route(url=>url.origin!==base,route=>route.abort()); // no real external traffic, no account
 await context.addInitScript({content:`window.__solverOpening=${JSON.stringify(opening)};\n${initScript}`});
 const page=await context.newPage(); let cachedBefore=false,controller=false;
 const browserWorkers:any[]=[]; page.on('worker',w=>browserWorkers.push(w));
 try{
   if(cohort==='precache'){
     await page.goto(base+'/');
     await expect.poll(()=>page.evaluate(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state),{timeout:60000}).toBe('activated');
     if(!(await page.evaluate(()=>!!navigator.serviceWorker.controller))) await page.reload();
     await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:15000}).toBe(true);
   }
   await page.goto(base+'/learn/solve');
   await page.getByRole('button',{name:/^CFOP/}).click();
   await page.locator('[data-page-options]').first().click();
   await page.getByRole('radio',{name:'Ký hiệu scramble',exact:true}).click();
   await page.locator('#home-scramble').fill(scramble);
   await page.waitForTimeout(250);
   controller=await page.evaluate(()=>!!navigator.serviceWorker.controller);
   const cacheKeysBefore=await page.evaluate(async()=>{const matches=[];for(const name of await caches.keys()){if(!name.startsWith('workbox-precache'))continue;const cache=await caches.open(name);for(const key of await cache.keys()){if(/\/assets\/solver_wasm_bg-.+\.wasm$/.test(new URL(key.url).pathname)&&(await cache.match(key))?.ok)matches.push({name,url:key.url});}}return matches;});
   cachedBefore=cacheKeysBefore.length>0;
   assert.equal(cacheKeysBefore.length,cohort==='precache'?1:0);
   for(const key of cacheKeysBefore){const u=new URL(key.url);assert.equal(u.origin+u.pathname,asset.url);}
   assert.equal(controller,cohort==='precache');assert.equal(cachedBefore,cohort==='precache');
   const preclickRequests=requests.slice();
   const before=await page.evaluate(()=> (window as any).__solverDiag.workers);
   assert.ok(!before.some((w:any)=>/solverWorker/.test(w.url)),'no Solver worker before first click');
   let firstRow:any;let observedWasm:any;let cacheEvidence:any;
   const click=async(repeat:number)=>{
     if(repeat===1){await page.getByRole('button',{name:'Nhập khối',exact:true}).click(); await expect(page.getByTestId('follow-moves')).toHaveCount(0);await expect(page.locator('#home-scramble')).toHaveValue(scramble);}
     const beforeRequests=requests.length;const beforeResponses=wasmResponses.length;
     await page.evaluate(()=>{const d=(window as any).__solverDiag;d.attempts.push({});d.armed=true;});
     await page.getByRole('button',{name:/Giải khối của tôi/}).click();
     await page.waitForFunction(()=>Number.isFinite((window as any).__solverDiag.attempts.at(-1)?.paint),undefined,{timeout:60000});
     if(variant==='profile')await page.waitForFunction(()=>!!(window as any).__solverDiag.attempts.at(-1)?.profile,undefined,{timeout:10000});
     const diag=await page.evaluate(()=> (window as any).__solverDiag);const attempt=diag.attempts.at(-1); const worker=diag.workers.find((w:any)=>w.id===attempt.workerId);
     assert.ok(Number.isFinite(attempt.click));assert.ok(Number.isFinite(attempt.dispatch));assert.ok(Number.isFinite(attempt.reply));assert.ok(attempt.click<=attempt.dispatch&&attempt.dispatch<=attempt.reply&&attempt.reply<=attempt.visible&&attempt.visible<=attempt.paint);
     validateSolveRequest(attempt.request,{opening,inputState:scrambledState(scramble)},attempt.request.id);
     const result=JSON.parse(attempt.result.output);assert.ok(isVerifiedOpeningCandidate(result,attempt.request.value,'D',opening,{lastLayer:'auto'}));
     const fixture=fixtureRows.find(r=>r.i===i&&r.opening===opening);assert.ok(fixture?.verified&&fixture.independentRustStickerMatch);assert.equal(attempt.request.value,fixture.inputState);assert.equal(hash(result),fixture.resultSha,'actual result exactly equals verified v2 synthetic fixture');
     assert.ok(kpuzzle.defaultPattern().applyAlg(studioScrambleAlg(scramble)).applyAlg(result.trace.map((s:any)=>s.move).join(' ')).experimentalIsSolved({ignorePuzzleOrientation:true,ignoreCenterOrientation:true}),'independent Cubing.js replay reaches solved');
     const initialPhase=result.phases.find((p:any)=>p.moves.length); assert.deepEqual(attempt.moves,initialPhase.moves);
     const solverWorker=browserWorkers.find(w=>w.url()===worker.url);
     const entries=solverWorker?await solverWorker.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('solver_wasm_bg')).map(e=>e.toJSON())).catch(()=>[]):[];
     // Actual browser response body and CacheStorage bytes verified after timed paint.
     // Missing body evidence is a failed measurement, not a fallback to a claimed hash.
     if(repeat===0){
       const replies=wasmResponses.slice(beforeResponses);assert.equal(replies.length,1);assert.equal(replies[0].url(),asset.url);
       const bytes=await replies[0].body();observedWasm={url:replies[0].url(),sha:digest(bytes),bytes:bytes.length};
       cacheEvidence=await page.evaluate(async keys=>Promise.all(keys.map(async key=>{const r=await (await caches.open(key.name)).match(key.url);if(!r?.ok)throw Error('missing precache response');const bytes=await r.arrayBuffer();const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');return {...key,sha,bytes:bytes.byteLength};})),cacheKeysBefore);
     }else assert.equal(wasmResponses.length,beforeResponses);
     const row={type:'measurement',...item,repeat,controller,cachedBefore,preclickRequests,browserVersion:browser.version(),worker,workerInstances:diag.workers.filter((x:any)=>x.url===worker.url).length,clickToWorkerConstructMs:worker.constructed-attempt.click,clickToDispatchMs:attempt.dispatch-attempt.click,dispatchToReplyMs:attempt.reply-attempt.dispatch,replyToVisibleMs:attempt.visible-attempt.reply,replyToPaintMs:attempt.paint-attempt.reply,clickToPaintMs:attempt.paint-attempt.click,firstProgressMs:attempt.firstProgress===undefined?null:attempt.firstProgress-attempt.dispatch,traceCount:result.trace.length,verified:true,resultSha:hash(result),pageTimeOrigin:diag.pageTimeOrigin,pageDispatch:attempt.dispatch,pageReply:attempt.reply,requestId:attempt.request.id,request:attempt.request,observedWasm,cacheEvidence,profile:attempt.profile??null,visibleMoves:attempt.moves,geometry:attempt.geometry,resourceEntries:entries,requests:requests.slice(beforeRequests),allAttempts:diag.attempts.map((a:any)=>({workerId:a.workerId,id:a.request?.id}))};
     validateRowIdentity(row,fixture,asset,firstRow);if(repeat===0)firstRow=row;
     if(variant==='profile')validateWorkerProfile(row.profile,row);else assert.equal(row.profile,null,'baseline must not emit diagnostic packet');
     appendFileSync(output,JSON.stringify(row)+'\n'); console.log('MEASURE',i,opening,cohort,variant,repeat,row.clickToPaintMs.toFixed(1),row.dispatchToReplyMs.toFixed(1),'worker',worker.id,'verified',row.traceCount);
     return row;
   };
   const first=await click(0); const warm=await click(1); assert.equal(warm.worker.id,first.worker.id,'same exact retained solver worker'); assert.equal(warm.resultSha,first.resultSha,'same result exact');
 }catch(e){appendFileSync(output,JSON.stringify({type:'error',...item,error:String(e),pageUrl:page.url(),diag:await page.evaluate(()=> (window as any).__solverDiag).catch(()=>null),requests})+'\n'); console.error('ERROR',item,e);failed++;}finally{await context.close();}
 }finally{await browser.close();}
}
assert.equal(failed,0,'all 24 variant/context pairs should succeed; inspect raw result rows on error');
