import { SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { wcaLettersToStudio } from "@/lib/scrambleOrientation";

/** Khối sau khi scramble, cầm U trắng F xanh, theo chữ cái màu của CubeNet. */
export function safeScrambleState(scramble: string) {
  try {
    return wcaLettersToStudio(stateFromScramble(scramble));
  } catch {
    return SOLVED_FAST_STATE;
  }
}
