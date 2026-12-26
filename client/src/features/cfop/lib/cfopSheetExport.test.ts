// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({ value: false }));
vi.mock("@/lib/nativeApp", () => ({ isNativeApp: () => native.value }));
vi.mock("@/lib/pdfWriter", () => ({ buildPdf: () => new Uint8Array([37, 80, 68, 70]) }));
const download = vi.hoisted(() => vi.fn());
const share = vi.hoisted(() => vi.fn());
vi.mock("@/lib/browserDownload", () => ({ downloadFile: download, shareNativeFile: share }));

import { printCanvases, savePdf } from "./cfopSheetExport";

afterEach(() => {
  native.value = false;
  download.mockReset();
  vi.unstubAllGlobals();
});

describe("lưu PDF", () => {
  it("trong app thì lưu qua bảng chia sẻ của hệ điều hành", async () => {
    native.value = true;
    share.mockResolvedValue(true);
    expect(await savePdf([], "a.pdf", "A")).toBe("shared");
    expect(share).toHaveBeenCalledWith("a.pdf", expect.any(Blob));
    expect(download).not.toHaveBeenCalled();
  });

  it("trong app mà không lưu được thì không báo là đã lưu", async () => {
    native.value = true;
    share.mockResolvedValue(false);
    expect(await savePdf([], "a.pdf", "A")).toBe("unavailable");
  });

  it("trên trình duyệt máy tính thì tải xuống như thường", async () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Windows NT 10.0)" });
    expect(await savePdf([], "a.pdf", "A")).toBe("downloaded");
    expect(download).toHaveBeenCalledOnce();
  });
});

describe("in bảng công thức", () => {
  it("chỉ đặt khổ A4 lề 0 trong lúc in bảng, in xong thì gỡ", async () => {
    const print = vi.fn();
    vi.stubGlobal("print", print);
    const canvas = { toDataURL: () => "data:image/jpeg;base64," } as unknown as HTMLCanvasElement;
    const done = printCanvases([canvas]);
    await vi.waitFor(() => expect(print).toHaveBeenCalled());
    const pageRules = () => Array.from(document.head.querySelectorAll("style")).filter(style => style.textContent?.includes("@page"));
    expect(pageRules()).toHaveLength(1);
    window.dispatchEvent(new Event("afterprint"));
    await done;
    expect(pageRules()).toHaveLength(0);
    expect(document.body.classList.contains("cfop-printing")).toBe(false);
  });
});
