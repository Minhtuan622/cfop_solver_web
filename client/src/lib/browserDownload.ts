import { toast } from "sonner";
import { translate } from "./i18n";
import { isNativeApp } from "./nativeApp";

/**
 * WebView của app không tải được thẻ `<a download>`, nên trong app ghi file vào bộ nhớ tạm rồi mở bảng chia sẻ của
 * hệ điều hành (Lưu vào Tệp, Drive, Zalo, Gmail…).
 */
export async function shareNativeFile(name: string, blob: Blob): Promise<boolean> {
  try {
    const [{ Directory, Filesystem }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    const { uri } = await Filesystem.writeFile({ path: name, data: await toBase64(blob), directory: Directory.Cache });
    try {
      await Share.share({ files: [uri] });
    } catch (error) {
      // Người dùng đóng bảng chia sẻ không phải lỗi.
      if (!/cancel/i.test(error instanceof Error ? error.message : String(error))) throw error;
    }
    return true;
  } catch {
    showSaveFailed();
    return false;
  }
}

const showSaveFailed = () => void toast.error(translate(document.documentElement.lang === "en" ? "en" : "vi", "common.saveFileFailed"));

function toBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Tải một đường dẫn (data:, blob:) xuống thành file. */
export function downloadUrl(name: string, url: string) {
  if (isNativeApp()) {
    // fetch phải chạy ngay: nơi gọi có thể thu hồi blob URL sau đó.
    void fetch(url)
      .then(response => response.blob())
      .then(blob => shareNativeFile(name, blob))
      .catch(showSaveFailed);
    return;
  }
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  // Vài trình duyệt chỉ tải khi thẻ đang nằm trong trang.
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadFile(name: string, type: string, value: BlobPart) {
  const blob = new Blob([value], { type });
  if (isNativeApp()) {
    void shareNativeFile(name, blob);
    return;
  }
  const url = URL.createObjectURL(blob);
  downloadUrl(name, url);
  // Thu hồi ngay thì Safari có lúc chưa kịp đọc file.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** File sao lưu tiến độ, lịch sử…: JSON thụt 2 dấu cách. */
export const downloadJson = (name: string, value: unknown) =>
  downloadFile(name, "application/json", JSON.stringify(value, null, 2));
