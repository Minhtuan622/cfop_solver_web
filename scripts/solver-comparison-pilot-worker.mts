import { readFileSync } from "node:fs";
import * as wasm from "../packages/solver/solver-wasm/pkg/solver_wasm.js";
import { handleWasmRequest, type WorkerRequest } from "../client/src/lib/wasmSolverCore";

wasm.initSync({ module: readFileSync(new URL("../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm", import.meta.url)) });
wasm.warmUp();
process.send?.({ ready: true });
process.on("message", (request: WorkerRequest) => {
  const reply = handleWasmRequest(wasm, request, () => {});
  process.send?.(reply);
});
