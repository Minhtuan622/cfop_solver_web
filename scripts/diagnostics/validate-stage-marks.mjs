// Test-only validator. No production imports, timestamp clamping, or inference.
import assert from 'node:assert/strict';
export const CORE_RUST=[
  'rust.wasm.enter','rust.studio.enter','rust.studio.run.start',
  'rust.cfop.opening.start','rust.cfop.opening.end',
  'rust.cfop.f2l.start','rust.cfop.f2l.end',
  'rust.cfop.last_layer.start','rust.cfop.last_layer.end',
  'rust.cfop.return','rust.studio.run.end','rust.studio.result.end','rust.wasm.return',
];
export const TABLES=[
  'rust.tables.start','rust.tables.moves.ready','rust.tables.cross.ready',
  'rust.tables.pair_edge.ready','rust.tables.pair_corner.ready','rust.tables.end',
];
export const LL_GROUPS=['oll_pll','zbll','1lll'];
export const WORKER=['worker.receive','worker.init.start','worker.init.ready','worker.handle.start','worker.handle.end','worker.reply.post'];
const rustKnown=new Set([...CORE_RUST,...TABLES,...LL_GROUPS.flatMap(group=>[`rust.ll.${group}.start`,`rust.ll.${group}.end`])]);
const known=new Set([...rustKnown,...WORKER]);
function basic(markers,allowed){
  assert.ok(Array.isArray(markers)&&markers.length>0);
  let last=-Infinity;const byName=new Map();
  for(const row of markers){
    assert.ok(row&&allowed.has(row.stage),`unexpected mark ${row?.stage}`);
    assert.ok(Number.isFinite(row.ms)&&row.ms>=0&&row.ms>=last,`non-finite/non-monotonic mark ${row.stage}`);
    assert.ok(!byName.has(row.stage),`duplicate mark ${row.stage}`);
    byName.set(row.stage,row.ms);last=row.ms;
  }
  return byName;
}
function subsequence(markers,list){
  const sequence=markers.map(r=>r.stage);let last=-1;
  for(const name of list){const next=sequence.indexOf(name);assert.ok(next>last,`missing/out-of-order ${name}`);last=next;}
}
function enclosed(markers,byName,start,end,outerStart,outerEnd){
  const sequence=markers.map(r=>r.stage);
  const indices=[outerStart,start,end,outerEnd].map(name=>sequence.indexOf(name));
  assert.ok(indices[0]>=0&&indices.every((index,i)=>i===0||index>indices[i-1]),`sequence not nested ${start}–${end} within ${outerStart}–${outerEnd}`);
  assert.ok(byName.get(outerStart)<=byName.get(start)&&byName.get(start)<=byName.get(end)&&byName.get(end)<=byName.get(outerEnd),`non-nested ${start}–${end} within ${outerStart}–${outerEnd}`);
}
function span(byName,start,end){return byName.get(end)-byName.get(start);}
export function validateRustMarkers(markers,cold){
  const byName=basic(markers,rustKnown);subsequence(markers,CORE_RUST);
  assert.ok(markers[0].stage===CORE_RUST[0]&&markers.at(-1).stage===CORE_RUST.at(-1));
  let table=null;
  if(cold){subsequence(markers,TABLES);enclosed(markers,byName,TABLES[0],TABLES.at(-1),'rust.cfop.opening.start','rust.cfop.opening.end');table={
    totalMs:span(byName,TABLES[0],TABLES.at(-1)),moveTablesMs:span(byName,TABLES[0],TABLES[1]),crossMs:span(byName,TABLES[1],TABLES[2]),pairEdgeMs:span(byName,TABLES[2],TABLES[3]),pairCornerMs:span(byName,TABLES[3],TABLES[4]),conjugationsFramesMs:span(byName,TABLES[4],TABLES[5]),
  };assert.ok(Math.abs(Object.values(table).slice(1).reduce((a,b)=>a+b,0)-table.totalMs)<0.001);}
  else{assert.ok(!TABLES.some(mark=>byName.has(mark)),'warm input must not rebuild pruning tables');}
  const ll={};for(const group of LL_GROUPS){const start=`rust.ll.${group}.start`,end=`rust.ll.${group}.end`;assert.equal(byName.has(start),byName.has(end),`incomplete lazy index ${group}`);if(byName.has(start)){assert.ok(cold,`warm same-input solve unexpectedly rebuilt ${group}`);subsequence(markers,[start,end]);enclosed(markers,byName,start,end,'rust.cfop.last_layer.start','rust.cfop.last_layer.end');ll[group]=span(byName,start,end);}}
  // Non-overlap of LL initializers: avoid subtracting nested durations twice.
  const llMarks=markers.filter(m=>m.stage.startsWith('rust.ll.'));
  for(let i=0;i<llMarks.length;i+=2)assert.ok(llMarks[i].stage.endsWith('.start')&&llMarks[i+1].stage===llMarks[i].stage.replace('.start','.end'),'nested/overlapping LL spans');
  const openingMs=span(byName,'rust.cfop.opening.start','rust.cfop.opening.end');const lastLayerMs=span(byName,'rust.cfop.last_layer.start','rust.cfop.last_layer.end');const llTotalMs=Object.values(ll).reduce((a,b)=>a+b,0);
  assert.ok(openingMs>=(table?.totalMs??0)&&lastLayerMs>=llTotalMs);
  return {table,ll,openingMs,openingResidualMs:openingMs-(table?.totalMs??0),f2lMs:span(byName,'rust.cfop.f2l.start','rust.cfop.f2l.end'),lastLayerMs,lastLayerIndexMs:llTotalMs,lastLayerResidualMs:lastLayerMs-llTotalMs,studioRunMs:span(byName,'rust.studio.run.start','rust.studio.run.end'),studioResultMs:span(byName,'rust.studio.run.end','rust.studio.result.end'),wasmSolveMs:span(byName,'rust.wasm.enter','rust.wasm.return')};
}
export function validateWorkerProfile(profile,row){
  assert.equal(profile.type,'diagnostic-profile');assert.equal(profile.requestId,row.requestId);assert.equal(profile.wasmReused,row.repeat===1);
  assert.ok([row.pageTimeOrigin,profile.workerTimeOrigin,row.pageDispatch,row.pageReply].every(n=>Number.isFinite(n)&&n>=0));
  assert.ok(row.pageReply>=row.pageDispatch);
  const byName=basic(profile.markers,known);subsequence(profile.markers,WORKER);
  assert.equal(profile.markers[0].stage,WORKER[0]);assert.equal(profile.markers.at(-1).stage,WORKER.at(-1));
  enclosed(profile.markers,byName,'rust.wasm.enter','rust.wasm.return','worker.handle.start','worker.handle.end');
  const rust=validateRustMarkers(profile.markers.filter(m=>m.stage.startsWith('rust.')),row.repeat===0);
  // Keep raw context-relative timestamps. Compare only time-origin offset for cross-context spans.
  const offset=profile.workerTimeOrigin-row.pageTimeOrigin;
  const receive=byName.get('worker.receive')+offset,send=byName.get('worker.reply.post')+offset;
  const startupQueueMs=receive-row.pageDispatch,returnTransportMs=row.pageReply-send;
  // Time-origin clocks may be coarsened: if cross-context ordering is not within 1 ms, fail attribution. Never clamp.
  assert.ok(startupQueueMs>=-1&&returnTransportMs>=-1,'cross-context time origins do not align');
  return {startupQueueMs,returnTransportMs,workerInitMs:span(byName,'worker.init.start','worker.init.ready'),workerHandleMs:span(byName,'worker.handle.start','worker.handle.end'),wasmReused:profile.wasmReused,marks:profile.markers.length,...rust};
}
