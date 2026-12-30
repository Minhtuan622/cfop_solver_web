import { chromium, expect } from '@playwright/test';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { puzzles } from 'cubing/puzzles';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { isVerifiedOpeningCandidate } from '../../client/src/features/solver/lib/solutionComparison.ts';
import { scrambledState, studioScrambleAlg } from '../../client/src/lib/scrambleOrientation.ts';
const base='http://127.0.0.1:43197';
const expected='435757af7a19f80da1fe11ecc80cbb1bd10bbe30';
const head = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(head !== expected){
 assert.equal(execFileSync('git',['rev-parse','HEAD^'],{encoding:'utf8'}).trim(),expected,'diagnostic commit must have exact base parent');
 const changed=execFileSync('git',['diff','--name-only',expected,head],{encoding:'utf8'}).trim().split('\n').sort();
 assert.deepEqual(changed,['.github/workflows/solver-first-click-diagnostic.yml','scripts/diagnostics/solver-first-click-697.mts','scripts/diagnostics/solver-first-click-init.js']);
}
const initScript = readFileSync(new URL('./solver-first-click-init.js',import.meta.url),'utf8');
const kpuzzle=await puzzles['3x3x3'].kpuzzle();
const output=process.env.OUTPUT??'tmp/solver-first-click-697.jsonl';
const hash=(x:any)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const corpus=["R U R' U' L2 D F2 U R2 B' L F'", "R2 U B2 L' D' F U2 R' D2 R B2 D L2 U' F2 R U' B' F2 D' L U2 R2 F' U", "F' U2 R D2 L' U' B2 R2 D F' U' L2 B R' D2 F2 U2 L F2 D' B' U R2 F D2"];
const openingModes=['cross','auto'] as const;
const order=corpus.flatMap((scramble,i)=>openingModes.flatMap((opening,j)=>(i+j)%2 ? ['precache','cold'].map(cohort=>({i,scramble,opening,cohort})) : ['cold','precache'].map(cohort=>({i,scramble,opening,cohort}))));
const config={base,commit:expected,diagnosticHead:head,corpus,order,device:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1},note:'Localhost production build. 3 inputs × 2 opening modes × 2 fresh browser processes/contexts × 2 repeats. Exact same input warm repeat. WCA input converted to Studio frame before independent replay (z2 scramble z2). Context route disables HTTP cache and blocks external page requests; PWA CacheStorage is checked separately. No network throttle or claims for users/internet. Click capture event to 2nd RAF after both follow and verified comparison are laid out is an approximation of opportunity to paint, not compositor proof; viewport geometry is recorded separately. Dispatch/reply timestamps from Worker wrapper; resource timing where exposed. First progress is not an exact WASM-ready timestamp. No app source alterations.'};
writeFileSync(output,JSON.stringify({type:'protocol',...config,sha:hash(config)})+'\n');
if(process.env.VERIFY_FIXTURES_ONLY==='1'){
 const wasm=await import('../../packages/solver/solver-wasm/pkg/solver_wasm.js');
 const {handleWasmRequest}=await import('../../client/src/lib/wasmSolverCore.ts');
 wasm.initSync({module:readFileSync(new URL('../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm',import.meta.url))});
 for (const [i,scramble] of corpus.entries()) for(const opening of openingModes){
   const value=scrambledState(scramble);
   assert.equal(value,wasm.scrambleToStickers(studioScrambleAlg(scramble)),'independent Rust sticker conversion agrees with Studio input');
   const reply=handleWasmRequest(wasm,{id:i+1,command:'solve',kind:'state',value,crossColor:'D',opening,lastLayer:'auto',openingDepth:8,openingFindResult:false,directNodeBudget:5000,excludedSlots:[]},()=>{});
   assert.ok("ok" in reply && reply.ok && reply.output);const result=JSON.parse(reply.output);
   assert.ok(isVerifiedOpeningCandidate(result,value,'D',opening,{lastLayer:'auto'}));
   assert.ok(kpuzzle.defaultPattern().applyAlg(studioScrambleAlg(scramble)).applyAlg(result.trace.map((s:any)=>s.move).join(' ')).experimentalIsSolved({ignorePuzzleOrientation:true,ignoreCenterOrientation:true}));
   const row={type:'fixture-verification',i,opening,inputState:value,independentRustStickerMatch:true,traceCount:result.trace.length,verified:true,resultSha:hash(result)};
   appendFileSync(output,JSON.stringify(row)+'\n');console.log('FIXTURE VERIFIED',i,opening,row.traceCount);
 }
 process.exit(0);
}
let failed=0;
for(const item of order){
 const {i,scramble,opening,cohort}=item;
 // Stronger isolation than new pages or contexts in one process: browser launch is outside timed click measurements.
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
 console.log('BROWSER',browser.version(),'PROTOCOL',hash(config),'PAIR',i,opening,cohort);
 try{
 const context=await browser.newContext({...config.device,locale:'vi-VN',serviceWorkers:cohort==='cold'?'block':'allow'});
 const requests:any[]=[]; context.on('request',r=>{if(/solver_wasm_bg-.*\.wasm/.test(r.url()))requests.push({event:'request',url:r.url(),time:Date.now()});}); context.on('response',r=>{if(/solver_wasm_bg-.*\.wasm/.test(r.url()))requests.push({event:'response',url:r.url(),fromServiceWorker:r.fromServiceWorker(),status:r.status(),time:Date.now()});});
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
   cachedBefore=await page.evaluate(async()=>{for(const name of await caches.keys()){if(!name.startsWith('workbox-precache'))continue;const cache=await caches.open(name);const key=(await cache.keys()).find(k=>/\/assets\/solver_wasm_bg-.+\.wasm$/.test(new URL(k.url).pathname));if(key&&(await cache.match(key))?.ok)return true;}return false;});
   assert.equal(controller,cohort==='precache');assert.equal(cachedBefore,cohort==='precache');
   const preclickRequests=requests.slice();
   const before=await page.evaluate(()=> (window as any).__solverDiag.workers);
   assert.ok(!before.some((w:any)=>/solverWorker/.test(w.url)),'no Solver worker before first click');
   const click=async(repeat:number)=>{
     if(repeat===1){await page.getByRole('button',{name:'Nhập khối',exact:true}).click(); await expect(page.getByTestId('follow-moves')).toHaveCount(0);await expect(page.locator('#home-scramble')).toHaveValue(scramble);}
     const beforeRequests=requests.length;
     await page.evaluate(()=>{const d=(window as any).__solverDiag;d.attempts.push({});d.armed=true;});
     await page.getByRole('button',{name:/Giải khối của tôi/}).click();
     await page.waitForFunction(()=>Number.isFinite((window as any).__solverDiag.attempts.at(-1)?.paint),undefined,{timeout:60000});
     const diag=await page.evaluate(()=> (window as any).__solverDiag);const attempt=diag.attempts.at(-1); const worker=diag.workers.find((w:any)=>w.id===attempt.workerId);
     assert.ok(Number.isFinite(attempt.click));assert.ok(Number.isFinite(attempt.dispatch));assert.ok(Number.isFinite(attempt.reply));assert.ok(attempt.click<=attempt.dispatch&&attempt.dispatch<=attempt.reply&&attempt.reply<=attempt.visible&&attempt.visible<=attempt.paint);
     assert.equal(attempt.request.opening,opening);assert.equal(attempt.request.crossColor,'D');assert.equal(attempt.request.value,scrambledState(scramble),'exact Studio-frame input');
     const result=JSON.parse(attempt.result.output);assert.ok(isVerifiedOpeningCandidate(result,attempt.request.value,'D',opening,{lastLayer:'auto'}));
     assert.ok(kpuzzle.defaultPattern().applyAlg(studioScrambleAlg(scramble)).applyAlg(result.trace.map((s:any)=>s.move).join(' ')).experimentalIsSolved({ignorePuzzleOrientation:true,ignoreCenterOrientation:true}),'independent Cubing.js replay reaches solved');
     const initialPhase=result.phases.find((p:any)=>p.moves.length); assert.deepEqual(attempt.moves,initialPhase.moves);
     const solverWorker=browserWorkers.find(w=>w.url()===worker.url);
     const entries=solverWorker?await solverWorker.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('solver_wasm_bg')).map(e=>e.toJSON())).catch(()=>[]):[];
     const row={type:'measurement',...item,repeat,controller,cachedBefore,preclickRequests,browserVersion:browser.version(),worker,workerInstances:diag.workers.filter((x:any)=>x.url===worker.url).length,clickToWorkerConstructMs:worker.constructed-attempt.click,clickToDispatchMs:attempt.dispatch-attempt.click,dispatchToReplyMs:attempt.reply-attempt.dispatch,replyToVisibleMs:attempt.visible-attempt.reply,replyToPaintMs:attempt.paint-attempt.reply,clickToPaintMs:attempt.paint-attempt.click,firstProgressMs:attempt.firstProgress===undefined?null:attempt.firstProgress-attempt.dispatch,traceCount:result.trace.length,verified:true,resultSha:hash(result),visibleMoves:attempt.moves,geometry:attempt.geometry,resourceEntries:entries,requests:requests.slice(beforeRequests),allAttempts:diag.attempts.map((a:any)=>({workerId:a.workerId,id:a.request?.id}))};
     appendFileSync(output,JSON.stringify(row)+'\n'); console.log('MEASURE',i,opening,cohort,repeat,row.clickToPaintMs.toFixed(1),row.dispatchToReplyMs.toFixed(1),'worker',worker.id,'verified',row.traceCount);
     return row;
   };
   const first=await click(0); const warm=await click(1); assert.equal(warm.worker.id,first.worker.id,'same exact retained solver worker'); assert.equal(warm.resultSha,first.resultSha,'same result exact');
 }catch(e){appendFileSync(output,JSON.stringify({type:'error',...item,error:String(e),pageUrl:page.url(),diag:await page.evaluate(()=> (window as any).__solverDiag).catch(()=>null),requests})+'\n'); console.error('ERROR',item,e);failed++;}finally{await context.close();}
 }finally{await browser.close();}
}
assert.equal(failed,0,'all 12 paired contexts should succeed; inspect raw result rows on error');
