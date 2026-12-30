// Future local/CI diagnostic preflight. Copy under scripts/diagnostics of the
// exact baseline checkout; never merge. This runner verifies parity, not timings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { puzzles } from 'cubing/puzzles';
import { scrambledState, studioScrambleAlg } from '../../client/src/lib/scrambleOrientation.ts';
import { handleWasmRequest } from '../../client/src/lib/wasmSolverCore.ts';
import { isVerifiedOpeningCandidate } from '../../client/src/features/solver/lib/solutionComparison.ts';
import { validateRustMarkers } from './validate-stage-marks.mjs';
const corpus=["R U R' U' L2 D F2 U R2 B' L F'", "R2 U B2 L' D' F U2 R' D2 R B2 D L2 U' F2 R U' B' F2 D' L U2 R2 F' U", "F' U2 R D2 L' U' B2 R2 D F' U' L2 B R' D2 F2 U2 L F2 D' B' U R2 F D2"];
const sha=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const root=process.env.PROFILE_BUILD_ROOT;assert.ok(root,'Provide absolute directory with baseline and instrumented build copies');const base=resolve(root);
const fixtureFile=process.env.V2_FIXTURE_FILE;assert.ok(fixtureFile,'Provide exact six CI fixture JSONL');
const fixtureBytes=readFileSync(fixtureFile);assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'87c75675a1b31d340f8bd57e5288d4c9a3821534544ab9107a9f59924bf21e6c','exact v2 fixture artifact digest');
const fixtureRows=fixtureBytes.toString('utf8').trim().split('\n').map(s=>JSON.parse(s)).slice(1);assert.equal(fixtureRows.length,6);
if(process.argv.length===2){
  for(let i=0;i<corpus.length;i++)for(const opening of ['cross','auto']){
    const child=spawnSync(process.execPath,['--import','tsx',process.argv[1],String(i),opening],{stdio:'inherit',env:process.env});
    if(child.error)throw child.error;assert.equal(child.status,0,`fixture subprocess ${i}/${opening}`);
  }
  console.log('6 independent fresh process pairs × two exact runtimes × two solves = 24 replay-parity outputs; observer structure and cleanup controls passed. No browser timings.');
}else{
  const i=Number(process.argv[2]),opening=process.argv[3] as 'cross'|'auto',scramble=corpus[i]!;assert.ok(scramble&&['cross','auto'].includes(opening));
  const load=async(variant:string)=>{
    const pkg=resolve(base,variant,'packages/solver/solver-wasm/pkg');
    const wasm=await import(pathToFileURL(resolve(pkg,'solver_wasm.js')).href);wasm.initSync({module:readFileSync(resolve(pkg,'solver_wasm_bg.wasm'))});return wasm;
  };
  const [baseline,profile]=await Promise.all([load('baseline'),load('instrumented')]);
  assert.equal(typeof baseline.diagnosticProfileObserver,'undefined');assert.equal(typeof profile.diagnosticProfileObserver,'function');
  const kp=await puzzles['3x3x3'].kpuzzle();const value=scrambledState(scramble);const fixture=fixtureRows.find(r=>r.i===i&&r.opening===opening);assert.ok(fixture&&fixture.verified&&fixture.independentRustStickerMatch);assert.equal(value,fixture.inputState);
  assert.equal(baseline.scrambleToStickers(studioScrambleAlg(scramble)),value);assert.equal(profile.scrambleToStickers(studioScrambleAlg(scramble)),value);
  const request={id:1,command:'solve' as const,kind:'state',value,crossColor:'D',opening,lastLayer:'auto',openingDepth:8,openingFindResult:false,directNodeBudget:5000,excludedSlots:[]};
  const solve=(wasm:any,id:number)=>{const reply=handleWasmRequest(wasm,{...request,id},()=>{});assert.ok('ok' in reply&&reply.ok&&reply.output);const result=JSON.parse(reply.output);assert.ok(isVerifiedOpeningCandidate(result,value,'D',opening,{lastLayer:'auto'}));assert.ok(kp.defaultPattern().applyAlg(studioScrambleAlg(scramble)).applyAlg(result.trace.map((m:any)=>m.move).join(' ')).experimentalIsSolved({ignorePuzzleOrientation:true,ignoreCenterOrientation:true}));assert.equal(sha(result),fixture.resultSha);return reply.output;};
  const structures=[];
  for(let repeat=0;repeat<2;repeat++){
    const reference=solve(baseline,repeat+1);const markerRows:{stage:string;ms:number}[]=[];
    profile.diagnosticProfileObserver((stage:string)=>markerRows.push({stage,ms:performance.now()}));
    const actual=solve(profile,repeat+1);profile.diagnosticProfileObserver(undefined);
    assert.equal(actual,reference,'profile changes no result byte');validateRustMarkers(markerRows,repeat===0);
    structures.push(markerRows.map(r=>r.stage));
  }
  // Observer cleanup: do not call any callbacks again once detached.
  let leaked=0;profile.diagnosticProfileObserver(()=>leaked++);profile.diagnosticProfileObserver(undefined);assert.equal(solve(profile,3),solve(baseline,3));assert.equal(leaked,0);
  // Observer failure cannot change the solver response; missing marks would fail browser evidence.
  profile.diagnosticProfileObserver(()=>{throw new Error('intentional diagnostic-only observer test');});assert.equal(solve(profile,4),solve(baseline,4));profile.diagnosticProfileObserver(undefined);
  console.log(JSON.stringify({i,opening,resultSha:fixture.resultSha,traceCount:fixture.traceCount,coldMarkers:structures[0],warmMarkers:structures[1],exactParity:true,cleanupControl:true,throwingObserverControl:true}));
}
