import { useEffect, useState } from "react";

const LIMIT = 20;

export type ScrambleStep<T> = { eventId: string; scramble: string; extra: T };

/** Thêm scramble đang hiện vào cuối danh sách; đổi loại Rubik thì làm lại từ đầu. */
export function pushScramble<T>(steps: ScrambleStep<T>[], next: ScrambleStep<T>) {
  if (!next.scramble) return steps;
  const same = steps.filter(step => step.eventId === next.eventId);
  if (same.at(-1)?.scramble === next.scramble) return steps;
  return [...same, next].slice(-LIMIT);
}

/** Nhớ các scramble vừa hiện (chỉ trong phiên trang này) để quay lại cái trước. */
export function useScrambleHistory<T>(eventId: string, scramble: string, extra: T) {
  const [steps, setSteps] = useState<ScrambleStep<T>[]>([]);
  useEffect(() => {
    setSteps(current => pushScramble(current, { eventId, scramble, extra }));
    // `extra` đi cùng scramble; chỉ scramble mới hay loại mới mới tính là một bước.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, scramble]);
  const previous = steps.at(-1)?.scramble === scramble ? steps.at(-2) : steps.at(-1);
  const back = () => {
    if (!previous) return null;
    setSteps(steps.slice(0, steps.lastIndexOf(previous) + 1));
    return previous;
  };
  return { previous: previous?.eventId === eventId ? previous : undefined, back };
}
