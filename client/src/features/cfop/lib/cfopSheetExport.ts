import { downloadFile, shareNativeFile } from "@/lib/browserDownload";
import { isNativeApp } from "@/lib/nativeApp";
import { buildPdf, type PdfJpegPage } from "@/lib/pdfWriter";

export type PdfSaveOutcome = "shared" | "downloaded" | "unavailable";

/**
 * Lưu PDF: trên app điện thoại và trình duyệt di động dùng bảng chia sẻ của hệ điều hành
 * (Lưu vào Tệp, gửi qua Zalo, Gmail...); còn lại tải xuống như thường.
 */
export async function savePdf(pages: readonly PdfJpegPage[], fileName: string, title: string): Promise<PdfSaveOutcome> {
  const bytes = buildPdf(pages, { title });
  const file = new File([bytes as BlobPart], fileName, { type: "application/pdf" });
  // Trong app, tải xuống và chia sẻ file đều đi qua bảng chia sẻ của hệ điều hành; lỗi thì nơi đó đã báo.
  if (isNativeApp()) return (await shareNativeFile(fileName, new Blob([file], { type: "application/pdf" }))) ? "shared" : "unavailable";
  const canShareFile = typeof navigator !== "undefined" && typeof navigator.share === "function" && (navigator.canShare?.({ files: [file] }) ?? false);
  if (canShareFile && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (error) {
      // Người dùng đóng bảng chia sẻ không phải lỗi; lỗi khác thì rơi xuống tải xuống.
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  downloadFile(fileName, "application/pdf", bytes as BlobPart);
  return "downloaded";
}

/** In: đưa các trang đã vẽ vào một lớp chỉ hiện khi in rồi gọi hộp thoại in của trình duyệt. */
export function printCanvases(canvases: readonly HTMLCanvasElement[]): Promise<void> {
  return new Promise(resolve => {
    const root = document.createElement("div");
    root.className = "cfop-print-sheet";
    for (const canvas of canvases) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = canvas.toDataURL("image/jpeg", 0.92);
      root.append(image);
    }
    // Khổ A4 lề 0 chỉ cho lần in này; để trong index.css thì mọi trang in khác cũng mất lề.
    const pageStyle = document.createElement("style");
    pageStyle.textContent = "@page { size: A4; margin: 0; }";
    const cleanup = () => {
      window.removeEventListener("afterprint", cleanup);
      document.body.classList.remove("cfop-printing");
      root.remove();
      pageStyle.remove();
      resolve();
    };
    window.addEventListener("afterprint", cleanup);
    document.head.append(pageStyle);
    document.body.append(root);
    document.body.classList.add("cfop-printing");
    // Chờ ảnh nạp xong rồi mới mở hộp thoại in.
    Promise.all(Array.from(root.querySelectorAll("img")).map(image => image.decode?.().catch(() => undefined))).then(() => window.print());
  });
}
