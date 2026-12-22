import { FACE_MOVES } from "./curriculum";

export type Turn = "cw" | "ccw" | "half";
export type MoveSpec = { face: (typeof FACE_MOVES)[number]; turn: Turn };
export type QuizQuestion = { move: string; options: MoveSpec[]; answer: number };

const TURNS: readonly Turn[] = ["cw", "ccw", "half"];

export function parseMoveSpec(move: string): MoveSpec | null {
  const face = move[0] as MoveSpec["face"];
  if (!FACE_MOVES.includes(face)) return null;
  const rest = move.slice(1);
  if (rest === "") return { face, turn: "cw" };
  if (rest === "'") return { face, turn: "ccw" };
  if (rest === "2") return { face, turn: "half" };
  return null;
}

export function moveName(spec: MoveSpec): string {
  return spec.face + (spec.turn === "ccw" ? "'" : spec.turn === "half" ? "2" : "");
}

export function sameSpec(a: MoveSpec, b: MoveSpec) {
  return a.face === b.face && a.turn === b.turn;
}

/** Bài kiểm tra: đưa một ký hiệu, chọn mô tả đúng trong 4 lựa chọn. */
export function buildQuiz(random: () => number, length: number, only?: readonly MoveSpec[]): QuizQuestion[] {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const shuffle = <T,>(list: T[]) => {
    const copy = [...list];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
    }
    return copy;
  };
  const questions: QuizQuestion[] = [];
  let previous = "";
  // `only`: bài luyện lại, mỗi nước đã sai hỏi đúng một lần theo thứ tự ngẫu nhiên.
  const fixed = only ? shuffle([...only]) : null;
  while (questions.length < (fixed ? fixed.length : length)) {
    const spec: MoveSpec = fixed ? fixed[questions.length]! : { face: pick(FACE_MOVES), turn: pick(TURNS) };
    const move = moveName(spec);
    if (!fixed && move === previous) continue;
    previous = move;
    const options: MoveSpec[] = [spec];
    const wrong: MoveSpec[] = [];
    for (const turn of TURNS) if (turn !== spec.turn) wrong.push({ face: spec.face, turn });
    wrong.push({ face: pick(FACE_MOVES.filter(face => face !== spec.face)), turn: spec.turn });
    for (const option of shuffle(wrong)) {
      if (options.length < 4 && !options.some(item => sameSpec(item, option))) options.push(option);
    }
    const shuffled = shuffle(options);
    questions.push({ move, options: shuffled, answer: shuffled.findIndex(option => sameSpec(option, spec)) });
  }
  return questions;
}
