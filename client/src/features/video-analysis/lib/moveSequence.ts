import { layerTurnFor, type Axis } from "./moveGeometry";

/** Khối tối đa (số move mỗi bên) được coi là cách viết khác nhau của cùng một thao tác cùng trục. */
const MAX_BLOCK = 3;

type LayerKey = { axis: Axis; key: number };

/** Mã hoá lượng xoay (một phần tư vòng, mod 4) của 3 lớp -1, 0, 1 trên trục của move thành số 0..63. */
function layerKeyOf(move: string): LayerKey | null {
  const turn = layerTurnFor(move);
  if (!turn) return null;
  const quarters = (((Math.round(turn.angle / (Math.PI / 2)) % 4) + 4) % 4) as number;
  const key = [-1, 0, 1].reduce((sum, layer, slot) => sum + (turn.layers.includes(layer) ? quarters : 0) * 4 ** slot, 0);
  return { axis: turn.axis, key };
}

function addLayerKeys(left: number, right: number): number {
  let sum = 0;
  for (let slot = 0; slot < 3; slot += 1) {
    const digit = (Math.floor(left / 4 ** slot) % 4) + (Math.floor(right / 4 ** slot) % 4);
    sum += (digit % 4) * 4 ** slot;
  }
  return sum;
}

/** Tác dụng gộp của một đoạn move liên tiếp cùng trục; `null` nếu đoạn trộn nhiều trục hoặc có ký hiệu lạ. */
function blockKey(keys: readonly (LayerKey | null)[], start: number, end: number): LayerKey | null {
  let axis: Axis | null = null;
  let key = 0;
  for (let index = start; index < end; index += 1) {
    const item = keys[index];
    if (!item || (axis && item.axis !== axis)) return null;
    axis = item.axis;
    key = addLayerKeys(key, item.key);
  }
  return axis ? { axis, key } : null;
}

/** MAX_BLOCK is three: a removable zero-net group is either the whole
 * block or a pair (possibly commuting/non-adjacent). */
function cancelledTurnCount(keys: readonly (LayerKey | null)[], start: number, end: number, block: LayerKey): number {
  if (block.key === 0) return end - start;
  for (let i = start; i < end; i += 1)
    for (let j = i + 1; j < end; j += 1)
      if (addLayerKeys(keys[i]!.key, keys[j]!.key) === 0) return 2;
  return 0;
}

export type AlignmentOp =
  | { kind: "match"; predicted: number; truth: number }
  /** Hai đoạn ngắn cùng trục có cùng tác dụng (R R ↔ R2, R M' ↔ r, L R ↔ R L), hoặc một đoạn tự triệt tiêu (R R') trong đáp án. Đoạn tự triệt tiêu trong chuỗi đoán vẫn tính là move thừa. */
  | { kind: "equivalent"; predicted: number[]; truth: number[] }
  | { kind: "substitute"; predicted: number; truth: number }
  | { kind: "insert"; predicted: number }
  | { kind: "delete"; truth: number };

const range = (start: number, end: number) => Array.from({ length: end - start }, (_, offset) => start + offset);

/**
 * Căn chuỗi đoán với đáp án theo khoảng cách chỉnh sửa (Levenshtein) trên từng move, nhưng cho phép ghép
 * miễn phí các đoạn ngắn cùng trục có cùng tác dụng lên khối, để cách viết khác nhau không bị tính là lỗi.
 * Lỗi đếm trên move gốc nên một move sai không kéo theo move bên cạnh. `insert` là move thừa trong chuỗi đoán,
 * `delete` là move của đáp án bị bỏ sót; số op `substitute` + `insert` + `delete` bằng khoảng cách chỉnh sửa.
 */
export function alignMoveSequences(predicted: readonly string[], truth: readonly string[]): AlignmentOp[] {
  const rows = predicted.length + 1;
  const cols = truth.length + 1;
  const predictedKeys = predicted.map(layerKeyOf);
  const truthKeys = truth.map(layerKeyOf);
  const cost = new Uint32Array(rows * cols);
  // Bước lùi tại mỗi ô: số move lấy từ chuỗi đoán (a) và từ đáp án (b), cùng loại bước.
  const stepA = new Uint8Array(rows * cols);
  const stepB = new Uint8Array(rows * cols);
  const block = new Uint8Array(rows * cols);

  for (let i = 0; i < rows; i += 1)
    for (let j = 0; j < cols; j += 1) {
      const cell = i * cols + j;
      if (!i && !j) continue;
      let best = Number.MAX_SAFE_INTEGER;
      const consider = (a: number, b: number, value: number, isBlock: boolean) => {
        if (value >= best) return;
        best = value;
        stepA[cell] = a;
        stepB[cell] = b;
        block[cell] = isBlock ? 1 : 0;
      };
      const same = i > 0 && j > 0 && predicted[i - 1] === truth[j - 1];
      if (same) consider(1, 1, cost[cell - cols - 1], false);
      for (let a = 0; a <= Math.min(MAX_BLOCK, i); a += 1)
        for (let b = 0; b <= Math.min(MAX_BLOCK, j); b += 1) {
          if (a + b < 2 || (a === 1 && b === 1)) continue;
          const left = a ? blockKey(predictedKeys, i - a, i) : null;
          const right = b ? blockKey(truthKeys, j - b, j) : null;
          const equivalent =
            a && b
              ? left && right && left.axis === right.axis && left.key === right.key
                && cancelledTurnCount(predictedKeys, i - a, i, left) <= cancelledTurnCount(truthKeys, j - b, j, right)
              : !a && right?.key === 0;
          if (equivalent) consider(a, b, cost[(i - a) * cols + (j - b)], true);
        }
      if (i > 0 && j > 0 && !same) consider(1, 1, cost[cell - cols - 1] + 1, false);
      if (j > 0) consider(0, 1, cost[cell - 1] + 1, false);
      if (i > 0) consider(1, 0, cost[cell - cols] + 1, false);
      cost[cell] = best;
    }

  const ops: AlignmentOp[] = [];
  for (let i = predicted.length, j = truth.length; i > 0 || j > 0; ) {
    const cell = i * cols + j;
    const a = stepA[cell];
    const b = stepB[cell];
    if (block[cell]) ops.push({ kind: "equivalent", predicted: range(i - a, i), truth: range(j - b, j) });
    else if (a && b) ops.push({ kind: predicted[i - 1] === truth[j - 1] ? "match" : "substitute", predicted: i - 1, truth: j - 1 });
    else if (b) ops.push({ kind: "delete", truth: j - 1 });
    else ops.push({ kind: "insert", predicted: i - 1 });
    i -= a;
    j -= b;
  }
  return ops.reverse();
}

/** Số lỗi (khoảng cách chỉnh sửa) của một phép căn. */
export function countAlignmentErrors(ops: readonly AlignmentOp[]): number {
  return ops.filter(op => op.kind === "substitute" || op.kind === "insert" || op.kind === "delete").length;
}
