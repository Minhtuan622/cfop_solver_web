/* tslint:disable */
/* eslint-disable */
export interface BigCubePhase {
    name: string;
    moves: string[];
    note?: string;
}

export interface BigCubeSolution {
    moves: string[];
    phases: BigCubePhase[];
}

export interface BldAnalysis {
    method: string;
    buffers: BldBuffers;
    edges: BldPieces;
    corners: BldPieces;
    special: BldSpecial;
    solved: boolean;
    catalog: BldCatalog;
}

export interface BldBuffer {
    letter: string;
    position: string;
}

export interface BldBuffers {
    edge: BldBuffer;
    corner: BldBuffer;
}

export interface BldCatalog {
    provider: string;
    source: string;
    note: string;
}

export interface BldCycle {
    buffer: string;
    targets: string[];
    cycle_break: boolean;
    memo: string;
    execution_keys: string[];
}

export interface BldPieces {
    cycles: BldCycle[];
    memo: string[];
    execution_keys: string[];
}

export interface BldSpecial {
    parity: boolean;
    edge_flips: string[];
    corner_twists: CornerTwist[];
    edge_orientation_sum: number;
    corner_orientation_sum: number;
}

export interface CornerTwist {
    position: string;
    direction: string;
}

export interface DirectAttempt {
    slots: string[];
    nodes: number;
    budget: number;
    depth: number;
    status: string;
}

export interface DirectSearch {
    node_budget: number;
    attempts: DirectAttempt[];
}

export interface LastLayerTelemetry {
    requested: string;
    achieved: string;
    attempts: string[];
    case_id: string | undefined;
    fallback_count: number;
    did_fallback: boolean;
}

export interface OpeningTelemetry {
    requested: string;
    target: string;
    achieved: string;
    attempts: string[];
    method: string;
    fallback_count: number;
    did_fallback: boolean;
    direct_search: DirectSearch;
}

export interface PhaseResult {
    name: string;
    algorithm: string;
    moves: string[];
    state_after: string;
    valid_after: boolean;
    predicate_after: boolean;
    case_id: string | undefined;
    start: number;
    end: number;
}

export interface SolveOptions {
    crossColor?: string | undefined;
    opening?: string | undefined;
    lastLayer?: string | undefined;
    openingDepth?: number | undefined;
    openingFindResult?: boolean | undefined;
    directNodeBudget?: number | undefined;
    preferredSlot?: string | undefined;
    f2lSlotOrder?: string[] | undefined;
    excludedSlots?: string[] | undefined;
    timeBudgetSec?: number | undefined;
    nodeBudget?: number | undefined;
}

export interface SolverError {
    code: string;
    message: string;
}

export interface SolverResult {
    initial_state: string;
    final_state: string;
    algorithm: string;
    phases: PhaseResult[];
    trace: TraceStep[];
    opening: OpeningTelemetry;
    last_layer: LastLayerTelemetry;
}

export interface SquareOnePhase {
    name: string;
    moves: string[];
}

export interface SquareOneSolution {
    phases: SquareOnePhase[];
}

export interface TraceStep {
    index: number;
    phase: string;
    move: string;
    state: string;
}


export function analyzeBld(stickers: string): BldAnalysis;

/**
 * BLD khối 4×4–7×7 (chuỗi URFDLB).
 */
export function bigCubeBld(n: number, facelets: string): BigCubeSolution;

/**
 * Giải khối 4×4–7×7 (chuỗi URFDLB) bằng Reduction, Yau hoặc Hoya; khối 3×3 cuối dùng CFOP.
 */
export function bigCubeSolve(n: number, method: string, facelets: string): BigCubeSolution;

export function crossLengths(stickers: string): Uint8Array;

/**
 * Tìm kiếm hai chiều của Megaminx layer-by-layer. Trả về chỉ số các nước đi, `undefined` nếu không tìm được.
 */
export function minxPlaceSearch(orbits: Uint8Array | number[], pieces: Uint8Array | number[], start: Int16Array | number[], to_corners: Int16Array | number[], delta_corners: Int8Array | number[], to_edges: Int16Array | number[], delta_edges: Int8Array | number[], inverse_of: Uint8Array | number[], side_depth: number, node_budget: number): Uint8Array | undefined;

export function scrambleToStickers(scramble: string): string;

export function solve(stickers: string, options?: SolveOptions | null, onProgress?: Function | null): SolverResult;

/**
 * Giải Square-1 ba pha (Cube Shape, Separate Layers, Permute) từ mảng 24 wedge của cubing.
 */
export function squareOneSolve(state: Uint8Array | number[], equatorFlipped: boolean): SquareOneSolution;

export function warmUp(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly analyzeBld: (a: number, b: number) => [number, number, number];
    readonly bigCubeBld: (a: number, b: number, c: number) => [number, number, number];
    readonly bigCubeSolve: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly crossLengths: (a: number, b: number) => [number, number, number, number];
    readonly minxPlaceSearch: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number) => [number, number, number, number];
    readonly scrambleToStickers: (a: number, b: number) => [number, number, number, number];
    readonly solve: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly squareOneSolve: (a: number, b: number, c: number) => [number, number, number];
    readonly warmUp: () => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
