import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadFile, shareNativeFile } from "./browserDownload";

const native = vi.hoisted(() => ({ value: false, write: vi.fn(), share: vi.fn(), toast: vi.fn() }));
vi.mock("./nativeApp", () => ({ isNativeApp: () => native.value }));
vi.mock("@capacitor/filesystem", () => ({ Directory: { Cache: "CACHE" }, Filesystem: { writeFile: native.write } }));
vi.mock("@capacitor/share", () => ({ Share: { share: native.share } }));
vi.mock("sonner", () => ({ toast: { error: native.toast } }));

describe("downloadFile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("creates an object URL, clicks an anchor and revokes the URL", () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const createObjectURL = vi.fn(() => "blob:mock-url");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);

    downloadFile("report.csv", "text/csv;charset=utf-8", "content");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });
});

describe("trong app", () => {
  afterEach(() => {
    native.value = false;
    vi.resetAllMocks();
  });

  it("ghi vào bộ nhớ tạm rồi mở bảng chia sẻ, đóng bảng không báo lỗi", async () => {
    native.write.mockResolvedValue({ uri: "file:///cache/a.txt" });
    native.share.mockRejectedValue(new Error("Share canceled"));
    expect(await shareNativeFile("a.txt", new Blob(["hi"]))).toBe(true);
    expect(native.write).toHaveBeenCalledWith({ path: "a.txt", data: "aGk=", directory: "CACHE" });
    expect(native.share).toHaveBeenCalledWith({ files: ["file:///cache/a.txt"] });
    expect(native.toast).not.toHaveBeenCalled();
  });

  it("không ghi được thì báo cho người dùng", async () => {
    native.write.mockRejectedValue(new Error("disk full"));
    expect(await shareNativeFile("a.txt", new Blob(["hi"]))).toBe(false);
    expect(native.toast).toHaveBeenCalledOnce();
  });

  it("downloadFile đi qua bảng chia sẻ thay vì thẻ a", async () => {
    native.value = true;
    native.write.mockResolvedValue({ uri: "file:///cache/a.txt" });
    downloadFile("a.txt", "text/plain", "hi");
    await vi.waitFor(() => expect(native.share).toHaveBeenCalled());
  });
});
