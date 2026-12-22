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
