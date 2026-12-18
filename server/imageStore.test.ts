import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearImageCache, listStoredImages, loadImage, readR2Config, setImageStoreFetchForTests, storeImage, type R2Config,
} from "./services/imageStore";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const CONFIG: R2Config = { accountId: "0123456789abcdef0123456789abcdef", bucket: "cfop-images", accessKeyId: "key", secretAccessKey: "secret" };
const TOKEN = "abcdefghijklmnopqrstuvwx";

const calls: Request[] = [];
let reply: (request: Request) => Response | Promise<Response> = () => new Response(null, { status: 200 });

beforeEach(() => {
  calls.length = 0;
  reply = () => new Response(null, { status: 200 });
  setImageStoreFetchForTests((async (input: RequestInfo | URL) => {
    const request = input as Request;
    calls.push(request);
    return reply(request);
  }) as typeof fetch);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  setImageStoreFetchForTests(null);
  vi.restoreAllMocks();
});

describe("cấu hình R2", () => {
  it("chỉ bật khi có đủ bốn biến hợp lệ", () => {
    const env = { R2_ACCOUNT_ID: CONFIG.accountId, R2_BUCKET: "cfop-images", R2_ACCESS_KEY_ID: "key", R2_SECRET_ACCESS_KEY: "secret" };
    expect(readR2Config(env)).toEqual(CONFIG);
    expect(readR2Config({ ...env, R2_SECRET_ACCESS_KEY: "" })).toBeNull();
    expect(readR2Config({ ...env, R2_ACCOUNT_ID: "not-an-id" })).toBeNull();
    expect(readR2Config({ ...env, R2_BUCKET: "Bad_Bucket" })).toBeNull();
  });
});

describe("lưu ảnh", () => {
  it("chưa có R2 thì giữ data URL trong MySQL như cũ", async () => {
    expect(await storeImage("feed", TOKEN, PNG, null)).toBe(PNG);
    expect(calls).toHaveLength(0);
  });

  it("đưa byte ảnh lên R2 và chỉ ghi dấu vào MySQL", async () => {
    expect(await storeImage("chat", TOKEN, PNG, CONFIG)).toBe("r2:image/png");
    expect(calls[0].method).toBe("PUT");
    expect(calls[0].url).toBe(`https://${CONFIG.accountId}.r2.cloudflarestorage.com/cfop-images/chat/${TOKEN}`);
    expect(calls[0].headers.get("content-type")).toBe("image/png");
    expect(calls[0].headers.get("authorization")).toContain("AWS4-HMAC-SHA256");
  });

  it("R2 lỗi thì vẫn lưu được vào MySQL", async () => {
    reply = () => new Response("nope", { status: 500 });
    expect(await storeImage("feed", TOKEN, PNG, CONFIG)).toBe(PNG);
    reply = () => { throw new Error("network down"); };
    expect(await storeImage("feed", TOKEN, PNG, CONFIG)).toBe(PNG);
  });
});

describe("đọc ảnh", () => {
  it("đọc ảnh cũ còn trong MySQL mà không gọi R2", async () => {
    const image = await loadImage("feed", TOKEN, PNG, CONFIG);
    expect(image?.mime).toBe("image/png");
    expect(calls).toHaveLength(0);
  });

  it("lấy ảnh từ R2 một lần rồi giữ trong bộ nhớ", async () => {
    clearImageCache();
    const bytes = Buffer.from(PNG.split(",")[1], "base64");
    reply = () => new Response(new Uint8Array(bytes), { status: 200 });
    const first = await loadImage("feed", TOKEN, "r2:image/png", CONFIG);
    const second = await loadImage("feed", TOKEN, "r2:image/png", CONFIG);
    expect(first?.bytes.equals(bytes)).toBe(true);
    expect(second?.bytes.equals(bytes)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe("GET");
  });

  it("ảnh không còn trên R2 thì báo không có", async () => {
    clearImageCache();
    reply = () => new Response(null, { status: 404 });
    expect(await loadImage("chat", TOKEN, "r2:image/webp", CONFIG)).toBeNull();
    expect(await loadImage("chat", TOKEN, "r2:text/html", CONFIG)).toBeNull();
  });
});

describe("liệt kê ảnh trên R2", () => {
  it("đọc khoá, giờ sửa và trang tiếp theo", async () => {
    reply = () => new Response(`<?xml version="1.0"?><ListBucketResult><IsTruncated>true</IsTruncated>
      <Contents><Key>feed/aaa</Key><LastModified>2026-12-01T00:00:00.000Z</LastModified></Contents>
      <Contents><Key>feed/bbb</Key><LastModified>2026-12-02T00:00:00.000Z</LastModified></Contents>
      <NextContinuationToken>next&amp;1</NextContinuationToken></ListBucketResult>`);
    const page = await listStoredImages("feed/", null, CONFIG);
    expect(page.objects.map(object => object.key)).toEqual(["feed/aaa", "feed/bbb"]);
    expect(page.objects[0].lastModified).toBe(Date.parse("2026-12-01T00:00:00.000Z"));
    expect(page.next).toBe("next&1");
    expect(new URL(calls[0].url).searchParams.get("prefix")).toBe("feed/");
  });
});
