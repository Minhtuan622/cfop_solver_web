import type { QueryClient, QueryKey } from "@tanstack/react-query";

const isMe = (key: QueryKey) => Array.isArray(key[0]) && key[0].join(".") === "cfopAccount.me";

/**
 * Khóa truy vấn không chứa id tài khoản, nên đăng xuất rồi vào tài khoản khác (hay đổi ở tab
 * khác) thì dữ liệu của người trước vẫn nằm trong bộ nhớ đệm. Thấy id đổi là bỏ hết.
 */
export function resetOnAccountChange(queryClient: QueryClient) {
  let known: number | null | undefined;
  return queryClient.getQueryCache().subscribe(event => {
    if (event.type !== "updated" || event.action.type !== "success" || !isMe(event.query.queryKey)) return;
    const id = (event.query.state.data as { id: number } | null | undefined)?.id ?? null;
    const changed = known !== undefined && known !== id;
    known = id;
    if (changed) void queryClient.resetQueries({ predicate: query => !isMe(query.queryKey) });
  });
}

const sessionGone = (error: unknown) => error instanceof Error && error.message === "CFOP_ACCOUNT_REQUIRED";

/**
 * Phiên hết hạn (hay bị đăng xuất từ thiết bị khác) thì `cfopAccount.me` còn nhớ tài khoản cũ một lúc, và trang vẫn vẽ như
 * đang đăng nhập trong khi lệnh nào cũng bị từ chối. Bị từ chối vì vậy thì hỏi lại ngay để trang mời đăng nhập lại.
 */
export function recheckAccountOnExpiry(queryClient: QueryClient) {
  const recheck = (error: unknown) => {
    if (!sessionGone(error)) return;
    const me = queryClient.getQueryCache().findAll({ predicate: query => isMe(query.queryKey) }).find(query => query.state.data);
    if (me && me.state.fetchStatus === "idle") void queryClient.invalidateQueries({ queryKey: me.queryKey });
  };
  const stopQueries = queryClient.getQueryCache().subscribe(event => {
    if (event.type === "updated" && event.action.type === "error") recheck(event.query.state.error);
  });
  const stopMutations = queryClient.getMutationCache().subscribe(event => {
    if (event.type === "updated" && event.action.type === "error") recheck(event.mutation.state.error);
  });
  return () => {
    stopQueries();
    stopMutations();
  };
}
