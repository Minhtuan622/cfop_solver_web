import test from 'node:test';import assert from 'node:assert/strict';import {pairedOverheadGate} from './analyze-stage-overhead.mjs';
const fresh={medianFloor:20,medianPercent:5,individualFloor:50,individualPercent:10};
const warm={medianFloor:5,medianPercent:10,individualFloor:15,individualPercent:30};
test('synthetic fresh overhead accepted',()=>assert.ok(pairedOverheadGate([2890,2900,2910],[2900,2880,2940],fresh).passed));
test('shared cold shift rejected even if one result speeds up',()=>assert.equal(pairedOverheadGate([2890,2900,2910],[3090,2700,2910],fresh).passed,false));
test('individual outlier rejects median-small case',()=>assert.equal(pairedOverheadGate([2890,2900,2910],[2890,2901,3300],fresh).passed,false));
test('warm overhead floor accepts small variation',()=>assert.ok(pairedOverheadGate([47,48,79],[49,45,80],warm).passed));
test('warm paired median gate rejects symmetric changes',()=>assert.equal(pairedOverheadGate([47,48,79],[55,40,79],warm).passed,false));
test('missing pair and nonfinite input fail closed',()=>{assert.throws(()=>pairedOverheadGate([1,2],[1,2],fresh));assert.throws(()=>pairedOverheadGate([1,2,3],[1,NaN,3],fresh))});
