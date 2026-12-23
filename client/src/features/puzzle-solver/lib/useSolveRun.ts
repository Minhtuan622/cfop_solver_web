import { useCallback, useEffect, useRef, useState } from "react";
import { stopSolving } from "./stopSolving";

/** Sau chừng này thì dòng "Đang giải…" nói thêm là lượt này lâu hơn thường. */
const SLOW_AFTER_MS = 5_000;

/**
 * Một lượt giải tại một thời điểm. `begin()` trả về hàm `current()`: kết quả của lượt đã bị dừng (bấm Dừng, đổi một
 * trong `inputs`, rời trang) thì bỏ, không ghi đè màn hình. `onStop` là phần dừng riêng của nơi gọi (bộ giải WASM).
 * Gọi trước các effect tự giải để lần đổi đầu vào không dừng nhầm lượt vừa bắt đầu.
 */
export function useSolveRun(inputs: readonly unknown[], onStop?: () => void) {
  const run = useRef(0);
  const busy = useRef(false);
  const stopRef = useRef(onStop);
  stopRef.current = onStop;
  const [running, setRunning] = useState(0);
  const [slow, setSlow] = useState(false);

  const stop = useCallback(() => {
    if (!busy.current) return false;
    busy.current = false;
    run.current += 1;
    setRunning(0);
    stopRef.current?.();
    stopSolving();
    return true;
  }, []);

  const begin = useCallback(() => {
    stop();
    busy.current = true;
    const id = ++run.current;
    setRunning(id);
    const current = () => id === run.current;
    const end = () => {
      if (!current()) return;
      busy.current = false;
      setRunning(0);
    };
    return { current, end };
  }, [stop]);

  const previousInputs = useRef(inputs);
  useEffect(() => {
    const changed = inputs.some((input, index) => !Object.is(input, previousInputs.current[index]));
    previousInputs.current = inputs;
    if (changed) stop();
  });

  useEffect(() => {
    setSlow(false);
    if (!running) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [running]);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // StrictMode gỡ rồi gắn lại ngay: chỉ dừng khi trang thật sự đã rời đi.
      queueMicrotask(() => {
        if (!mounted.current) stop();
      });
    };
  }, [stop]);

  return { begin, stop, loading: running !== 0, slow };
}
