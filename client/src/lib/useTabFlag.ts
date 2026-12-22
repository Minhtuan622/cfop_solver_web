import { useEffect, useRef } from "react";

/** Khi value đổi lúc tab đang ẩn, gắn nhãn vào đầu tiêu đề tab cho tới khi người dùng quay lại. */
export function useTabFlag(value: number | undefined, label: string) {
  const previous = useRef(value);
  useEffect(() => {
    const before = previous.current;
    previous.current = value;
    if (before === undefined || value === undefined || before === value || !document.hidden) return;
    const title = document.title;
    const flagged = `● ${label} · ${title}`;
    document.title = flagged;
    const restore = () => {
      if (document.hidden) return;
      if (document.title === flagged) document.title = title;
      document.removeEventListener("visibilitychange", restore);
    };
    document.addEventListener("visibilitychange", restore);
    return () => {
      document.removeEventListener("visibilitychange", restore);
      if (document.title === flagged) document.title = title;
    };
  }, [value, label]);
}
