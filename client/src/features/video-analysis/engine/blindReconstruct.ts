import { SOLVED_FAST_STATE, invertAlgorithm } from "@/lib/fastCube";
import type { ReconstructedMove } from "../lib/reconstruction";
import { adjacencyCounts, clusterColors, oppositePairs, uniformFaceClusters } from "./colorClusters";
import { withRuns, type MotionSegments } from "./motionSegments";
import { searchMoves, type Observation } from "./moveSearch";
import { MS_PER_MOVE_BOUND, SAME_LOOK, analyzeFrames, confidenceForRun, visibleDifference, type ReconstructInput } from "./reconstructVideo";

export type BlindInput = Omit<ReconstructInput, "scramble" | "inspection">;

export type BlindResult = {
  moves: ReconstructedMove[];
  /** Scramble suy ngược từ lời giải: áp lên khối đã giải thì ra đúng trạng thái lúc bắt đầu giải (sau khi xoay khối lúc quan sát). */
  scramble: string;
  /** Lý do không đọc được, nếu có. */
  failure?: "no-cube" | "no-solved-end" | "no-observed-turns";
  stills: number;
  runs: number;
  threshold: number;
  energies: number[];
  lostFrames: number;
};

const ROTATION = /^[xyz]/;

/**
 * Dựng lại lời giải chỉ từ video, không cần scramble hay hướng cầm. Học 6 cụm màu từ chính các khung hình, tìm các cặp màu
 * đối diện (hai màu không bao giờ chung một khối con), lấy lần dừng cuối ở trạng thái đã giải để đặt tên mặt, rồi tìm ngược
 * từ khối đã giải về lúc bắt đầu bằng cùng beam search. Các xoay cả khối ở đầu video (lúc quan sát) bị bỏ khỏi lời giải.
 */
