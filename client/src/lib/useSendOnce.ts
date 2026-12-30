import { useRef } from "react";

type Mutation<V> = { mutate: (variables: V, options?: { onSettled?: () => void }) => void };

/** Gửi một lần cho tới khi có kết quả: hai lần bấm liền nhau tới trước khi `isPending` kịp đổi vẫn chỉ gửi một. */
export function useSendOnce<V>(mutation: Mutation<V>) {
  const sending = useRef(false);
  return (variables: V) => {
    if (sending.current) return;
    sending.current = true;
    mutation.mutate(variables, { onSettled: () => { sending.current = false; } });
  };
}
