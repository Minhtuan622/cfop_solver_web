import { nxnMovePerm, nxnStateFromScramble, parseNxnMoves } from "@/lib/nxnCube";
import { SolveStoppedError, onStopSolving } from "@/features/puzzle-solver/lib/stopSolving";
import type { BigBldSolution } from "./bigCubeBld";
import type { BigCubeEngineMethod, BigCubeWorkerRequest, BigCubeWorkerResponse } from "./bigCubeWorker";

/**
 * Giải khối 4×4–7×7 ngoài luồng giao diện: một Web Worker dùng lâu dài (thư viện 3-cycle chỉ dựng một lần), trong đó
 * bản Rust/WASM giải, bản TypeScript dự phòng. Không có Worker (test, SSR) hoặc worker hỏng thì giải ngay bằng TS.
 */

export type { BigCubeEngineMethod };
export type BigCubeEngineSolution = BigBldSolution;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (response: BigCubeWorkerResponse | null | "stopped") => void>();

function getWorker(): Worker {
  if (worker) return worker;
  const created = new Worker(new URL("./bigCubeWorker.ts", import.meta.url), { type: "module" });
  created.onmessage = (event: MessageEvent<BigCubeWorkerResponse>) => {
    pending.get(event.data.id)?.(event.data);
    pending.delete(event.data.id);
  };
  created.onerror = () => {
    // Worker hỏng (không tải được chunk...): các yêu cầu đang chờ giải lại bằng TS ngay trên luồng chính.
    for (const resolve of pending.values()) resolve(null);
    pending.clear();
    created.terminate();
    worker = null;
  };
  worker = created;
  return created;
}

async function solveLocally(n: number, method: BigCubeEngineMethod, facelets: string): Promise<BigCubeEngineSolution> {
  return (await import("./bigCubeTs")).solveBigCubeTs(n, method, facelets);
}

/** Giải trạng thái 6·n·n nhãn dán (chuỗi URFDLB). */
export async function solveBigCube(n: number, method: BigCubeEngineMethod, facelets: string): Promise<BigCubeEngineSolution> {
  if (typeof Worker === "undefined") return solveLocally(n, method, facelets);
  let forget = () => {};
  const response = await new Promise<BigCubeWorkerResponse | null | "stopped">(resolve => {
    const id = nextId++;
    pending.set(id, resolve);
    const target = getWorker();
    forget = onStopSolving(() => {
      // Worker đang tính đồng bộ nên chỉ bỏ hẳn mới dừng được; lượt sau dựng lại thư viện 3-cycle.
      for (const waiting of pending.values()) waiting("stopped");
      pending.clear();
      target.terminate();
      worker = null;
    });
    target.postMessage({ id, n, method, facelets } satisfies BigCubeWorkerRequest);
  });
  forget();
  if (response === "stopped") throw new SolveStoppedError();
  if (!response) return solveLocally(n, method, facelets);
  if (!response.ok) throw new Error(response.error);
  return response.solution;
}

/** Giải một scramble; nước đi lạ báo lỗi "Nước đi không hợp lệ" như bản TS. */
export async function solveBigCubeScramble(n: number, method: BigCubeEngineMethod, scramble: string): Promise<BigCubeEngineSolution> {
  const tokens = parseNxnMoves(scramble);
  if (!tokens.length) throw new Error("empty");
  for (const token of tokens) if (!nxnMovePerm(n, token)) throw new Error(`Nước đi không hợp lệ: ${token}`);
  return solveBigCube(n, method, nxnStateFromScramble(n, tokens.join(" ")));
}