export async function reconstructBlind(input: BlindInput): Promise<BlindResult> {
  const { energies, rawSegments, quietRead, lostFrames } = await analyzeFrames(input);
  const fail = (failure: BlindResult["failure"], segments = rawSegments): BlindResult => ({ moves: [], scramble: "", failure, stills: segments.stills.length, runs: segments.runs.length, threshold: segments.threshold, energies, lostFrames });
  const reads = rawSegments.stills.map(quietRead);
  if (rawSegments.stills.length < 2 || reads.every(read => !read)) return fail("no-cube");

  const palette = clusterColors(reads.flatMap(read => read?.filter(sample => !sample.occluded).map(sample => sample.rgb) ?? []));
  const looks = reads.map(read => (read ? read.map(sample => (sample.occluded ? null : palette.assign(sample.rgb).cluster)) : null));
  // Six initialized cluster centres do not establish six observed colours.
  // As in known mode, retain the original comparison policy when the actual
  // observations cannot support a complete colour vocabulary.
  const comparePartialOverlap = new Set(looks.flatMap(look => look?.filter(cluster => cluster !== null) ?? [])).size === 6;
  const opposite = oppositePairs(adjacencyCounts(looks.filter((look): look is (number | null)[] => look !== null)));

  // Lần dừng đầu tiên của đoạn cuối cùng mà ba mặt nhìn thấy đều đồng màu: khối vừa giải xong, đặt tên mặt theo nó.
  let last = -1;
  for (let i = looks.length - 1; i >= 0 && last < 0; i -= 1) if (looks[i] && uniformFaceClusters(looks[i]!)) last = i;
  if (last < 1) return fail("no-solved-end");
  let end = last;
  while (end > 0 && looks[end - 1] && uniformFaceClusters(looks[end - 1]!)) end -= 1;
  if (end < 1) return fail("no-solved-end");
  const [u, r, f] = uniformFaceClusters(looks[end]!)!;
  const letterOf = new Map<number, string>([[u, "U"], [r, "R"], [f, "F"], [opposite[u], "D"], [opposite[r], "L"], [opposite[f], "B"]]);
  if (letterOf.size < 6) return fail("no-solved-end");

  const observe = (index: number): Observation => {
    const read = reads[index];
    if (!read) return { letters: Array(27).fill(null) };
    const letters: (string | null)[] = [];
    const weights: number[] = [];
    for (const sample of read) {
      if (sample.occluded) {
        letters.push(null);
        weights.push(0);
        continue;
      }
      const { cluster, margin } = palette.assign(sample.rgb);
      letters.push(letterOf.get(cluster) ?? null);
      weights.push(Math.max(0.4, Math.min(1, 0.4 + margin / 12)));
    }
    return { letters, weights };
  };

  // Chỉ giữ tới lần giải xong; gộp các lần dừng liền nhau trông y hệt (nhiễu chia đôi một lần dừng thật).
  const stills: MotionSegments["stills"] = [rawSegments.stills[0]];
  const rawObservations = Array.from({ length: end + 1 }, (_, index) => observe(index));
  const kept: Observation[] = [rawObservations[0]];
  for (let i = 1; i <= end; i += 1) {
    const still = rawSegments.stills[i];
    const observation = rawObservations[i];
    const difference = visibleDifference(kept[kept.length - 1], observation, comparePartialOverlap);
    if (i < end && difference !== null && difference <= SAME_LOOK) {
      const previous = stills[stills.length - 1];
      stills[stills.length - 1] = { from: previous.from, to: still.to, representative: energies[still.representative] < energies[previous.representative] ? still.representative : previous.representative };
    } else {
      stills.push(still);
      kept.push(observation);
    }
  }
  const segments = { ...withRuns(stills), threshold: rawSegments.threshold };
  if (segments.stills.length < 2) return fail("no-solved-end", segments);
  // Identical, fully observed solved looks can be separated by camera motion
  // or a visibility gap. The final still is retained to anchor real solves,
  // but in this case a mandatory search move would only invent a scramble.
  // This is an ambiguous read, not proof that hidden/cancelling turns never happened.
  const fullyObservedSolved = (observation: Observation) => observation.letters.length === 27 &&
    observation.letters.every((letter, index) => letter === SOLVED_FAST_STATE[index]);
  if (kept.every(fullyObservedSolved)) return fail("no-observed-turns", segments);
  // A complete solved endpoint can also agree with every visible sticker in
  // partial earlier views. Do not force a move from that evidence either.
  // Examine all raw observations: a contradictory view may have been merged
  // away. Require readable evidence in each and a fully observed endpoint;
  // sparse/unknown endpoints or any observed contradiction are not this case.
  if (fullyObservedSolved(rawObservations[end]) && rawObservations.every(observation =>
    observation.letters.length === 27 && observation.letters.some(letter => letter !== null) &&
    observation.letters.every((letter, index) => letter === null || letter === SOLVED_FAST_STATE[index]))) {
    return fail("no-observed-turns", segments);
  }

  // Tìm ngược: từ khối đã giải, mỗi đoạn chuyển động đi từ sau ra trước.
  const reversedObservations = kept.slice(0, -1).reverse();
  const runs = [...segments.runs].reverse();
  const maxMoves = runs.map(run => Math.max(1, Math.min(3, Math.floor((((run.to - run.from + 1) * 1000) / input.fps) / MS_PER_MOVE_BOUND) + 1)));
  const allowStationary = segments.runs.map((_, i) => visibleDifference(kept[i], kept[i + 1], comparePartialOverlap) === null).reverse();
  const steps = searchMoves(SOLVED_FAST_STATE, reversedObservations, { maxMoves, allowStationary, requireSolved: false });

  const moves: ReconstructedMove[] = [];
  steps.forEach((step, index) => {
    if (!step.moves.length) return;
    const run = runs[index];
    const startMs = (run.from * 1000) / input.fps;
    const endMs = ((run.to + 1) * 1000) / input.fps;
    const forward = invertAlgorithm(step.moves.join(" ")).split(" ");
    const slice = (endMs - startMs) / forward.length;
    const confidence = confidenceForRun(steps, allowStationary, index);
    forward.forEach((move, inRun) => moves.unshift({ move, startMs: Math.round(startMs + slice * inRun), endMs: Math.round(startMs + slice * (inRun + 1)), confidence }));
  });
  // moves được chèn đầu mảng theo thứ tự đảo ngược của từng bước, nên trong một bước thứ tự đã bị đảo: sắp lại theo thời gian.
  moves.sort((a, b) => a.startMs - b.startMs);
  while (moves.length && ROTATION.test(moves[0].move)) moves.shift();
  return { moves, scramble: invertAlgorithm(moves.map(move => move.move).join(" ")), stills: segments.stills.length, runs: segments.runs.length, threshold: segments.threshold, energies, lostFrames };
}
