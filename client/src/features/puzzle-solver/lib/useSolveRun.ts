import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { stopSolving } from "./stopSolving";

/** Sau chừng này thì dòng "Đang giải…" nói thêm là lượt này lâu hơn thường. */
const SLOW_AFTER_MS = 5_000;

function sameInputs(a: readonly unknown[], b: readonly unknown[]) {
  return a.length === b.length && a.every((input, index) => Object.is(input, b[index]));
}

/**
 * Một lượt giải tại một thời điểm. `begin()` trả về hàm `current()`: kết quả của lượt đã bị dừng (bấm Dừng, đổi một
 * trong `inputs`, rời trang) thì bỏ, không ghi đè màn hình. `onStop` là phần dừng riêng của nơi gọi (bộ giải WASM).
 * Gọi trước các effect tự giải để lần đổi đầu vào không dừng nhầm lượt vừa bắt đầu.
 */
export function useSolveRun(inputs: readonly unknown[], onStop?: () => void) {
  const run = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(true);
  const latestInputs = useRef(inputs);
  // Keep committed input values, including for a run started in a caller's
  // layout effect before this hook's passive cancellation check.
  useLayoutEffect(() => { latestInputs.current = inputs; });
  const startedInputs = useRef<readonly unknown[] | null>(null);
  const stopRef = useRef(onStop);
  stopRef.current = onStop;
  const [running, setRunning] = useState(0);
  const [slow, setSlow] = useState(false);

  const stop = useCallback(() => {
    if (!busy.current) return false;
    busy.current = false;
    startedInputs.current = null;
    run.current += 1;
    setRunning(0);
    stopRef.current?.();
    stopSolving();
    return true;
  }, []);

  const begin = useCallback(() => {
    stop();
    busy.current = true;
    // Snapshot the inputs of the render that owns this new run. A passive
    // effect from an earlier input→follow transition must not cancel it.
    const snapshot = [...latestInputs.current];
    startedInputs.current = snapshot;
    const id = ++run.current;
    setRunning(id);
    // A worker can complete between a genuine input commit and passive
    // cancellation. Its result is already stale at that commit.
    // Teardown invalidates results at the commit too; the StrictMode-safe
    // worker stop may be deferred until the next microtask.
    const current = () => mounted.current && id === run.current && sameInputs(snapshot, latestInputs.current);
    const end = () => {
      if (!current()) return;
      busy.current = false;
      startedInputs.current = null;
      setRunning(0);
    };
    return { current, end };
  }, [stop]);

  useEffect(() => {
    const started = startedInputs.current;
    const committed = latestInputs.current;
    if (started && !sameInputs(started, committed)) stop();
  });

  useEffect(() => {
    setSlow(false);
    if (!running) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [running]);

  useLayoutEffect(() => {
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
