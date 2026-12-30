import test from 'node:test';import assert from 'node:assert/strict';
import {CORE_RUST,TABLES,WORKER,validateRustMarkers,validateWorkerProfile} from './validate-stage-marks.mjs';
const create=(names)=>names.map((stage,i)=>({stage,ms:i*10}));
const coldNames=CORE_RUST.flatMap(s=>s==='rust.cfop.opening.start'?[s,...TABLES]:s==='rust.cfop.last_layer.start'?[s,'rust.ll.zbll.start','rust.ll.zbll.end','rust.ll.1lll.start','rust.ll.1lll.end']:[s]);
const packet=(names=coldNames)=>{const markers=create([...WORKER.slice(0,4),...names,...WORKER.slice(4)]);return {type:'diagnostic-profile',requestId:1,wasmReused:false,workerTimeOrigin:1050,markers};};
const row=(p)=>({requestId:1,repeat:0,pageTimeOrigin:1000,pageDispatch:45,pageReply:50+p.markers.at(-1).ms+5});
test('synthetic cold complete stages and nested nonoverlap accepted',()=>{const r=validateRustMarkers(create(coldNames),true);assert.equal(r.table.totalMs,50);assert.equal(r.openingResidualMs,20);assert.equal(r.lastLayerResidualMs,30)});
test('synthetic warm repeat has no lazy table/index marks',()=>{const r=validateRustMarkers(create(CORE_RUST),false);assert.equal(r.table,null);assert.equal(r.lastLayerIndexMs,0)});
test('cross-context offset preserved, no clamping',()=>{const p=packet();const r=validateWorkerProfile(p,row(p));assert.equal(r.startupQueueMs,5);assert.equal(r.returnTransportMs,5)});
test('warm worker packet accepted only with reused true and no cold spans',()=>{const p=packet(CORE_RUST);p.wasmReused=true;p.requestId=2;const r={...row(p),requestId:2,repeat:1};assert.equal(validateWorkerProfile(p,r).table,null)});
test('missing pruning milestone rejected',()=>assert.throws(()=>validateRustMarkers(create(coldNames.filter(s=>s!=='rust.tables.cross.ready')),true)));
test('duplicate milestone rejected',()=>assert.throws(()=>validateRustMarkers(create([...coldNames,coldNames[0]]),true)));
test('nonmonotonic timestamps rejected',()=>{const rows=create(coldNames);rows[8].ms=-1;assert.throws(()=>validateRustMarkers(rows,true))});
test('warm rebuild rejected',()=>assert.throws(()=>validateRustMarkers(create(coldNames),false)));
test('unclosed lazy LL index rejected',()=>assert.throws(()=>validateRustMarkers(create(coldNames.filter(s=>s!=='rust.ll.1lll.end')),true)));
test('overlapping LL spans rejected',()=>{const names=coldNames.filter(s=>!s.startsWith('rust.ll.')).flatMap(s=>s==='rust.cfop.last_layer.start'?[s,'rust.ll.zbll.start','rust.ll.1lll.start','rust.ll.zbll.end','rust.ll.1lll.end']:[s]);assert.throws(()=>validateRustMarkers(create(names),true))});
test('invalid clock origin ordering rejected',()=>{const p=packet();assert.throws(()=>validateWorkerProfile(p,{...row(p),pageDispatch:60}))});
test('diagnostic transport request mismatch rejected',()=>{const p=packet();assert.throws(()=>validateWorkerProfile(p,{...row(p),requestId:9}))});
const tied=names=>names.map(stage=>({stage,ms:10}));
test('equal timestamps: table marks before opening.start rejected',()=>{
 const names=coldNames.filter(s=>!TABLES.includes(s)).flatMap(s=>s==='rust.cfop.opening.start'?[...TABLES,s]:[s]);
 assert.throws(()=>validateRustMarkers(tied(names),true));
});
test('equal timestamps: LL marks before last_layer.start rejected',()=>{
 const ll=coldNames.filter(s=>s.startsWith('rust.ll.'));
 const names=coldNames.filter(s=>!s.startsWith('rust.ll.')).flatMap(s=>s==='rust.cfop.last_layer.start'?[...ll,s]:[s]);
 assert.throws(()=>validateRustMarkers(tied(names),true));
});
test('equal timestamps: Rust before worker.handle.start rejected',()=>{
 const p=packet();p.markers=tied([...WORKER.slice(0,3),...coldNames,...WORKER.slice(3)]);
 assert.throws(()=>validateWorkerProfile(p,row(p)));
});
test('equal timestamps: correctly nested Rust/table/LL/worker stages accepted',()=>{
 const p=packet();p.markers=tied(p.markers.map(m=>m.stage));
 assert.equal(validateWorkerProfile(p,row(p)).table.totalMs,0);
});
test('raw negative performance.now marks rejected even if monotonic',()=>{assert.throws(()=>validateRustMarkers(create(coldNames).map(m=>({...m,ms:m.ms-500})),true));});
test('raw page dispatch negative rejected independently',()=>{const p=packet();assert.throws(()=>validateWorkerProfile(p,{...row(p),pageDispatch:-1}));});
test('raw negative worker time origin rejected even when clocks align',()=>{const p=packet();p.workerTimeOrigin=-1;assert.throws(()=>validateWorkerProfile(p,{...row(p),pageTimeOrigin:-51}));});
test('raw negative page time origin rejected even when worker origin positive',()=>{const p=packet();p.workerTimeOrigin=49;assert.throws(()=>validateWorkerProfile(p,{...row(p),pageTimeOrigin:-1}));});
test('raw negative page reply rejected despite cross-context tolerance',()=>{const p=packet();p.markers=p.markers.map(m=>({...m,ms:0}));p.workerTimeOrigin=1000;assert.throws(()=>validateWorkerProfile(p,{...row(p),pageTimeOrigin:1000,pageDispatch:0,pageReply:-1}));});
test('valid zero raw marks with a negative aligned transport within tolerance accepted',()=>{const p=packet();p.markers=p.markers.map(m=>({...m,ms:0}));p.workerTimeOrigin=999.5;const r=validateWorkerProfile(p,{...row(p),pageTimeOrigin:1000,pageDispatch:0,pageReply:0});assert.equal(r.startupQueueMs,-0.5);assert.equal(r.returnTransportMs,0.5);});
