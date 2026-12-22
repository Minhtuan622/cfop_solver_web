/** Thân yêu cầu từ mức này trở lên thì nén gzip trước khi gửi (dữ liệu đồng bộ lịch sử giải có thể tới vài MB). */
export const GZIP_MIN_BODY_CHARS = 32_000;

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** Nếu đường truyền hay máy chủ không nhận thân đã nén thì gửi lại bản thường và thôi nén tới khi tải lại trang. */
let gzipRefused = false;
export const resetGzipFallback = () => {
  gzipRefused = false;
};

/** Bọc fetch: nén thân JSON lớn bằng gzip. Máy chủ (express.json) tự giải nén theo Content-Encoding. */
export function withGzipBodies(fetcher: Fetcher): Fetcher {
  return async (input, init) => {
    const body = init?.body;
    if (gzipRefused || typeof body !== "string" || body.length < GZIP_MIN_BODY_CHARS || typeof CompressionStream === "undefined") {
      return fetcher(input, init);
    }
    let compressed: ArrayBuffer;
    try {
      const stream = new Blob([body]).stream().pipeThrough(new CompressionStream("gzip"));
      compressed = await new Response(stream).arrayBuffer();
    } catch {
      return fetcher(input, init);
    }
    const headers = new Headers(init?.headers);
    headers.set("content-encoding", "gzip");
    const response = await fetcher(input, { ...init, body: compressed, headers });
    // Lỗi của tRPC luôn là JSON; lỗi giải nén ở tầng trước đó thì không.
    const refused = (response.status === 400 || response.status === 415) && !(response.headers.get("content-type") ?? "").includes("json");
    if (!refused) return response;
    gzipRefused = true;
    return fetcher(input, init);
  };
}
